from datetime import datetime, timedelta
from fastapi import APIRouter, Depends, HTTPException
from fastapi.responses import RedirectResponse
from sqlalchemy.orm import Session
from ..database import get_db
from ..models import User
from ..config import settings
from ..services import gmail
import asyncio

router = APIRouter(prefix="/auth/gmail", tags=["auth-gmail"])


def _run_async(coro):
    loop = asyncio.new_event_loop()
    try:
        return loop.run_until_complete(coro)
    finally:
        loop.close()


@router.get("/login")
def gmail_login():
    return RedirectResponse(gmail.get_auth_url())


@router.get("/callback")
def gmail_callback(code: str = None, error: str = None, db: Session = Depends(get_db)):
    if error or not code:
        return RedirectResponse(f"{settings.FRONTEND_URL}?error=gmail_auth_failed")

    try:
        token_data = _run_async(gmail.exchange_code(code))
    except Exception as e:
        return RedirectResponse(f"{settings.FRONTEND_URL}?error=token_exchange_failed")

    access_token  = token_data.get("access_token")
    refresh_token = token_data.get("refresh_token")
    expires_in    = token_data.get("expires_in", 3600)
    token_expiry  = datetime.utcnow() + timedelta(seconds=expires_in)

    try:
        profile = _run_async(gmail.get_profile(access_token))
    except Exception:
        return RedirectResponse(f"{settings.FRONTEND_URL}?error=profile_fetch_failed")

    email = profile.get("email", "")
    name  = profile.get("name", "")

    # Upsert user
    user = db.query(User).filter_by(email=email, provider="gmail").first()
    if user:
        user.name          = name
        user.access_token  = access_token
        user.token_expiry  = token_expiry
        if refresh_token:
            user.refresh_token = refresh_token
    else:
        user = User(
            email=email,
            name=name,
            provider="gmail",
            access_token=access_token,
            refresh_token=refresh_token,
            token_expiry=token_expiry,
        )
        db.add(user)

    db.commit()
    db.refresh(user)

    import urllib.parse
    params = urllib.parse.urlencode({"user_id": user.id, "email": email, "name": name})
    return RedirectResponse(f"{settings.FRONTEND_URL}?{params}")
