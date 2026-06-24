from datetime import datetime, timedelta, timezone
from typing import Optional
import msal
import httpx
from ..config import settings

GRAPH_BASE = "https://graph.microsoft.com/v1.0"
SCOPES = ["Mail.Read", "User.Read"]


def _msal_app():
    return msal.ConfidentialClientApplication(
        client_id=settings.CLIENT_ID,
        client_credential=settings.CLIENT_SECRET,
        authority=f"https://login.microsoftonline.com/{settings.TENANT_ID}",
    )


def get_auth_url() -> str:
    return _msal_app().get_authorization_request_url(
        scopes=SCOPES,
        redirect_uri=settings.REDIRECT_URI,
        prompt="select_account",
    )


def exchange_code(code: str) -> dict:
    result = _msal_app().acquire_token_by_authorization_code(
        code=code,
        scopes=SCOPES,
        redirect_uri=settings.REDIRECT_URI,
    )
    if "error" in result:
        raise ValueError(result.get("error_description", result["error"]))
    return result


def refresh_token(refresh_tok: str) -> dict:
    result = _msal_app().acquire_token_by_refresh_token(
        refresh_token=refresh_tok,
        scopes=SCOPES,
    )
    if "error" in result:
        raise ValueError(result.get("error_description", result["error"]))
    return result


async def get_profile(access_token: str) -> dict:
    async with httpx.AsyncClient() as client:
        r = await client.get(
            f"{GRAPH_BASE}/me",
            headers={"Authorization": f"Bearer {access_token}"},
        )
        r.raise_for_status()
        return r.json()


async def fetch_senders(access_token: str, from_date=None) -> list[dict]:
    """Fetch only sender metadata (no body) for the date range."""
    from datetime import date as date_type
    today = date_type.today()
    start = from_date or today
    day_start = datetime(start.year, start.month, start.day, 0, 0, 0, tzinfo=timezone.utc)
    day_end   = datetime(today.year, today.month, today.day, 23, 59, 59, tzinfo=timezone.utc)

    url = (
        f"{GRAPH_BASE}/me/mailFolders/inbox/messages"
        f"?$filter=receivedDateTime ge {day_start.strftime('%Y-%m-%dT%H:%M:%SZ')} and receivedDateTime le {day_end.strftime('%Y-%m-%dT%H:%M:%SZ')}"
        f"&$top=100&$select=from"
    )

    senders: dict[str, dict] = {}
    async with httpx.AsyncClient(timeout=30) as client:
        while url:
            r = await client.get(url, headers={"Authorization": f"Bearer {access_token}"})
            r.raise_for_status()
            data = r.json()
            for msg in data.get("value", []):
                addr  = msg.get("from", {}).get("emailAddress", {})
                email = addr.get("address", "")
                name  = addr.get("name", "")
                if email and email.lower() not in senders:
                    senders[email.lower()] = {"email": email, "name": name}
            url = data.get("@odata.nextLink")

    return list(senders.values())


async def fetch_todays_emails(access_token: str, from_date=None) -> list[dict]:
    from datetime import date as date_type
    today = date_type.today()
    start = from_date or today
    day_start = datetime(start.year, start.month, start.day, 0, 0, 0, tzinfo=timezone.utc)
    day_end   = datetime(today.year, today.month, today.day, 23, 59, 59, tzinfo=timezone.utc)
    start_str = day_start.strftime("%Y-%m-%dT%H:%M:%SZ")
    end_str   = day_end.strftime("%Y-%m-%dT%H:%M:%SZ")

    url = (
        f"{GRAPH_BASE}/me/mailFolders/inbox/messages"
        f"?$filter=receivedDateTime ge {start_str} and receivedDateTime le {end_str}"
        f"&$top=50"
        f"&$select=id,subject,from,receivedDateTime,body,bodyPreview,hasAttachments"
        f"&$orderby=receivedDateTime desc"
    )

    emails = []
    async with httpx.AsyncClient(timeout=30) as client:
        while url:
            r = await client.get(url, headers={"Authorization": f"Bearer {access_token}"})
            r.raise_for_status()
            data = r.json()
            emails.extend(data.get("value", []))
            url = data.get("@odata.nextLink")

    return emails


async def fetch_attachments(access_token: str, message_id: str) -> list[dict]:
    async with httpx.AsyncClient(timeout=60) as client:
        r = await client.get(
            f"{GRAPH_BASE}/me/messages/{message_id}/attachments",
            headers={"Authorization": f"Bearer {access_token}"},
        )
        r.raise_for_status()
        return r.json().get("value", [])
