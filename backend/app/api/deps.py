import uuid
from typing import Generator, Optional
from fastapi import Depends, HTTPException, status
from fastapi.security import OAuth2PasswordBearer
from sqlmodel import Session, select
from app.core.db import get_session
from app.core.security import verify_token
from app.core.logging_config import logger
from app.models.models import User

# OAuth2 scheme config. Scans request headers for "Authorization: Bearer <token>"
oauth2_scheme = OAuth2PasswordBearer(
    tokenUrl="/api/v1/auth/token",
    auto_error=False
)

def get_current_user(
    db: Session = Depends(get_session),
    token: Optional[str] = Depends(oauth2_scheme)
) -> User:
    """
    Dependency to validate the JWT bearer token and inject the current User.
    Raises HTTP 401 Unauthorized if the token is invalid or missing.
    """
    credentials_exception = HTTPException(
        status_code=status.HTTP_401_UNAUTHORIZED,
        detail="Could not validate credentials",
        headers={"WWW-Authenticate": "Bearer"},
    )
    
    if not token:
        logger.warning("Authentication failed: Missing authorization token header.")
        raise credentials_exception
        
    try:
        user_email = verify_token(token)
        if not user_email:
            logger.warning("Authentication failed: Invalid token signature or expired token.")
            raise credentials_exception
            
        # Retrieve user from PostgreSQL
        user = db.exec(
            select(User).where(User.email == user_email)
        ).first()
        
        if not user:
            logger.warning(f"Authentication failed: User with email '{user_email}' not found in database.")
            raise credentials_exception
            
        if not user.is_active:
            logger.warning(f"Authentication failed: User account '{user_email}' is currently disabled.")
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="User account is deactivated"
            )
            
        return user
        
    except HTTPException:
        raise
    except Exception as e:
        logger.error(f"Unexpected error in auth dependency: {e}")
        raise credentials_exception
