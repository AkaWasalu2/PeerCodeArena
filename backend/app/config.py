"""
PeerCode Arena - Configuration
Central configuration management using pydantic-settings.
"""
from pydantic_settings import BaseSettings
from typing import Optional


class Settings(BaseSettings):
    # Application
    APP_NAME: str = "PeerCode Arena"
    APP_VERSION: str = "1.0.0"
    DEBUG: bool = True
    
    # Database
    DATABASE_URL: str = "postgresql+asyncpg://postgres:password@localhost:5432/peercode_arena"
    
    # CORS
    CORS_ORIGINS: list = ["http://localhost:5173", "http://localhost:3000"]
    
    # Codeforces API
    CODEFORCES_API_BASE: str = "https://codeforces.com/api"
    CF_POLL_INTERVAL: int = 15  # seconds
    
    # Session limits
    MAX_SESSION_PARTICIPANTS: int = 5
    MIN_SESSION_DURATION: int = 10   # minutes
    MAX_SESSION_DURATION: int = 300  # minutes
    
    # Optional Redis
    REDIS_URL: Optional[str] = None

    class Config:
        env_file = ".env"
        extra = "ignore"


settings = Settings()
