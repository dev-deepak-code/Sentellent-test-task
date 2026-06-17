import requests
from typing import Dict, Any, Optional
from app.core.config import settings
from app.core.logging_config import logger

class GoogleAuthService:
    """
    Handles authentication and profile loading via Google OAuth 2.0.
    Used for verifying user logins and retrieving profile data (email, name, profile image).
    """

    @staticmethod
    def get_login_url() -> str:
        """
        Generates the Google OAuth login url for the frontend.
        """
        scopes = [
            "openid",
            "https://www.googleapis.com/auth/userinfo.email",
            "https://www.googleapis.com/auth/userinfo.profile"
        ]
        scope_str = " ".join(scopes)
        
        login_url = (
            "https://accounts.google.com/o/oauth2/v2/auth?"
            f"client_id={settings.GOOGLE_CLIENT_ID}&"
            f"redirect_uri={settings.GOOGLE_REDIRECT_URI}&"
            "response_type=code&"
            f"scope={scope_str}&"
            "access_type=offline&"
            "prompt=consent"
        )
        return login_url

    @staticmethod
    def exchange_code_for_tokens(code: str) -> Optional[Dict[str, Any]]:
        """
        Exchanges the authorization code received from the client redirect for access and refresh tokens.
        """
        token_url = "https://oauth2.googleapis.com/token"
        data = {
            "code": code,
            "client_id": settings.GOOGLE_CLIENT_ID,
            "client_secret": settings.GOOGLE_CLIENT_SECRET,
            "redirect_uri": settings.GOOGLE_REDIRECT_URI,
            "grant_type": "authorization_code"
        }
        
        try:
            logger.info("GoogleAuthService: Exchanging authorization code for tokens.")
            response = requests.post(token_url, data=data, timeout=10)
            
            if response.status_code != 200:
                logger.error(
                    f"GoogleAuthService: Token exchange failed. Status: {response.status_code}, Body: {response.text}"
                )
                return None
                
            tokens = response.json()
            return tokens
        except Exception as e:
            logger.error(f"GoogleAuthService: Exception occurred during token exchange: {e}")
            return None

    @staticmethod
    def get_user_info(access_token: str) -> Optional[Dict[str, Any]]:
        """
        Queries Google UserInfo API using the access token to fetch user profile info.
        """
        userinfo_url = "https://www.googleapis.com/oauth2/v3/userinfo"
        headers = {"Authorization": f"Bearer {access_token}"}
        
        try:
            logger.info("GoogleAuthService: Fetching user profile information.")
            response = requests.get(userinfo_url, headers=headers, timeout=10)
            
            if response.status_code != 200:
                logger.error(
                    f"GoogleAuthService: Profile request failed. Status: {response.status_code}, Body: {response.text}"
                )
                return None
                
            profile = response.json()
            return {
                "email": profile.get("email"),
                "full_name": profile.get("name"),
                "picture": profile.get("picture")
            }
        except Exception as e:
            logger.error(f"GoogleAuthService: Exception occurred during user info retrieval: {e}")
            return None
