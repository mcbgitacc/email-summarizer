from datetime import datetime
from sqlalchemy import Boolean, Column, Date, DateTime, ForeignKey, Integer, String, Text, UniqueConstraint
from sqlalchemy.orm import relationship
from .database import Base


class User(Base):
    __tablename__ = "users"
    __table_args__ = (UniqueConstraint("email", "provider", name="uq_email_provider"),)

    id = Column(Integer, primary_key=True, index=True)
    email = Column(String, index=True, nullable=False)
    name = Column(String)
    provider = Column(String, nullable=False, default="outlook")
    access_token = Column(Text)
    refresh_token = Column(Text)
    token_expiry = Column(DateTime)
    created_at = Column(DateTime, default=datetime.utcnow)

    emails = relationship("ProcessedEmail", back_populates="user", cascade="all, delete-orphan")
    digests = relationship("DailyDigest", back_populates="user", cascade="all, delete-orphan")


class ProcessedEmail(Base):
    __tablename__ = "processed_emails"

    id = Column(Integer, primary_key=True, index=True)
    user_id = Column(Integer, ForeignKey("users.id"), nullable=False)
    message_id = Column(String, unique=True, index=True, nullable=False)
    sender_name = Column(String)
    sender_email = Column(String)
    subject = Column(String)
    received_at = Column(DateTime)
    has_attachments = Column(Boolean, default=False)
    individual_summary = Column(Text)
    urgency = Column(String)
    action_items = Column(Text)
    processed_at = Column(DateTime, default=datetime.utcnow)

    user = relationship("User", back_populates="emails")
    attachments = relationship("Attachment", back_populates="email", cascade="all, delete-orphan")


class Attachment(Base):
    __tablename__ = "attachments"

    id = Column(Integer, primary_key=True, index=True)
    email_id = Column(Integer, ForeignKey("processed_emails.id"), nullable=False)
    filename = Column(String)
    content_type = Column(String)
    extracted_text = Column(Text)

    email = relationship("ProcessedEmail", back_populates="attachments")


class DailyDigest(Base):
    __tablename__ = "daily_digests"

    id = Column(Integer, primary_key=True, index=True)
    user_id = Column(Integer, ForeignKey("users.id"), nullable=False)
    date = Column(Date, index=True)
    digest_text = Column(Text)
    email_count = Column(Integer, default=0)
    created_at = Column(DateTime, default=datetime.utcnow)

    user = relationship("User", back_populates="digests")
