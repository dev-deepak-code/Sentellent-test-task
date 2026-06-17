from datetime import datetime, timedelta, timezone
from typing import Any, Union, Optional
from jose import jwt, JWTError
from app.core.config import settings
from app.core.logging_config import logger

ALGORITHM = "HS256"

def create_access_token(
    subject: Union[str, Any], expires_delta: Optional[timedelta] = None
) -> str:
    """
    Generates a secure JSON Web Token (JWT) for user authentication.
    
    Args:
        subject: The unique identifier (usually user email or ID) to encode in the token.
        expires_delta: Optional custom duration before the token expires.
        
    Returns:
        str: The encoded JWT token string.
    """
    try:
        if expires_delta:
            expire = datetime.now(timezone.utc) + expires_delta
        else:
            expire = datetime.now(timezone.utc) + timedelta(
                minutes=settings.ACCESS_TOKEN_EXPIRE_MINUTES
            )
        
        to_encode = {
            "exp": expire,
            "sub": str(subject),
            "iat": datetime.now(timezone.utc)
        }
        
        encoded_jwt = jwt.encode(to_encode, settings.SECRET_KEY, algorithm=ALGORITHM)
        logger.info(f"Access token successfully created for subject: {subject}")
        return encoded_jwt
    except Exception as e:
        logger.error(f"Failed to generate access token for subject {subject}: {e}")
        raise e

def verify_token(token: str) -> Optional[str]:
    """
    Decodes and verifies a JWT token to extract the subject.
    
    Args:
        token: The raw JWT token string to verify.
        
    Returns:
        Optional[str]: The extracted subject (user ID/email) if valid, None otherwise.
    """
    try:
        payload = jwt.decode(token, settings.SECRET_KEY, algorithms=[ALGORITHM])
        subject: str = payload.get("sub")
        if subject is None:
            logger.warning("Token verification failed: 'sub' claim is missing.")
            return None
        return subject
    except JWTError as e:
        logger.warning(f"Token verification failed (JWTError): {e}")
        return None
    except Exception as e:
        logger.error(f"Unexpected error during token verification: {e}")
        return None
