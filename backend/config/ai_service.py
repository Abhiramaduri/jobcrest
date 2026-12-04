"""
Smart Recommendations, Applicant Matching, AI Job Description Generation,
and Duplicate/Spam Detection services for JobCrest.

Supports Groq (free open-source models such as llama-3.3-70b-versatile) and
xAI Grok via OpenAI-compatible chat completions, using GROK_API_KEY (or GROQ_API_KEY)
from environment settings with deterministic local fallbacks when offline or unconfigured.
"""
import difflib
import json
import logging
import re
import urllib.error
import urllib.request
from decimal import Decimal

from django.conf import settings

logger = logging.getLogger(__name__)

GROQ_CHAT_COMPLETIONS_URL = 'https://api.groq.com/openai/v1/chat/completions'
XAI_CHAT_COMPLETIONS_URL = 'https://api.x.ai/v1/chat/completions'

SPAM_PATTERNS = [
    (re.compile(r'\b(registration|processing|training|security)\s+fee\b', re.I), 'Requests upfront fee or security deposit from candidates.'),
    (re.compile(r'\bpay\s+(?:rs\.?|inr|\$)?\s*\d+\s*(?:to\s+apply|for\s+joining|deposit)\b', re.I), 'Demands payment to apply or join.'),
    (re.compile(r'\b(earn|make)\s+(?:rs\.?|inr|\$)?\s*\d[\d,]*\s*(?:per\s+day|daily|weekly)\s+from\s+home\b', re.I), 'Uses unrealistic guaranteed daily/weekly earnings claims.'),
    (re.compile(r'\b(?:whatsapp|telegram)\s+(?:only|me|us)\s+(?:at|on)\b', re.I), 'Directs applicants exclusively to unverified messaging apps.'),
    (re.compile(r'\b(crypto\s+investment|mlm|pyramid\s+scheme|get\s+rich\s+quick)\b', re.I), 'Contains high-risk MLM or investment solicitation terms.'),
]


def _resolve_ai_config():
    api_key = (
        getattr(settings, 'GROK_API_KEY', '')
        or getattr(settings, 'GROQ_API_KEY', '')
        or ''
    ).strip()
    if api_key.startswith('your-') or api_key.lower() in ('placeholder', 'changeme'):
        api_key = ''

    provider = (getattr(settings, 'AI_PROVIDER', 'auto') or 'auto').strip().lower()
    explicit_url = (getattr(settings, 'AI_BASE_URL', '') or '').strip()
    explicit_model = (getattr(settings, 'AI_MODEL', '') or '').strip()

    if provider == 'xai' or (provider == 'auto' and api_key.startswith('xai-')):
        url = explicit_url or XAI_CHAT_COMPLETIONS_URL
        model = explicit_model or 'grok-3-mini'
        fallback_models = []
        active_provider = 'xai-grok'
    else:
        url = explicit_url or GROQ_CHAT_COMPLETIONS_URL
        model = explicit_model or 'openai/gpt-oss-120b'
        fallback_models = ['openai/gpt-oss-20b', 'qwen/qwen3.8-27b']
        active_provider = 'groq-opensource'

    return {
        'api_key': api_key,
        'url': url,
        'model': model,
        'fallback_models': fallback_models,
        'provider': active_provider,
        'timeout': int(getattr(settings, 'AI_TIMEOUT_SECONDS', 15) or 15),
    }


