from datetime import date, datetime
from typing import List, Optional
from pydantic import BaseModel


class AttachmentOut(BaseModel):
    id: int
    filename: Optional[str]
    content_type: Optional[str]

    model_config = {"from_attributes": True}


class EmailSummaryOut(BaseModel):
    id: int
    message_id: str
    sender_name: Optional[str]
    sender_email: Optional[str]
    subject: Optional[str]
    received_at: Optional[datetime]
    has_attachments: bool
    individual_summary: Optional[str]
    urgency: Optional[str]
    action_items: Optional[str]
    processed_at: datetime
    attachments: List[AttachmentOut] = []

    model_config = {"from_attributes": True}


class DailyDigestOut(BaseModel):
    id: int
    date: date
    digest_text: str
    email_count: int
    created_at: datetime

    model_config = {"from_attributes": True}


class UserOut(BaseModel):
    id: int
    email: str
    name: Optional[str]

    model_config = {"from_attributes": True}


class RunStatusOut(BaseModel):
    status: str        # "idle" | "running" | "done" | "error"
    message: str = ""
    updated_at: Optional[str] = None
