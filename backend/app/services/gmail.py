import base64
import email as email_lib
from datetime import datetime, timezone, date as date_type
from typing import Optional

import httpx
from ..config import settings

GOOGLE_AUTH_URL  = "https://accounts.google.com/o/oauth2/v2/auth"
GOOGLE_TOKEN_URL = "https://oauth2.googleapis.com/token"
GMAIL_BASE       = "https://gmail.googleapis.com/gmail/v1"
PEOPLE_BASE      = "https://www.googleapis.com/oauth2/v3"

SCOPES = [
    "https://www.googleapis.com/auth/gmail.readonly",
    "openid",
    "email",
    "profile",
]


def get_auth_url() -> str:
    import urllib.parse
    params = {
        "client_id":     settings.GOOGLE_CLIENT_ID,
        "redirect_uri":  settings.GOOGLE_REDIRECT_URI,
        "response_type": "code",
        "scope":         " ".join(SCOPES),
        "access_type":   "offline",
        "prompt":        "consent",
    }
    return f"{GOOGLE_AUTH_URL}?{urllib.parse.urlencode(params)}"


async def exchange_code(code: str) -> dict:
    async with httpx.AsyncClient() as client:
        r = await client.post(GOOGLE_TOKEN_URL, data={
            "code":          code,
            "client_id":     settings.GOOGLE_CLIENT_ID,
            "client_secret": settings.GOOGLE_CLIENT_SECRET,
            "redirect_uri":  settings.GOOGLE_REDIRECT_URI,
            "grant_type":    "authorization_code",
        })
        r.raise_for_status()
        return r.json()


async def refresh_access_token(refresh_tok: str) -> dict:
    async with httpx.AsyncClient() as client:
        r = await client.post(GOOGLE_TOKEN_URL, data={
            "refresh_token": refresh_tok,
            "client_id":     settings.GOOGLE_CLIENT_ID,
            "client_secret": settings.GOOGLE_CLIENT_SECRET,
            "grant_type":    "refresh_token",
        })
        r.raise_for_status()
        return r.json()


async def get_profile(access_token: str) -> dict:
    async with httpx.AsyncClient() as client:
        r = await client.get(
            f"{PEOPLE_BASE}/userinfo",
            headers={"Authorization": f"Bearer {access_token}"},
        )
        r.raise_for_status()
        data = r.json()
        return {"email": data.get("email", ""), "name": data.get("name", "")}


def _decode_body(payload: dict) -> str:
    """Recursively extract plain text body from a Gmail message payload."""
    mime = payload.get("mimeType", "")

    if mime == "text/plain":
        data = payload.get("body", {}).get("data", "")
        if data:
            return base64.urlsafe_b64decode(data + "==").decode("utf-8", errors="replace")

    if mime.startswith("multipart/"):
        for part in payload.get("parts", []):
            text = _decode_body(part)
            if text:
                return text

    return ""


async def fetch_senders(access_token: str, from_date: Optional[date_type] = None) -> list[dict]:
    """Fetch only sender metadata (no body) for the date range — fast lightweight call."""
    today = date_type.today()
    start = from_date or today
    import datetime as dt
    after  = start.strftime("%Y/%m/%d")
    before = (dt.date(today.year, today.month, today.day) + dt.timedelta(days=1)).strftime("%Y/%m/%d")
    query  = f"in:inbox after:{after} before:{before}"

    messages = []
    page_token = None
    async with httpx.AsyncClient(timeout=30) as client:
        while True:
            params = {"q": query, "maxResults": 100}
            if page_token:
                params["pageToken"] = page_token
            r = await client.get(
                f"{GMAIL_BASE}/users/me/messages",
                headers={"Authorization": f"Bearer {access_token}"},
                params=params,
            )
            r.raise_for_status()
            data = r.json()
            messages.extend(data.get("messages", []))
            page_token = data.get("nextPageToken")
            if not page_token:
                break

    senders: dict[str, dict] = {}
    async with httpx.AsyncClient(timeout=30) as client:
        for msg in messages:
            r = await client.get(
                f"{GMAIL_BASE}/users/me/messages/{msg['id']}",
                headers={"Authorization": f"Bearer {access_token}"},
                params={"format": "metadata", "metadataHeaders": "From"},
            )
            r.raise_for_status()
            hdrs = {h["name"].lower(): h["value"] for h in r.json().get("payload", {}).get("headers", [])}
            from_raw = hdrs.get("from", "")
            if "<" in from_raw:
                name  = from_raw.split("<")[0].strip().strip('"')
                email = from_raw.split("<")[1].rstrip(">").strip()
            else:
                name  = ""
                email = from_raw.strip()
            if email and email.lower() not in senders:
                senders[email.lower()] = {"email": email, "name": name}

    return list(senders.values())