def _call_grok_json(system_prompt, user_prompt, temperature=0.35):
    """
    Calls the configured Grok/Groq OpenAI-compatible chat completion API expecting JSON.
    Returns (parsed_dict, meta_dict) or (None, meta_dict) when unavailable or invalid.
    """
    cfg = _resolve_ai_config()
    if not cfg['api_key']:
        return None, {'used_llm': False, 'provider': 'local-fallback', 'model': cfg['model']}

    headers = {
        'Content-Type': 'application/json',
        'Authorization': f"Bearer {cfg['api_key']}",
        'User-Agent': 'JobCrest-AI/1.0',
    }
    models_to_try = [cfg['model']] + [m for m in cfg['fallback_models'] if m != cfg['model']]

    for model_name in models_to_try:
        payload = {
            'model': model_name,
            'temperature': temperature,
            'messages': [
                {'role': 'system', 'content': system_prompt},
                {'role': 'user', 'content': user_prompt},
            ],
            'response_format': {'type': 'json_object'},
        }
        req = urllib.request.Request(
            cfg['url'],
            data=json.dumps(payload).encode('utf-8'),
            headers=headers,
            method='POST',
        )

        try:
            with urllib.request.urlopen(req, timeout=cfg['timeout']) as resp:
                raw_body = json.loads(resp.read().decode('utf-8'))
            content = raw_body['choices'][0]['message']['content']
            cleaned = re.sub(r'^```(?:json)?\s*|\s*```$', '', content.strip(), flags=re.IGNORECASE)
            parsed = json.loads(cleaned)
            if isinstance(parsed, dict):
                return parsed, {'used_llm': True, 'provider': cfg['provider'], 'model': model_name}
        except urllib.error.HTTPError as exc:
            if exc.code == 404:
                logger.info("AI model %s returned 404 on %s, trying fallback model...", model_name, cfg['provider'])
                continue
            logger.warning("AI call to %s (%s) failed, falling back cleanly: %s", cfg['provider'], model_name, exc)
            break
        except (urllib.error.URLError, KeyError, IndexError, ValueError, TimeoutError) as exc:
            logger.warning("AI call to %s (%s) failed, falling back cleanly: %s", cfg['provider'], model_name, exc)
            break

    return None, {'used_llm': False, 'provider': 'local-fallback', 'model': cfg['model']}


# ─────────────────────────────────────────────────────────
# 1. MULTI-FACTOR RECOMMENDATIONS & APPLICANT MATCH SCORING
# ─────────────────────────────────────────────────────────

def _to_float(val):
    if val is None or val == '':
        return None
    try:
        return float(val) if not isinstance(val, Decimal) else float(val)
    except (TypeError, ValueError):
        return None


def compute_candidate_job_match(job, profile):
    """
    Scores how well a JobSeekerProfile matches a Job across 4 weighted factors (0-100):
      - Skill overlap (50 pts)
      - Location & remote fit (20 pts)
      - Salary / CTC fit (20 pts)
      - Experience fit (10 pts)
    """
    # 1. Skill overlap (50 pts)
    job_skills = list(job.skill_required.all())
    job_skill_names = {s.name.strip().lower(): s.name for s in job_skills if s.name}
    seeker_skill_rows = list(profile.skills.select_related('skill').all())
    seeker_skill_names = {row.skill.name.strip().lower(): row.skill.name for row in seeker_skill_rows if row.skill_id}

    matched_skills = []
    missing_skills = []
    if job_skill_names:
        for key, display in job_skill_names.items():
            if key in seeker_skill_names:
                matched_skills.append(display)
            else:
                missing_skills.append(display)
        skill_score = round((len(matched_skills) / len(job_skill_names)) * 50)
    else:
        # Fallback: keyword overlap against job title/description if employer tagged 0 skills
        haystack = f"{job.title} {job.description} {job.requirements}".lower()
        hits = [name for key, name in seeker_skill_names.items() if re.search(r'\b' + re.escape(key) + r'\b', haystack)]
        matched_skills = hits[:5]
        skill_score = min(len(hits) * 10, 35) if hits else 20

    # 2. Location & remote fit (20 pts)
    job_loc = (job.location or '').strip().lower()
    seeker_loc = (profile.location or '').strip().lower()
    location_reason = None
    if job.is_remote:
        if seeker_loc and job_loc and (seeker_loc in job_loc or job_loc in seeker_loc):
            location_score = 20
            location_reason = 'Exact location & remote fit'
        else:
            location_score = 18
            location_reason = 'Remote eligible'
    elif job_loc and seeker_loc:
        job_tokens = {t.strip() for t in re.split(r'[,/|\- ]+', job_loc) if len(t.strip()) >= 3}
        seeker_tokens = {t.strip() for t in re.split(r'[,/|\- ]+', seeker_loc) if len(t.strip()) >= 3}
        if seeker_loc in job_loc or job_loc in seeker_loc:
            location_score = 20
            location_reason = f'Located in {job.location}'
        elif job_tokens & seeker_tokens:
            location_score = 14
            location_reason = 'Same metro / region'
        else:
            location_score = 4
    else:
        location_score = 10

    # 3. Salary fit (20 pts)
    expected_ctc = _to_float(profile.expected_ctc)
    sal_min = _to_float(job.salary_min)
    sal_max = _to_float(job.salary_max) or sal_min
    salary_reason = None
    if expected_ctc and sal_max:
        if sal_max >= expected_ctc:
            salary_score = 20
            salary_reason = 'Meets compensation expectations'
        elif sal_max >= expected_ctc * 0.85:
            salary_score = 13
            salary_reason = 'Close to target CTC'
        else:
            salary_score = 4
    else:
        salary_score = 10

    # 4. Experience fit (10 pts)
    exp_years = int(profile.experience_years or 0)
    exp_min = int(job.experience_min or 0)
    exp_max = int(job.experience_max) if job.experience_max is not None else None
    exp_reason = None
    if exp_years >= exp_min and (exp_max is None or exp_years <= exp_max + 2):
        experience_score = 10
        exp_reason = 'Experience level matches'
    elif exp_years + 1 >= exp_min:
        experience_score = 6
    else:
        experience_score = 2

    total_score = max(0, min(100, skill_score + location_score + salary_score + experience_score))

    if total_score >= 80:
        label = 'Strong Match'
    elif total_score >= 60:
        label = 'Good Match'
    elif total_score >= 40:
        label = 'Moderate Fit'
    else:
        label = 'Low Fit'

    reasons = []
    if job_skill_names:
        reasons.append(f"{len(matched_skills)}/{len(job_skill_names)} skills match")
    elif matched_skills:
        reasons.append(f"Skills match: {', '.join(matched_skills[:3])}")
    if location_reason:
        reasons.append(location_reason)
    if salary_reason:
        reasons.append(salary_reason)
    if exp_reason:
        reasons.append(exp_reason)

    return {
        'score': total_score,
        'label': label,
        'breakdown': {
            'skills': skill_score,
            'location': location_score,
            'salary': salary_score,
            'experience': experience_score,
        },
        'matched_skills': matched_skills,
        'missing_skills': missing_skills,
        'reasons': reasons,
    }


