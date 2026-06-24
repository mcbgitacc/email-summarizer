"""
Main orchestrator called when the user clicks 'Create Summary'.
Runs entirely in a background thread so the API returns immediately.

Enterprise upgrade path:
  - Replace _status dict with Redis (one-line swap in get_status/set_status)
  - Replace SessionLocal() with a connection pool (already supported by SQLAlchemy)
"""

import asyncio
import re
from datetime import date, datetime, time, timedelta
from typing import Optional

_HTML_TAG = re.compile(r'<[^>]+>')

from ..database import SessionLocal
from ..models import Attachment, DailyDigest, ProcessedEmail, User
from ..services import attachments as att
from ..services import gmail, graph, summarizer

# ── In-memory status store (swap to Redis for enterprise) ────────────────────
_status: dict[int, dict] = {}
_topic_cache: dict[int, dict] = {}  # {user_id: {"date": "YYYY-MM-DD", "topics": [...]}}


def get_status(user_id: int) -> dict:
    return _status.get(user_id, {"status": "idle", "message": "", "updated_at": None})


def get_topics(user_id: int, from_date: date = None) -> list:
    d = from_date or date.today()
    cached = _topic_cache.get((user_id, d.isoformat()), {})
    return cached.get("topics", [])


def _set_status(user_id: int, status: str, message: str = "") -> None:
    _status[user_id] = {
        "status": status,
        "message": message,
        "updated_at": datetime.utcnow().isoformat(),
    }


# ── Helpers ──────────────────────────────────────────────────────────────────

def _run_async(coro):
    """Run an async coroutine from a sync (background thread) context."""
    loop = asyncio.new_event_loop()
    try:
        return loop.run_until_complete(coro)
    finally:
        loop.close()


def _ensure_fresh_token(user: User, db) -> str:
    """Refresh the access token if it is expired or about to expire."""
    if user.token_expiry and datetime.utcnow() >= user.token_expiry - timedelta(minutes=5):
        if getattr(user, "provider", "outlook") == "gmail":
            token_data = _run_async(gmail.refresh_access_token(user.refresh_token))
        else:
            token_data = graph.refresh_token(user.refresh_token)
        user.access_token = token_data["access_token"]
        if "refresh_token" in token_data:
            user.refresh_token = token_data["refresh_token"]
        user.token_expiry = datetime.utcnow() + timedelta(seconds=token_data.get("expires_in", 3600))
        db.commit()
    return user.access_token


# ── Pipeline entry point ─────────────────────────────────────────────────────

