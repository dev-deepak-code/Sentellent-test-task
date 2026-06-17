from fastapi import APIRouter, Depends, HTTPException, status
from sqlmodel import Session, select
from pydantic import BaseModel
from app.core.db import get_session
from app.core.security import create_access_token
from app.core.logging_config import logger
from app.api.deps import get_current_user
from app.services.google_auth_service import GoogleAuthService
from app.models.models import User
from typing import Dict, Any

router = APIRouter(prefix="/auth", tags=["Authentication"])

class TokenExchangeRequest(BaseModel):
    code: str

@router.get("/google/login", response_model=Dict[str, str])
def get_google_login_url() -> Dict[str, str]:
    """
    Returns the Google OAuth 2.0 consent URL for authentication.
    """
    try:
        url = GoogleAuthService.get_login_url()
        return {"url": url}
    except Exception as e:
        logger.error(f"AuthAPI: Failed to generate login URL: {e}")
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Error generating login URL."
        )

@router.post("/google/callback", response_model=Dict[str, Any])
def google_callback(
    request: TokenExchangeRequest,
    db: Session = Depends(get_session)
) -> Dict[str, Any]:
    """
    Callback handler for Google OAuth.
    Exchanges authorization code for token, loads user info, registers/updates the user,
    and returns a local JWT access token.
    """
    try:
        code = request.code
        # Exchange code for Google tokens
        tokens = GoogleAuthService.exchange_code_for_tokens(code)
        if not tokens or "access_token" not in tokens:
            logger.warning("AuthAPI: Google token exchange failed or missing access token.")
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Failed to authenticate with Google. Invalid authorization code."
            )
            
        access_token = tokens["access_token"]
        
        # Load user details
        profile = GoogleAuthService.get_user_info(access_token)
        if not profile or not profile.get("email"):
            logger.warning("AuthAPI: Failed to retrieve user profile from Google.")
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Failed to retrieve user profile information from Google."
            )
            
        email = profile["email"]
        full_name = profile["full_name"]
        picture = profile["picture"]
        
        # Check if user already exists
        user = db.exec(select(User).where(User.email == email)).first()
        
        if not user:
            logger.info(f"AuthAPI: User '{email}' not found. Creating a new user account.")
            user = User(
                email=email,
                full_name=full_name,
                picture=picture
            )
            db.add(user)
            db.commit()
            db.refresh(user)
        else:
            # Update user info if changed
            user.full_name = full_name
            user.picture = picture
            db.add(user)
            db.commit()
            db.refresh(user)
            logger.info(f"AuthAPI: Existing user '{email}' logged in.")

        # Generate custom backend JWT token
        jwt_token = create_access_token(subject=user.email)
        
        return {
            "access_token": jwt_token,
            "token_type": "bearer",
            "user": {
                "id": str(user.id),
                "email": user.email,
                "full_name": user.full_name,
                "picture": user.picture
            }
        }
        
    except HTTPException:
        raise
    except Exception as e:
        logger.error(f"AuthAPI: Callback processing crashed: {e}")
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Internal authentication callback error."
        )

@router.get("/me")
def get_me(current_user: User = Depends(get_current_user)) -> Dict[str, Any]:
    """
    Returns the authenticated user's profile information.
    """
    return {
        "id": str(current_user.id),
        "email": current_user.email,
        "full_name": current_user.full_name,
        "picture": current_user.picture,
        "is_active": current_user.is_active,
        "created_at": current_user.created_at
    }