def generate_applicant_ai_evaluation(application):
    """
    Produces detailed match analysis + executive AI summary for an application.
    Uses Grok/Groq when configured, falling back to deterministic synthesis cleanly.
    """
    match = compute_candidate_job_match(application.job, application.applicant)
    candidate = application.applicant
    job = application.job

    system_prompt = (
        "You are an executive technical recruiter assistant. "
        "Respond strictly with JSON containing keys: "
        "'summary' (2 concise sentences evaluating candidate fit), "
        "'strengths' (array of 2-3 short bullet strings), "
        "'gaps' (array of 1-2 short bullet strings)."
    )
    user_prompt = json.dumps({
        'job_title': job.title,
        'job_requirements': (job.requirements or '')[:600],
        'candidate_name': candidate.full_name,
        'candidate_headline': candidate.headline,
        'experience_years': candidate.experience_years,
        'candidate_location': candidate.location,
        'job_location': job.location,
        'is_remote': job.is_remote,
        'match_score': match['score'],
        'matched_skills': match['matched_skills'],
        'missing_skills': match['missing_skills'],
        'cover_letter_excerpt': (application.cover_letter or '')[:400],
    })

    ai_data, meta = _call_grok_json(system_prompt, user_prompt, temperature=0.2)
    if ai_data and ai_data.get('summary'):
        summary = str(ai_data['summary'])
        strengths = [str(s) for s in (ai_data.get('strengths') or [])[:3]]
        gaps = [str(g) for g in (ai_data.get('gaps') or [])[:2]]
    else:
        matched_str = ', '.join(match['matched_skills'][:4]) or 'relevant background skills'
        missing_str = ', '.join(match['missing_skills'][:3])
        summary = (
            f"{candidate.full_name} scores {match['score']}% ({match['label']}) for {job.title} "
            f"with {candidate.experience_years} years of experience and alignment on {matched_str}."
        )
        strengths = match['reasons'] or [f"Verified profile with {candidate.experience_years} yrs experience"]
        gaps = [f"Missing tagged skills: {missing_str}"] if missing_str else []

    return {
        **match,
        'summary': summary,
        'strengths': strengths,
        'gaps': gaps,
        'ai_meta': meta,
    }


