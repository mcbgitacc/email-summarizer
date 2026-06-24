from datetime import date, datetime, time
from typing import List, Optional
from fastapi import APIRouter, BackgroundTasks, Depends, HTTPException
from sqlalchemy.orm import Session
from ..database import get_db
from ..models import DailyDigest, ProcessedEmail, User
from ..schemas import DailyDigestOut, EmailSummaryOut, RunStatusOut
from ..services.pipeline import get_status, get_topics, run_pipeline, _ensure_fresh_token, _run_async
from ..services import gmail, graph

router = APIRouter(prefix="/api", tags=["summaries"])


def _require_user(user_id: int, db: Session) -> User:
    user = db.query(User).filter_by(id=user_id).first()
    if not user:
        raise HTTPException(status_code=404, detail="User not found.")
    return user


# ── Pipeline control ──────────────────────────────────────────────────────────

@router.post("/run", response_model=RunStatusOut)
def run_now(
    user_id: int,
    background_tasks: BackgroundTasks,
    from_date: Optional[date] = None,
    sender_emails: Optional[str] = None,
    db: Session = Depends(get_db),
):
    user = _require_user(user_id, db)
    if not user.refresh_token:
        raise HTTPException(status_code=401, detail="No valid token. Please log in again.")

    status = get_status(user_id)
    if status["status"] == "running":
        return RunStatusOut(status="running", message="Already running.", updated_at=status["updated_at"])

    sender_filter = [s.strip().lower() for s in sender_emails.split(",")] if sender_emails else None
    background_tasks.add_task(run_pipeline, user_id, from_date, sender_filter)
    return RunStatusOut(status="running", message="Pipeline started.")


@router.get("/senders")
def get_senders(user_id: int, from_date: Optional[date] = None, db: Session = Depends(get_db)):
    user = _require_user(user_id, db)

    # Try live API first (pre-run sender discovery)
    try:
        access_token = _ensure_fresh_token(user, db)
        provider = getattr(user, "provider", "outlook")
        if provider == "gmail":
            live = _run_async(gmail.fetch_senders(access_token, from_date))
        else:
            live = _run_async(graph.fetch_senders(access_token, from_date))
        if live:
            return live
    except Exception:
        pass

    # Fallback: senders from already-processed emails in DB
    start = from_date or date.today()
    today = date.today()
    rows = (
        db.query(ProcessedEmail)
        .filter(
            ProcessedEmail.user_id == user_id,
            ProcessedEmail.received_at >= datetime.combine(start, time.min),
            ProcessedEmail.received_at <= datetime.combine(today, time.max),
        )
        .all()
    )
    seen: dict[str, dict] = {}
    for r in rows:
        if r.sender_email and r.sender_email.lower() not in seen:
            seen[r.sender_email.lower()] = {"email": r.sender_email, "name": r.sender_name or ""}
    return list(seen.values())


@router.get("/status", response_model=RunStatusOut)
def pipeline_status(user_id: int, db: Session = Depends(get_db)):
    _require_user(user_id, db)
    s = get_status(user_id)
    return RunStatusOut(**s)


# ── Data endpoints ────────────────────────────────────────────────────────────

@router.get("/digest/today")
def digest_today(user_id: int, from_date: Optional[date] = None, db: Session = Depends(get_db)):
    _require_user(user_id, db)
    d = from_date or date.today()
    digest = db.query(DailyDigest).filter_by(user_id=user_id, date=d).first()
    if not digest:
        return {"digest": None, "message": "No digest yet — click 'Create Summary' to generate."}
    return {"digest": DailyDigestOut.model_validate(digest)}


@router.get("/emails/today", response_model=List[EmailSummaryOut])
def emails_today(user_id: int, from_date: Optional[date] = None, db: Session = Depends(get_db)):
    _require_user(user_id, db)
    start = from_date or date.today()
    today = date.today()
    day_start = datetime.combine(start, time.min)
    day_end   = datetime.combine(today, time.max)
    return (
        db.query(ProcessedEmail)
        .filter(
            ProcessedEmail.user_id == user_id,
            ProcessedEmail.received_at >= day_start,
            ProcessedEmail.received_at <= day_end,
        )
        .order_by(ProcessedEmail.received_at.desc())
        .all()
    )


@router.get("/topics/today")
def topics_today(user_id: int, from_date: Optional[date] = None, db: Session = Depends(get_db)):
    _require_user(user_id, db)
    d = from_date or date.today()
    return {"topics": get_topics(user_id, d)}


@router.get("/digest/history", response_model=List[DailyDigestOut])
def digest_history(user_id: int, db: Session = Depends(get_db)):
    _require_user(user_id, db)
    return (
        db.query(DailyDigest)
        .filter_by(user_id=user_id)
        .order_by(DailyDigest.date.desc())
        .limit(30)
        .all()
    )


@router.get("/emails/{from_date}", response_model=List[EmailSummaryOut])
def emails_by_date(from_date: date, user_id: int, db: Session = Depends(get_db)):
    _require_user(user_id, db)
    day_start = datetime.combine(from_date, time.min)
    day_end   = datetime.combine(from_date, time.max)
    return (
        db.query(ProcessedEmail)
        .filter(
            ProcessedEmail.user_id == user_id,
            ProcessedEmail.received_at >= day_start,
            ProcessedEmail.received_at <= day_end,
        )
        .order_by(ProcessedEmail.received_at.desc())
        .all()
    )
