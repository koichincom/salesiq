"""Application configuration"""

from typing import Optional

from pydantic_settings import BaseSettings


class Settings(BaseSettings):
    """Application settings"""

    # AI Services
    groq_api_key: str
    anthropic_api_key: Optional[str] = None

    # Firebase
    firebase_project_id: Optional[str] = None
    firebase_credentials_path: Optional[str] = None
    firebase_credentials_json: Optional[str] = None  # JSON string of credentials

    class Config:
        env_file = ".env"
        case_sensitive = False
