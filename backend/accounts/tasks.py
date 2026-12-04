"""
Celery tasks for the accounts app.

Includes asynchronous resume parsing to extract skills and structured profile
attributes (headline, bio, location, experience years, LinkedIn, GitHub) from
uploaded PDF/DOCX/DOC resumes and auto-fill missing fields on JobSeekerProfile.
"""
import io
import logging
import re
import zipfile
import xml.etree.ElementTree as ET

from celery import shared_task

logger = logging.getLogger(__name__)

KNOWN_LOCATIONS = (
    'Bengaluru', 'Bangalore', 'Mumbai', 'Hyderabad', 'Gurugram', 'Gurgaon',
    'Noida', 'New Delhi', 'Delhi', 'Pune', 'Chennai', 'Kolkata', 'Ahmedabad',
    'Remote', 'San Francisco', 'New York', 'London', 'Singapore',
)

ROLE_TITLE_PATTERN = re.compile(
    r'\b(engineer|developer|architect|designer|manager|scientist|analyst|lead|director|consultant|specialist|devops|sre)\b',
    flags=re.IGNORECASE,
)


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
                    return '\n'.join(texts)
        except Exception as exc:
            logger.debug("DOCX XML extraction fallback for %s: %s", filename, exc)

    if lower_name.endswith('.pdf'):
        try:
            from pypdf import PdfReader
            reader = PdfReader(io.BytesIO(raw_bytes))
            return '\n'.join((page.extract_text() or '') for page in reader.pages)
        except ImportError:
            pass
        except Exception as exc:
            logger.debug("pypdf extraction fallback for %s: %s", filename, exc)

    # Universal printable-token fallback (works for plain text, test PDFs, legacy .doc)
    return raw_bytes.decode('utf-8', errors='ignore')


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


def extract_profile_fields_from_text(text):
    """
    Heuristically extracts structured candidate profile fields from resume text.
    Only returns values for fields with high-confidence signal.
    """
    if not text:
        return {}

    parsed = {}
    lines = [re.sub(r'\s+', ' ', ln).strip() for ln in text.splitlines()]
    lines = [ln for ln in lines if ln and not ln.startswith('%PDF') and not ln.endswith('obj')]

    # LinkedIn URL
    linkedin_match = re.search(
        r'https?://(?:www\.)?linkedin\.com/in/[A-Za-z0-9._%-]+/?',
        text,
        flags=re.IGNORECASE,
    )
    if linkedin_match:
        parsed['linkedin_url'] = linkedin_match.group(0)

    # GitHub URL
    github_match = re.search(
        r'https?://(?:www\.)?github\.com/[A-Za-z0-9._-]+/?',
        text,
        flags=re.IGNORECASE,
    )
    if github_match and not github_match.group(0).lower().endswith(('/features', '/enterprise', '/topics')):
        parsed['github_url'] = github_match.group(0)

    # Years of experience
    exp_match = re.search(
        r'(\d{1,2})\s*\+?\s*(?:years?|yrs?)\s+(?:of\s+)?(?:experience|exp\b|building|working|in\b)',
        text,
        flags=re.IGNORECASE,
    )
    if exp_match:
        years = int(exp_match.group(1))
        if 0 < years <= 50:
            parsed['experience_years'] = years

    # Location
    loc_label = re.search(r'(?:location|based\s+in|city)\s*:\s*([A-Za-z0-9 ,.-]{2,60})', text, flags=re.IGNORECASE)
    if loc_label:
        parsed['location'] = loc_label.group(1).strip(' .,')[:120]
    else:
        for city in KNOWN_LOCATIONS:
            if re.search(r'\b' + re.escape(city) + r'\b', text, flags=re.IGNORECASE):
                parsed['location'] = city
                break

    # Headline
    headline_label = re.search(r'(?:headline|title|role)\s*:\s*([^\n]{4,120})', text, flags=re.IGNORECASE)
    if headline_label:
        parsed['headline'] = headline_label.group(1).strip()[:255]
    else:
        for line in lines[:12]:
            clean = line.strip('()[] ')
            if 5 <= len(clean) <= 100 and '@' not in clean and 'http' not in clean.lower():
                if ROLE_TITLE_PATTERN.search(clean):
                    parsed['headline'] = clean[:255]
                    break

    # Bio / Summary
    summary_match = re.search(
        r'(?:summary|about\s+me|profile\s+summary|objective)\s*[:\n]+([^\n]{20,500})',
        text,
        flags=re.IGNORECASE,
    )
    if summary_match:
        parsed['bio'] = summary_match.group(1).strip()[:600]

    return parsed


@shared_task(bind=True, max_retries=2, default_retry_delay=15)
def parse_resume_skills_task(self, profile_id):
    """
    Async: parses the uploaded resume of a JobSeekerProfile, attaches matching
    Skill records, and non-destructively auto-fills empty profile fields.
    """
    from .models import JobSeekerProfile, JobSeekerSkill, Skill

    try:
        profile = JobSeekerProfile.objects.get(pk=profile_id)
    except JobSeekerProfile.DoesNotExist:
        logger.warning("parse_resume_skills_task: JobSeekerProfile %s not found.", profile_id)
        return {'added_skills': [], 'auto_filled_fields': []}

    if not profile.resume:
        return {'added_skills': [], 'auto_filled_fields': []}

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

    extracted = extract_profile_fields_from_text(text)
    updated_fields = []
    for field_name in ('headline', 'bio', 'location', 'linkedin_url', 'github_url'):
        val = extracted.get(field_name)
        if val and not (getattr(profile, field_name) or '').strip():
            setattr(profile, field_name, val)
            updated_fields.append(field_name)

    if 'experience_years' in extracted and not profile.experience_years:
        profile.experience_years = extracted['experience_years']
        updated_fields.append('experience_years')

    if updated_fields:
        profile.save(update_fields=updated_fields)

    if added_names or updated_fields:
        logger.info(
            "parse_resume_skills_task: profile %s added skills=%s filled_fields=%s",
            profile_id,
            added_names,
            updated_fields,
        )
    return {'added_skills': added_names, 'auto_filled_fields': updated_fields}
