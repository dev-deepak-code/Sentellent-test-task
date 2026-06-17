import os
from typing import Any, Dict, List, Optional
from pydantic import AnyHttpUrl, EmailStr, Field, field_validator
from pydantic_settings import BaseSettings, SettingsConfigDict
from dotenv import load_dotenv

# Load env variables from backend/.env explicitly
backend_dir = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
env_path = os.path.join(os.path.dirname(backend_dir), '.env')
if os.path.exists(env_path):
    load_dotenv(env_path)
else:
    load_dotenv()

class Settings(BaseSettings):
    PROJECT_NAME: str = Field(
        default="Sentellent Chief of Staff API", 
        alias="APP_NAME"
    )
    API_V1_STR: str = "/api/v1"
    
    # Security Settings
    SECRET_KEY: str = Field(
        default="super-secret-key-development-only-replace-this", 
        alias="AUTH_SECRET"
    )
    ACCESS_TOKEN_EXPIRE_MINUTES: int = 60 * 24 * 7  # 7 days

    # Database Configuration
    POSTGRES_USER: str = Field(default="postgres", alias="DB_USER")
    POSTGRES_PASSWORD: str = Field(default="postgres", alias="DB_PASSWORD")
    POSTGRES_SERVER: str = Field(default="localhost", alias="DB_HOST")
    POSTGRES_PORT: int = Field(default=5432, alias="DB_PORT")
    POSTGRES_DB: str = Field(default="sentellent_db", alias="DB_NAME")
    DATABASE_URL: Optional[str] = None

    @field_validator("DATABASE_URL", mode="before")
    @classmethod
    def assemble_db_connection(cls, v: Optional[str], info: Any) -> Any:
        if isinstance(v, str) and v:
            return v
        
        # Access properties from the validation data
        data = info.data
        user = data.get("POSTGRES_USER")
        password = data.get("POSTGRES_PASSWORD")
        server = data.get("POSTGRES_SERVER")
        port = data.get("POSTGRES_PORT")
        db = data.get("POSTGRES_DB")
        return f"postgresql://{user}:{password}@{server}:{port}/{db}"

    # Google OAuth credentials
    GOOGLE_CLIENT_ID: Optional[str] = Field(default=None, alias="AUTH_GOOGLE_ID")
    GOOGLE_CLIENT_SECRET: Optional[str] = Field(default=None, alias="AUTH_GOOGLE_SECRET")
    GOOGLE_REDIRECT_URI: str = Field(default="http://localhost:3000/api/auth/callback/google", alias="GOOGLE_REDIRECT_URI")
    AUTH_URL: str = Field(default="http://localhost:3000", alias="AUTH_URL")

    # AI Integration keys
    GEMINI_API_KEY: Optional[str] = None
    OPENAI_API_KEY: Optional[str] = None
    COMPOSIO_API_KEY: Optional[str] = None
    LLM_MODEL: str = Field(default="gemini-2.5-flash", alias="LLM_MODEL")

    # CORS settings
    BACKEND_CORS_ORIGINS: List[str] = Field(default=["http://localhost:5173", "http://localhost:3000"], alias="BACKEND_CORS_ORIGINS")

    # Pydantic Settings Configuration
    model_config = SettingsConfigDict(
        env_file=".env",
        env_file_encoding="utf-8",
        case_sensitive=False,  # Make it case insensitive to prevent case mismatch errors
        extra="ignore"
    )

settings = Settings()
