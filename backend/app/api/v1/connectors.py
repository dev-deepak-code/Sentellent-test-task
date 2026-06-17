import os
from fastapi import APIRouter, Depends, HTTPException, status
from sqlmodel import Session
from pydantic import BaseModel
from typing import Dict, Any, Optional
from app.core.db import get_session
from app.api.deps import get_current_user
from app.models.models import User
from app.core.config import settings
from app.core.logging_config import logger
from composio import Composio

router = APIRouter(prefix="/connectors", tags=["Connectors Management"])

class ConnectorsUpdate(BaseModel):
    gmail_enabled: bool
    calendar_enabled: bool
    redirect_url: Optional[str] = None

class ConnectorsResponse(BaseModel):
    gmail: bool
    calendar: bool
    gmail_auth_url: Optional[str] = None
    calendar_auth_url: Optional[str] = None

@router.get("", response_model=ConnectorsResponse)
def get_connectors(current_user: User = Depends(get_current_user)) -> ConnectorsResponse:
    """
    Get current connector states for the authenticated user.
    """
    return ConnectorsResponse(
        gmail=current_user.gmail_enabled,
        calendar=current_user.calendar_enabled
    )

@router.post("", response_model=ConnectorsResponse)
def update_connectors(
    payload: ConnectorsUpdate,
    db: Session = Depends(get_session),
    current_user: User = Depends(get_current_user)
) -> ConnectorsResponse:
    """
    Update connector states for the authenticated user and manage Composio connections.
    """
    if settings.COMPOSIO_API_KEY:
        os.environ["COMPOSIO_API_KEY"] = settings.COMPOSIO_API_KEY

    c = Composio()
    gmail_auth_url = None
    calendar_auth_url = None

    # --- Handle Gmail ---
    if payload.gmail_enabled and not current_user.gmail_enabled:
        # Delete any existing connections on Composio first to force a fresh OAuth link
        try:
            res = c.connected_accounts.list(user_ids=[current_user.email])
            for item in res.items:
                if item.toolkit.slug == "gmail":
                    c.connected_accounts.delete(item.id)
                    logger.info(f"ConnectorsAPI: Cleared existing Gmail account {item.id}")
        except Exception as e:
            logger.error(f"ConnectorsAPI: Error clearing Gmail accounts: {e}")

        # Generate fresh authorization
        try:
            logger.info(f"ConnectorsAPI: Generating Gmail auth URL for {current_user.email}")
            session = c.create(user_id=current_user.email, toolkits=["GMAIL"])
            auth_req = session.authorize(
                "gmail",
                callback_url=payload.redirect_url or settings.AUTH_URL
            )
            gmail_auth_url = auth_req.redirect_url
        except Exception as e:
            logger.error(f"ConnectorsAPI: Failed to initiate Gmail auth: {e}")
            raise HTTPException(
                status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
                detail="Failed to initiate Gmail connection with Composio."
            )
        current_user.gmail_enabled = True
    elif not payload.gmail_enabled and current_user.gmail_enabled:
        # User toggled OFF. Disconnect and delete all Gmail connected accounts.
        logger.info(f"ConnectorsAPI: Disconnecting/Deleting Gmail accounts for {current_user.email}")
        try:
            res = c.connected_accounts.list(user_ids=[current_user.email])
            for item in res.items:
                if item.toolkit.slug == "gmail":
                    c.connected_accounts.delete(item.id)
                    logger.info(f"ConnectorsAPI: Deleted connected account {item.id}")
        except Exception as e:
            logger.error(f"ConnectorsAPI: Failed to delete Gmail accounts from Composio: {e}")
        current_user.gmail_enabled = False

    # --- Handle Google Calendar ---
    if payload.calendar_enabled and not current_user.calendar_enabled:
        # Delete any existing connections on Composio first to force a fresh OAuth link
        try:
            res = c.connected_accounts.list(user_ids=[current_user.email])
            for item in res.items:
                if item.toolkit.slug == "googlecalendar":
                    c.connected_accounts.delete(item.id)
                    logger.info(f"ConnectorsAPI: Cleared existing Calendar account {item.id}")
        except Exception as e:
            logger.error(f"ConnectorsAPI: Error clearing Calendar accounts: {e}")

        # Generate fresh authorization
        try:
            logger.info(f"ConnectorsAPI: Generating Google Calendar auth URL for {current_user.email}")
            session = c.create(user_id=current_user.email, toolkits=["googlecalendar"])
            auth_req = session.authorize(
                "googlecalendar",
                callback_url=payload.redirect_url or settings.AUTH_URL
            )
            calendar_auth_url = auth_req.redirect_url
        except Exception as e:
            logger.error(f"ConnectorsAPI: Failed to initiate Calendar auth: {e}")
            raise HTTPException(
                status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
                detail="Failed to initiate Google Calendar connection with Composio."
            )
        current_user.calendar_enabled = True
    elif not payload.calendar_enabled and current_user.calendar_enabled:
        # User toggled OFF. Disconnect and delete all Calendar connected accounts.
        logger.info(f"ConnectorsAPI: Disconnecting/Deleting Calendar accounts for {current_user.email}")
        try:
            res = c.connected_accounts.list(user_ids=[current_user.email])
            for item in res.items:
                if item.toolkit.slug == "googlecalendar":
                    c.connected_accounts.delete(item.id)
                    logger.info(f"ConnectorsAPI: Deleted connected account {item.id}")
        except Exception as e:
            logger.error(f"ConnectorsAPI: Failed to delete Calendar accounts from Composio: {e}")
        current_user.calendar_enabled = False

    db.add(current_user)
    db.commit()
    db.refresh(current_user)

    return ConnectorsResponse(
        gmail=current_user.gmail_enabled,
        calendar=current_user.calendar_enabled,
        gmail_auth_url=gmail_auth_url,
        calendar_auth_url=calendar_auth_url
    )
