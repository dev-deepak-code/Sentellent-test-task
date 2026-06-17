"""Initial migration

Revision ID: 0001
Revises: 
Create Date: 2026-06-17 15:21:54.075183

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa
import sqlmodel


# revision identifiers, used by Alembic.
revision: str = '0001'
down_revision: Union[str, Sequence[str], None] = None
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    """Upgrade schema."""
    # Use inspector to check table presence
    bind = op.get_bind()
    inspector = sa.inspect(bind)
    tables = inspector.get_table_names()

    # 1. users table
    if "users" not in tables:
        op.create_table(
            "users",
            sa.Column("id", sa.UUID(), nullable=False),
            sa.Column("email", sqlmodel.sql.sqltypes.AutoString(), nullable=False),
            sa.Column("full_name", sqlmodel.sql.sqltypes.AutoString(length=100), nullable=True),
            sa.Column("picture", sqlmodel.sql.sqltypes.AutoString(), nullable=True),
            sa.Column("is_active", sa.Boolean(), nullable=False),
            sa.Column("created_at", sa.DateTime(), nullable=False),
            sa.Column("gmail_enabled", sa.Boolean(), nullable=False),
            sa.Column("calendar_enabled", sa.Boolean(), nullable=False),
            sa.Column("long_term_memory", sqlmodel.sql.sqltypes.AutoString(), nullable=True),
            sa.PrimaryKeyConstraint("id"),
            if_not_exists=True,
        )
        op.create_index(op.f("ix_users_id"), "users", ["id"], unique=False)
        op.create_index(op.f("ix_users_email"), "users", ["email"], unique=True)
    else:
        # Alter columns if users already exists
        columns = [c["name"] for c in inspector.get_columns("users")]
        if "gmail_enabled" in columns:
            op.alter_column('users', 'gmail_enabled',
                       existing_type=sa.BOOLEAN(),
                       nullable=False)
        if "calendar_enabled" in columns:
            op.alter_column('users', 'calendar_enabled',
                       existing_type=sa.BOOLEAN(),
                       nullable=False)
        if "long_term_memory" in columns:
            op.alter_column('users', 'long_term_memory',
                       existing_type=sa.TEXT(),
                       type_=sqlmodel.sql.sqltypes.AutoString(),
                       existing_nullable=True)

    # 2. chat_sessions table
    if "chat_sessions" not in tables:
        op.create_table(
            "chat_sessions",
            sa.Column("id", sa.UUID(), nullable=False),
            sa.Column("title", sqlmodel.sql.sqltypes.AutoString(length=255), nullable=False),
            sa.Column("user_id", sa.UUID(), nullable=False),
            sa.Column("created_at", sa.DateTime(), nullable=False),
            sa.ForeignKeyConstraint(["user_id"], ["users.id"]),
            sa.PrimaryKeyConstraint("id"),
            if_not_exists=True,
        )
        op.create_index(op.f("ix_chat_sessions_id"), "chat_sessions", ["id"], unique=False)
        op.create_index(op.f("ix_chat_sessions_user_id"), "chat_sessions", ["user_id"], unique=False)

    # 3. chat_messages table
    if "chat_messages" not in tables:
        op.create_table(
            "chat_messages",
            sa.Column("id", sa.UUID(), nullable=False),
            sa.Column("session_id", sa.UUID(), nullable=False),
            sa.Column("role", sqlmodel.sql.sqltypes.AutoString(length=20), nullable=False),
            sa.Column("content", sqlmodel.sql.sqltypes.AutoString(), nullable=False),
            sa.Column("created_at", sa.DateTime(), nullable=False),
            sa.ForeignKeyConstraint(["session_id"], ["chat_sessions.id"]),
            sa.PrimaryKeyConstraint("id"),
            if_not_exists=True,
        )
        op.create_index(op.f("ix_chat_messages_id"), "chat_messages", ["id"], unique=False)
        op.create_index(op.f("ix_chat_messages_session_id"), "chat_messages", ["session_id"], unique=False)

    # 4. memories table
    if "memories" not in tables:
        op.create_table(
            "memories",
            sa.Column("id", sa.UUID(), primary_key=True),
            sa.Column("user_id", sa.UUID(), nullable=False),
            sa.Column("type", sqlmodel.sql.sqltypes.AutoString(), nullable=False),
            sa.Column("data", sa.JSON(), nullable=False),
            sa.Column("created_at", sa.DateTime(), nullable=False),
            sa.Column("updated_at", sa.DateTime(), nullable=False),
            if_not_exists=True,
        )


def downgrade() -> None:
    """Downgrade schema."""
    # Use inspector to check table presence
    bind = op.get_bind()
    inspector = sa.inspect(bind)
    tables = inspector.get_table_names()

    if "memories" in tables:
        op.drop_table("memories")
    if "chat_messages" in tables:
        op.drop_table("chat_messages")
    if "chat_sessions" in tables:
        op.drop_table("chat_sessions")
    if "users" in tables:
        op.drop_table("users")