# ─────────────────────────────────────────────────────────
# 2. AI JOB DESCRIPTION WRITER
# ─────────────────────────────────────────────────────────

def generate_job_description_draft(data):
    """
    Generates structured description, responsibilities, and requirements for a job post
    using Grok/Groq open-source LLM, with structured fallback if unconfigured.
    """
    title = (data.get('title') or '').strip()
    category_name = (data.get('category_name') or 'Technology').strip()
    job_type = (data.get('job_type') or 'full-time').replace('-', ' ')
    location = (data.get('location') or ('Remote' if data.get('is_remote') else 'India / Hybrid')).strip()
    exp_min = data.get('experience_min') or 0
    exp_max = data.get('experience_max')
    skills = [str(s).strip() for s in (data.get('skills') or []) if str(s).strip()]
    notes = (data.get('notes') or '').strip()
    company_name = (data.get('company_name') or 'our company').strip()

    exp_label = f"{exp_min}-{exp_max} years" if exp_max else f"{exp_min}+ years"
    skills_label = ', '.join(skills) if skills else 'modern industry tools and scalable architectures'

    system_prompt = (
        "You are an expert technical talent partner writing compelling, inclusive, structured job descriptions. "
        "Return strict JSON with exactly three string keys: 'description', 'responsibilities', 'requirements'. "
        "'description' should be 2 concise engaging paragraphs; 'responsibilities' and 'requirements' should be "
        "newline-separated bullet points starting with '- '."
    )
    user_prompt = json.dumps({
        'title': title,
        'company_name': company_name,
        'category': category_name,
        'employment_type': job_type,
        'location': location,
        'is_remote': bool(data.get('is_remote')),
        'experience_range': exp_label,
        'skills': skills,
        'additional_context': notes,
    })

    ai_data, meta = _call_grok_json(system_prompt, user_prompt, temperature=0.5)
    if ai_data and ai_data.get('description') and ai_data.get('responsibilities'):
        def _normalize_text_field(val):
            if isinstance(val, list):
                return "\n".join(
                    (f"- {str(item).lstrip('-• ').strip()}" if str(item).strip() else '')
                    for item in val
                ).strip()
            return str(val or '').strip()

        return {
            'description': _normalize_text_field(ai_data['description']),
            'responsibilities': _normalize_text_field(ai_data['responsibilities']),
            'requirements': _normalize_text_field(ai_data.get('requirements')),
            'ai_meta': meta,
        }

    # Structured high-quality local fallback when offline or API key not yet provided
    notes_clause = f" Key focus areas include: {notes}." if notes else ""
    description = (
        f"{company_name} is seeking an accomplished {title} ({job_type}) in {location} to join our {category_name} team. "
        f"In this role, you will partner across engineering, product, and leadership to ship reliable, high-impact initiatives.{notes_clause}\n\n"
        f"You will work with {skills_label} to elevate architectural quality, accelerate delivery velocity, and mentor teammates."
    )
    responsibilities = "\n".join([
        f"- Architect, build, and maintain scalable solutions related to {title}.",
        f"- Collaborate cross-functionally with product, design, and engineering stakeholders from discovery through launch.",
        f"- Establish best practices across testing, observability, code reviews, and technical documentation.",
        f"- Drive continuous performance, reliability, and security improvements across core workflows.",
    ])
    requirements = "\n".join([
        f"- {exp_label} of hands-on professional experience in {category_name} or related domains.",
        f"- Demonstrated proficiency with {skills_label}.",
        f"- Strong problem-solving, ownership mindset, and clear written/verbal communication skills.",
    ])

    return {
        'description': description,
        'responsibilities': responsibilities,
        'requirements': requirements,
        'ai_meta': meta,
    }


# ─────────────────────────────────────────────────────────
# 3. DUPLICATE & SPAM JOB DETECTION
# ─────────────────────────────────────────────────────────

def _text_similarity(a, b):
    norm_a = re.sub(r'\s+', ' ', (a or '').strip().lower())
    norm_b = re.sub(r'\s+', ' ', (b or '').strip().lower())
    if not norm_a or not norm_b:
        return 0.0
    return difflib.SequenceMatcher(None, norm_a, norm_b).ratio()


