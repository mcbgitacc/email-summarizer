from datetime import datetime, timedelta
from fastapi import APIRouter, Depends, HTTPException
from fastapi.responses import RedirectResponse
from sqlalchemy.orm import Session
from ..config import settings
from ..database import get_db
from ..models import User
from ..schemas import UserOut
from ..services import graph

router = APIRouter(prefix="/auth", tags=["auth"])


@router.get("/login")
def login():
    """Redirect the user to the Microsoft login page."""
    return RedirectResponse(url=graph.get_auth_url())


@router.get("/callback")
async def callback(
    code: str = None,
    error: str = None,
    error_description: str = None,
    db: Session = Depends(get_db),
):
    """Microsoft redirects here after the user authenticates."""
    if error:
        raise HTTPException(status_code=400, detail=error_description or error)
    if not code:
        raise HTTPException(status_code=400, detail="No authorization code received.")

    token_data = graph.exchange_code(code)
    access_token  = token_data["access_token"]
    refresh_tok   = token_data.get("refresh_token")
    token_expiry  = datetime.utcnow() + timedelta(seconds=token_data.get("expires_in", 3600))

    profile = await graph.get_profile(access_token)
    email   = profile.get("mail") or profile.get("userPrincipalName", "")
    name    = profile.get("displayName", "")

    user = db.query(User).filter_by(email=email, provider="outlook").first()
    if user:
        user.access_token  = access_token
        user.refresh_token = refresh_tok
        user.token_expiry  = token_expiry
        user.name          = name
    else:
        user = User(
            email=email,
            name=name,
            provider="outlook",
            access_token=access_token,
            refresh_token=refresh_tok,
            token_expiry=token_expiry,
        )
        db.add(user)

    db.commit()
    db.refresh(user)

    # Redirect to frontend with user context in query params
    redirect_url = (
        f"{settings.FRONTEND_URL}"
        f"?user_id={user.id}&email={user.email}&name={user.name or ''}"
    )
    return RedirectResponse(url=redirect_url)


@router.get("/me/{user_id}", response_model=UserOut)
def get_me(user_id: int, db: Session = Depends(get_db)):
    """Frontend calls this on load to verify the stored user_id is still valid."""
    user = db.query(User).filter_by(id=user_id).first()
    if not user:
        raise HTTPException(status_code=404, detail="User not found.")
    return user
