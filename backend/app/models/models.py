import uuid
from datetime import datetime, timezone
from typing import Optional, List
from sqlmodel import Field, SQLModel, Relationship

class User(SQLModel, table=True):
    """
    User model representing individuals in the platform.
    Uses UUID to prevent ID enumeration attacks.
    """
    __tablename__ = "users"

    id: uuid.UUID = Field(default_factory=uuid.uuid4, primary_key=True, index=True)
    email: str = Field(unique=True, index=True, nullable=False)
    full_name: Optional[str] = Field(default=None, max_length=100)
    picture: Optional[str] = Field(default=None)
    is_active: bool = Field(default=True)
    created_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))
    gmail_enabled: bool = Field(default=False)
    calendar_enabled: bool = Field(default=False)
    long_term_memory: Optional[str] = Field(default="", nullable=True)

    # Relationships
    sessions: List["ChatSession"] = Relationship(back_populates="user", sa_relationship_kwargs={"cascade": "all, delete-orphan"})

class ChatSession(SQLModel, table=True):
    """
    ChatSession represents individual conversation workspaces created by users.
    """
    __tablename__ = "chat_sessions"

    id: uuid.UUID = Field(default_factory=uuid.uuid4, primary_key=True, index=True)
    title: str = Field(default="New Chat Workspace", max_length=255)
    user_id: uuid.UUID = Field(foreign_key="users.id", index=True, nullable=False)
    created_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))

    # Relationships
    user: User = Relationship(back_populates="sessions")
    messages: List["ChatMessage"] = Relationship(back_populates="session", sa_relationship_kwargs={"cascade": "all, delete-orphan"})

class ChatMessage(SQLModel, table=True):
    """
    ChatMessage represents individual message bubbles sent by user or assistant inside a session.
    """
    __tablename__ = "chat_messages"

    id: uuid.UUID = Field(default_factory=uuid.uuid4, primary_key=True, index=True)
    session_id: uuid.UUID = Field(foreign_key="chat_sessions.id", index=True, nullable=False)
    role: str = Field(nullable=False, max_length=20)  # 'user' or 'assistant'
    content: str = Field(nullable=False)
    created_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))

    # Relationships
    session: ChatSession = Relationship(back_populates="messages")
