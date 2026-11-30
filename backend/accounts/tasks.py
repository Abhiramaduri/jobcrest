"""
Celery tasks for the accounts app.

Includes asynchronous resume parsing to extract skills from uploaded
PDF/DOCX/DOC resumes and attach matching Skill records to the candidate's
JobSeekerProfile.
"""
import io
import logging
import re
import zipfile
import xml.etree.ElementTree as ET

from celery import shared_task

logger = logging.getLogger(__name__)


def extract_text_from_resume_bytes(filename, raw_bytes):
    """
    Extracts searchable plain text from a resume file's raw bytes.
    Supports .docx (via built-in zipfile + XML), .pdf (via pypdf if installed,
    with printable-text fallback), and plain/legacy .doc files.
    """
    if not raw_bytes:
        return ''

    lower_name = (filename or '').lower()

    if lower_name.endswith('.docx'):
        try:
            with zipfile.ZipFile(io.BytesIO(raw_bytes)) as zf:
                if 'word/document.xml' in zf.namelist():
                    xml_content = zf.read('word/document.xml')
                    root = ET.fromstring(xml_content)
                    texts = [elem.text for elem in root.iter() if elem.text]
                    return ' '.join(texts)
        except Exception as exc:
            logger.debug("DOCX XML extraction fallback for %s: %s", filename, exc)

    if lower_name.endswith('.pdf'):
        try:
            from pypdf import PdfReader
            reader = PdfReader(io.BytesIO(raw_bytes))
            return ' '.join((page.extract_text() or '') for page in reader.pages)
        except ImportError:
            pass
        except Exception as exc:
            logger.debug("pypdf extraction fallback for %s: %s", filename, exc)

    # Universal printable-token fallback (works for plain text, test PDFs, legacy .doc)
    decoded = raw_bytes.decode('utf-8', errors='ignore')
    return decoded


def match_skills_in_text(text, skills):
    """
    Matches Skill objects against extracted resume text using boundary-aware
    case-insensitive matching (supporting symbols like C++, C#, Node.js).
    """
    if not text:
        return []

    matched = []
    for skill in skills:
        name = (skill.name or '').strip()
        if not name:
            continue
        pattern = r'(?<![A-Za-z0-9_])' + re.escape(name) + r'(?![A-Za-z0-9_])'
        if re.search(pattern, text, flags=re.IGNORECASE):
            matched.append(skill)
    return matched


@shared_task(bind=True, max_retries=2, default_retry_delay=15)
def parse_resume_skills_task(self, profile_id):
    """
    Async: parses the uploaded resume of a JobSeekerProfile and attaches
    matching Skill records via JobSeekerSkill.
    """
    from .models import JobSeekerProfile, JobSeekerSkill, Skill

    try:
        profile = JobSeekerProfile.objects.get(pk=profile_id)
    except JobSeekerProfile.DoesNotExist:
        logger.warning("parse_resume_skills_task: JobSeekerProfile %s not found.", profile_id)
        return []

    if not profile.resume:
        return []

    try:
        with profile.resume.open('rb') as fp:
            raw_bytes = fp.read()
    except Exception as exc:
        logger.exception("Failed reading resume for profile %s: %s", profile_id, exc)
        raise self.retry(exc=exc)

    text = extract_text_from_resume_bytes(profile.resume.name, raw_bytes)
    all_skills = list(Skill.objects.all())
    matched_skills = match_skills_in_text(text, all_skills)

    added_names = []
    for skill in matched_skills:
        _, created = JobSeekerSkill.objects.get_or_create(
            jobseeker=profile,
            skill=skill,
            defaults={'proficiency': 'intermediate'},
        )
        if created:
            added_names.append(skill.name)

    if added_names:
        logger.info("parse_resume_skills_task: added skills %s to profile %s", added_names, profile_id)
    return added_names