def analyze_job_duplicate_and_spam(payload, company, exclude_job_id=None):
    """
    Detects duplicate job postings within the same company and flags spam/scam signals.
    Optionally invokes Grok/Groq for semantic scam assessment when configured.
    """
    from jobs.models import Job

    title = (payload.get('title') or '').strip()
    description = (payload.get('description') or '').strip()
    responsibilities = (payload.get('responsibilities') or '').strip()
    requirements = (payload.get('requirements') or '').strip()
    combined_text = "\n".join([title, description, responsibilities, requirements])

    # A. Duplicate check across company's active (published / draft) jobs
    duplicate_of = None
    max_similarity = 0.0
    if company is not None and title:
        existing_qs = Job.objects.filter(company=company, status__in=('published', 'draft'))
        if exclude_job_id:
            existing_qs = existing_qs.exclude(pk=exclude_job_id)

        for existing in existing_qs.only('id', 'uuid', 'slug', 'title', 'description', 'status'):
            title_sim = _text_similarity(title, existing.title)
            desc_sim = _text_similarity(description[:400], (existing.description or '')[:400])
            combined_sim = title_sim if not description else (0.65 * title_sim + 0.35 * desc_sim)
            best_sim = max(title_sim, combined_sim)
            if best_sim > max_similarity:
                max_similarity = best_sim
                if best_sim >= 0.78:
                    duplicate_of = {
                        'id': str(existing.uuid),
                        'slug': existing.slug,
                        'title': existing.title,
                        'status': existing.status,
                    }

    is_duplicate = bool(duplicate_of)

    # B. Deterministic spam / scam signal detection
    spam_reasons = []
    for pattern, reason in SPAM_PATTERNS:
        if pattern.search(combined_text):
            spam_reasons.append(reason)

    # Excessive uppercase shouting check
    alpha_chars = [c for c in title if c.isalpha()]
    if len(alpha_chars) >= 10:
        upper_ratio = sum(1 for c in alpha_chars if c.isupper()) / len(alpha_chars)
        if upper_ratio >= 0.85:
            spam_reasons.append('Title uses excessive ALL-CAPS formatting.')

    # Suspicious phone/URL shortener blitz
    if len(re.findall(r'bit\.ly|tinyurl\.com|t\.me/', combined_text, flags=re.I)) >= 1:
        spam_reasons.append('Contains shortened or unverified chat invite links.')

    # Optional AI semantic spam check if GROK_API_KEY is configured and text exists
    ai_meta = {'used_llm': False, 'provider': 'rule-engine', 'model': _resolve_ai_config()['model']}
    if description and _resolve_ai_config()['api_key']:
        ai_res, call_meta = _call_grok_json(
            "You are a trust-and-safety moderator checking job postings for fraud, MLM scams, fee demands, or spam. "
            "Respond strictly in JSON: {\"is_spam\": boolean, \"reason\": string}.",
            json.dumps({'title': title, 'description': description[:900], 'requirements': requirements[:400]}),
            temperature=0.0,
        )
        ai_meta = call_meta
        if ai_res and ai_res.get('is_spam') is True and ai_res.get('reason'):
            msg = str(ai_res['reason']).strip()
            if msg and msg not in spam_reasons:
                spam_reasons.append(msg)

    is_spam = len(spam_reasons) > 0
    if len(spam_reasons) >= 2 or (is_spam and any('fee' in r.lower() or 'payment' in r.lower() or 'earnings' in r.lower() for r in spam_reasons)):
        risk_level = 'high'
    elif is_spam or (is_duplicate and max_similarity >= 0.92):
        risk_level = 'high' if is_spam else 'medium'
    elif is_duplicate:
        risk_level = 'medium'
    else:
        risk_level = 'low'

    warnings = []
    if is_duplicate and duplicate_of:
        warnings.append(
            f"Looks similar ({int(round(max_similarity * 100))}% match) to existing {duplicate_of['status']} posting '{duplicate_of['title']}'."
        )
    warnings.extend(spam_reasons)

    return {
        'is_duplicate': is_duplicate,
        'duplicate_of': duplicate_of,
        'duplicate_similarity': round(max_similarity, 2),
        'is_spam': is_spam,
        'spam_reasons': spam_reasons,
        'risk_level': risk_level,
        'warnings': warnings,
        'ai_meta': ai_meta,
    }