def run_pipeline(user_id: int, from_date: date = None, sender_filter: list[str] = None) -> None:
    """
    Full pipeline:
      Stage 0 — extract text from every attachment
      Stage 1 — summarize each email individually
      Stage 2 — compile all summaries into a daily digest
      Stage 3 — topic clustering across all content
    """
    today = date.today()
    start = from_date or today
    db = SessionLocal()
    try:
        user = db.query(User).filter_by(id=user_id).first()
        if not user:
            _set_status(user_id, "error", "User not found.")
            return

        if start == today:
            date_label = "today"
        else:
            date_label = f"{start.strftime('%b %d')} – {today.strftime('%b %d')}"
        _set_status(user_id, "running", f"Fetching emails for {date_label}…")

        access_token = _ensure_fresh_token(user, db)
        provider = getattr(user, "provider", "outlook")
        if provider == "gmail":
            raw_emails = _run_async(gmail.fetch_emails(access_token, from_date=start))
        else:
            raw_emails = _run_async(graph.fetch_todays_emails(access_token, from_date=start))
        emails = raw_emails

        # Apply sender filter before processing
        if sender_filter:
            if provider == "gmail":
                emails = [e for e in emails if e.get("sender_email", "").lower() in sender_filter]
            else:
                emails = [e for e in emails if e.get("from", {}).get("emailAddress", {}).get("address", "").lower() in sender_filter]

        if not emails:
            _set_status(user_id, "done", f"No emails found for {date_label}.")
            return

        # Delete existing records for the full range so every run is fully fresh
        existing_emails = db.query(ProcessedEmail).filter_by(user_id=user_id).filter(
            ProcessedEmail.received_at >= datetime.combine(start, time.min),
            ProcessedEmail.received_at <= datetime.combine(today, time.max),
        ).all()
        for e in existing_emails:
            db.query(Attachment).filter_by(email_id=e.id).delete()
            db.delete(e)
        db.commit()

        # Deduplicate: same sender + subject, keep most recent
        seen: dict[tuple, dict] = {}
        for email in emails:
            if provider == "gmail":
                sender_addr = email.get("sender_email", "")
                recv_dt     = email.get("received_at")
                recv_cmp    = recv_dt.isoformat() if recv_dt else ""
            else:
                sender_addr = email.get("from", {}).get("emailAddress", {}).get("address", "")
                recv_cmp    = email.get("receivedDateTime", "")
            subject_key = email.get("subject", "").strip().lower()
            key = (sender_addr.lower(), subject_key)
            if key not in seen or recv_cmp > seen[key].get("_recv_cmp", ""):
                email["_recv_cmp"] = recv_cmp
                seen[key] = email
        emails = list(seen.values())

        digest_inputs: list[dict] = []
        all_attachments: list[dict] = []  # collected across all emails for topic clustering

        for idx, email in enumerate(emails, 1):
            message_id = email["id"]
            _set_status(user_id, "running", f"Processing email {idx} of {len(emails)}…")

            # Parse metadata — handle both Gmail and Graph API formats
            if provider == "gmail":
                sender_name  = email.get("sender_name", "")
                sender_email = email.get("sender_email", "")
                subject      = email.get("subject", "(No Subject)")
                body         = email.get("body", "")
                has_att      = email.get("has_attachments", False)
                received_at  = email.get("received_at")
            else:
                sender_name  = email.get("from", {}).get("emailAddress", {}).get("name", "")
                sender_email = email.get("from", {}).get("emailAddress", {}).get("address", "")
                subject      = email.get("subject", "(No Subject)")
                body         = email.get("body", {}).get("content", email.get("bodyPreview", ""))
                has_att      = email.get("hasAttachments", False)
                recv_str     = email.get("receivedDateTime", "")
                received_at  = (
                    datetime.fromisoformat(recv_str.replace("Z", "+00:00")).replace(tzinfo=None)
                    if recv_str else None
                )

            # Stage 0 — attachment extraction
            attachment_texts: list[str] = []
            att_records: list[dict] = []

            if has_att:
                try:
                    if provider == "gmail":
                        raw_payload = email.get("_raw_payload", {})
                        raw_atts = _run_async(gmail.fetch_attachments(access_token, message_id, raw_payload))
                        for raw in raw_atts:
                            fname = raw.get("name", "unknown")
                            ctype = raw.get("mimeType", "application/octet-stream")
                            cb64  = raw.get("contentBytes", "")
                            if not cb64:
                                continue
                            try:
                                extracted = att.process_attachment(fname, ctype, cb64)
                            except Exception as e:
                                extracted = f"[Extraction failed: {e}]"
                            attachment_texts.append(extracted)
                            att_records.append({"filename": fname, "content_type": ctype, "extracted_text": extracted})
                    else:
                        raw_atts = _run_async(graph.fetch_attachments(access_token, message_id))
                        for raw in raw_atts:
                            if raw.get("@odata.type") != "#microsoft.graph.fileAttachment":
                                continue
                            fname = raw.get("name", "unknown")
                            ctype = raw.get("contentType", "application/octet-stream")
                            cb64  = raw.get("contentBytes", "")
                            if not cb64:
                                continue
                            try:
                                extracted = att.process_attachment(fname, ctype, cb64)
                            except Exception as e:
                                extracted = f"[Extraction failed: {e}]"
                            attachment_texts.append(extracted)
                            att_records.append({"filename": fname, "content_type": ctype, "extracted_text": extracted})
                except Exception as e:
                    _set_status(user_id, "running", f"Attachment error on email {idx}: {e}")

            # Stage 1 — per-email summary
            try:
                result = summarizer.summarize_email(
                    subject=subject,
                    sender=f"{sender_name} <{sender_email}>",
                    body=body,
                    attachment_texts=attachment_texts,
                )
            except Exception as e:
                result = {"summary": f"Summary failed: {e}"}

            # Persist email + attachments
            db_email = ProcessedEmail(
                user_id=user_id,
                message_id=message_id,
                sender_name=sender_name,
                sender_email=sender_email,
                subject=subject,
                received_at=received_at,
                has_attachments=has_att,
                individual_summary=result["summary"],
            )
            db.add(db_email)
            db.flush()

            for rec in att_records:
                db.add(Attachment(
                    email_id=db_email.id,
                    filename=rec["filename"],
                    content_type=rec["content_type"],
                    extracted_text=rec["extracted_text"],
                ))
                if rec["extracted_text"] and not rec["extracted_text"].startswith("["):
                    all_attachments.append({
                        "filename": rec["filename"],
                        "subject": subject,
                        "sender": sender_name,
                        "text": rec["extracted_text"],
                        "source_type": "attachment",
                    })

            # Also add the email body itself to the topic content pool
            body_clean = _HTML_TAG.sub(' ', body).strip()[:3000]
            if body_clean:
                all_attachments.append({
                    "filename": f"[Email] {subject}",
                    "subject": subject,
                    "sender": sender_name,
                    "text": body_clean,
                    "source_type": "email",
                })

            db.commit()

            digest_inputs.append({
                "sender": f"{sender_name} <{sender_email}>",
                "subject": subject,
                "summary": result["summary"],
            })

        # Stage 2 — daily digest
        _set_status(user_id, "running", "Compiling daily digest…")
        try:
            digest_text = summarizer.compile_digest(digest_inputs)
        except Exception as e:
            digest_text = f"Digest compilation failed: {e}"

        # Upsert digest keyed by start date of the range
        existing_digest = db.query(DailyDigest).filter_by(user_id=user_id, date=start).first()
        if existing_digest:
            existing_digest.digest_text = digest_text
            existing_digest.email_count = len(digest_inputs)
            existing_digest.created_at  = datetime.utcnow()
        else:
            db.add(DailyDigest(
                user_id=user_id,
                date=start,
                digest_text=digest_text,
                email_count=len(digest_inputs),
            ))
        db.commit()

        # Stage 3 — topic clustering across all attachment content
        if all_attachments:
            _set_status(user_id, "running", "Analysing attachment topics…")
            try:
                topics = summarizer.compile_topics(all_attachments)
            except Exception as e:
                topics = []
        else:
            topics = []
        _topic_cache[(user_id, start.isoformat())] = {"topics": topics}

        _set_status(user_id, "done", f"Done — {len(digest_inputs)} email(s) summarised for {date_label}.")

    except Exception as e:
        _set_status(user_id, "error", str(e))
    finally:
        db.close()
