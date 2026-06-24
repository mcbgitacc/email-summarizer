import json
import re
from groq import Groq
from ..config import settings

_groq = Groq(api_key=settings.GROQ_API_KEY)
_TEXT_MODEL = "llama-3.1-8b-instant"

_HTML_TAG = re.compile(r"<[^>]+>")
_JSON_BLOCK = re.compile(r"\{.*\}", re.DOTALL)


def _strip_html(text: str) -> str:
    return _HTML_TAG.sub(" ", text).strip()


def summarize_email(subject: str, sender: str, body: str, attachment_texts: list[str]) -> dict:
    body_clean = _strip_html(body)[:4000]

    attachment_section = ""
    if attachment_texts:
        parts = [f"Attachment {i + 1}:\n{t[:2000]}" for i, t in enumerate(attachment_texts)]
        attachment_section = "\n\nATTACHMENT CONTENT:\n" + "\n---\n".join(parts)

    prompt = f"""Analyze this email and extract meaningful inferences and insights — not just what it says, but what it implies, what decisions it suggests, what context it reveals.

FROM: {sender}
SUBJECT: {subject}
BODY:
{body_clean}{attachment_section}

Respond ONLY with valid JSON in this exact format:
{{
  "body_bullets": [
    "Inference or key takeaway from the email body (2-4 bullets, insight-focused not descriptive)"
  ],
  "attachment_bullets": [
    "Key finding or insight extracted from the attachments (2-4 bullets)"
  ]
}}

Rules:
- body_bullets: inferences and implications from the email body only. Start each with an action verb or insight phrase. Do NOT just describe what the email says.
- attachment_bullets: specific data points, findings, or insights from the attachments. If no attachments, return an empty list.
- Be specific and concrete, not generic."""

    resp = _groq.chat.completions.create(
        model=_TEXT_MODEL,
        messages=[{"role": "user", "content": prompt}],
        max_tokens=600,
        temperature=0.2,
    )
    content = resp.choices[0].message.content.strip()

    try:
        match = _JSON_BLOCK.search(content)
        if match:
            parsed = json.loads(match.group())
            return {
                "summary": json.dumps(parsed),
                "structured": True,
            }
    except Exception:
        pass

    return {"summary": content[:500], "structured": False}


def compile_topics(attachments: list[dict]) -> list[dict]:
    """
    attachments: list of {filename, subject, sender, text}
    Returns:     list of {topic, summary, sources: [filename, ...]}
    """
    if not attachments:
        return []

    sections = []
    for i, a in enumerate(attachments, 1):
        source_type = a.get("source_type", "attachment")
        label = "Email body" if source_type == "email" else "Attachment"
        sections.append(
            f"Source {i} [{label}]: \"{a['filename']}\"\n"
            f"From email: \"{a['subject']}\" (by {a['sender']})\n"
            f"Content:\n{a['text'][:2500]}"
        )

    prompt = f"""Below are {len(attachments)} content source(s) from today's emails.
Each source is either an email body or an attachment file.
Group them by topic or theme using ALL sources — email bodies and attachments equally.

{chr(10).join(sections)}

Respond ONLY with a valid JSON array in this exact format:
[
  {{
    "topic": "Short topic name",
    "bullets": ["Key point 1", "Key point 2", "Key point 3"],
    "sources": ["filename1.docx", "[Email] subject line", "filename2.pdf"]
  }}
]
Each topic must have 3-5 concise, specific bullet points drawn from the actual content.
If all sources share one topic, return a single object.
Create separate objects only for clearly distinct topics."""

    resp = _groq.chat.completions.create(
        model=_TEXT_MODEL,
        messages=[{"role": "user", "content": prompt}],
        max_tokens=1500,
        temperature=0.2,
    )
    content = resp.choices[0].message.content

    try:
        match = re.search(r'\[.*\]', content, re.DOTALL)
        if match:
            return json.loads(match.group())
    except Exception:
        pass

    return [{"topic": "General", "summary": content[:1000], "sources": []}]


def compile_digest(email_summaries: list[dict]) -> str:
    if not email_summaries:
        return "No emails received."

    lines = []
    for s in email_summaries:
        lines.append(
            f"From: {s['sender']} | Subject: {s['subject']}\n"
            f"Summary: {s['summary']}"
        )

    prompt = f"""You have {len(email_summaries)} email(s). Write a concise digest as bullet points only.

{chr(10).join(lines)}

Output ONLY bullet points, one per email, each starting with "•".
Each bullet should be a concise insight or key point from that email, under 20 words.
Do NOT include sender names or email numbers. No intro text. No headers. Just the bullets."""

    resp = _groq.chat.completions.create(
        model=_TEXT_MODEL,
        messages=[{"role": "user", "content": prompt}],
        max_tokens=400,
        temperature=0.2,
    )
    return resp.choices[0].message.content