async def fetch_emails(access_token: str, from_date: Optional[date_type] = None) -> list[dict]:
    today = date_type.today()
    start = from_date or today

    # Gmail query: after:YYYY/MM/DD before:YYYY/MM/DD
    after  = start.strftime("%Y/%m/%d")
    before_date = date_type(today.year, today.month, today.day)
    # Add 1 day to include today fully
    import datetime as dt
    before = (dt.date(today.year, today.month, today.day) + dt.timedelta(days=1)).strftime("%Y/%m/%d")

    query = f"in:inbox after:{after} before:{before}"

    messages = []
    page_token = None

    async with httpx.AsyncClient(timeout=30) as client:
        while True:
            params = {"q": query, "maxResults": 50}
            if page_token:
                params["pageToken"] = page_token

            r = await client.get(
                f"{GMAIL_BASE}/users/me/messages",
                headers={"Authorization": f"Bearer {access_token}"},
                params=params,
            )
            r.raise_for_status()
            data = r.json()
            messages.extend(data.get("messages", []))
            page_token = data.get("nextPageToken")
            if not page_token:
                break

    # Fetch full details for each message
    emails = []
    async with httpx.AsyncClient(timeout=30) as client:
        for msg in messages:
            r = await client.get(
                f"{GMAIL_BASE}/users/me/messages/{msg['id']}",
                headers={"Authorization": f"Bearer {access_token}"},
                params={"format": "full"},
            )
            r.raise_for_status()
            full = r.json()

            headers = {h["name"].lower(): h["value"] for h in full.get("payload", {}).get("headers", [])}
            subject = headers.get("subject", "(No Subject)")
            from_raw = headers.get("from", "")
            date_str = headers.get("date", "")

            # Parse sender name and email
            sender_name  = ""
            sender_email = ""
            if "<" in from_raw:
                sender_name  = from_raw.split("<")[0].strip().strip('"')
                sender_email = from_raw.split("<")[1].rstrip(">").strip()
            else:
                sender_email = from_raw.strip()

            # Parse received datetime — always normalize to naive UTC for consistent DB storage
            received_at = None
            try:
                from email.utils import parsedate_to_datetime
                dt = parsedate_to_datetime(date_str)
                if dt.tzinfo is None:
                    dt = dt.replace(tzinfo=timezone.utc)
                received_at = dt.astimezone(timezone.utc).replace(tzinfo=None)
            except Exception:
                pass

            body = _decode_body(full.get("payload", {}))
            has_attachments = any(
                p.get("filename") for p in _get_all_parts(full.get("payload", {}))
            )

            emails.append({
                "id":              full["id"],
                "subject":         subject,
                "sender_name":     sender_name,
                "sender_email":    sender_email,
                "received_at":     received_at,
                "body":            body,
                "has_attachments": has_attachments,
                "_raw_payload":    full.get("payload", {}),
            })

    return emails


def _get_all_parts(payload: dict) -> list[dict]:
    parts = []
    if payload.get("filename"):
        parts.append(payload)
    for part in payload.get("parts", []):
        parts.extend(_get_all_parts(part))
    return parts


async def fetch_attachments(access_token: str, message_id: str, payload: dict) -> list[dict]:
    """Return list of {name, mimeType, data_bytes} for all file attachments."""
    results = []
    parts = _get_all_parts(payload)

    async with httpx.AsyncClient(timeout=60) as client:
        for part in parts:
            fname = part.get("filename", "")
            if not fname:
                continue
            att_id = part.get("body", {}).get("attachmentId")
            if not att_id:
                # inline data
                data = part.get("body", {}).get("data", "")
                if data:
                    results.append({
                        "name":        fname,
                        "mimeType":    part.get("mimeType", "application/octet-stream"),
                        "contentBytes": data,
                    })
                continue

            r = await client.get(
                f"{GMAIL_BASE}/users/me/messages/{message_id}/attachments/{att_id}",
                headers={"Authorization": f"Bearer {access_token}"},
            )
            r.raise_for_status()
            att_data = r.json()
            results.append({
                "name":        fname,
                "mimeType":    part.get("mimeType", "application/octet-stream"),
                "contentBytes": att_data.get("data", ""),
            })

    return results
