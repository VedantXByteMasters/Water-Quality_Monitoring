"""Application Configuration - reads from .env"""
from functools import lru_cache
from typing import List
from pydantic_settings import BaseSettings


class Settings(BaseSettings):

    # Email
    SMTP_SERVER: str = "smtp.gmail.com"
    SMTP_PORT: int = 465
    SMTP_EMAIL: str = ""
    SMTP_PASSWORD: str = ""
    ALERT_EMAIL: str = ""

    # Telegram
    TELEGRAM_BOT_TOKEN: str = ""
    TELEGRAM_CHAT_ID: str = ""
    # App
    ENVIRONMENT: str = "development"
    SECRET_KEY: str = "change-me-in-production"
    DEBUG: bool = False

    # Database
    MONGODB_URI: str = "mongodb://localhost:27017"
    MONGODB_DB: str = "envguard"

    # Redis
    REDIS_URL: str = "redis://localhost:6379"

    # JWT
    JWT_ACCESS_EXPIRE_MINUTES: int = 30
    JWT_REFRESH_EXPIRE_DAYS: int = 7
    JWT_ALGORITHM: str = "HS256"

    # Storage (S3 / R2)
    S3_BUCKET: str = ""
    S3_REGION: str = "us-east-1"
    AWS_ACCESS_KEY_ID: str = ""
    AWS_SECRET_ACCESS_KEY: str = ""
    STORAGE_ENDPOINT_URL: str = ""  # For R2: https://<account>.r2.cloudflarestorage.com

    # InfluxDB
    INFLUX_URL: str = "http://localhost:8086"
    INFLUX_TOKEN: str = ""
    INFLUX_ORG: str = "envguard"
    INFLUX_BUCKET: str = "sensor_data"

    # AI Inference
    AI_SERVICE_URL: str = "http://localhost:9000"

    # CORS / Security
    ALLOWED_ORIGINS: List[str] = ["http://localhost:5173", "https://yourdomain.com"]
    ALLOWED_HOSTS: List[str] = ["yourdomain.com", "localhost"]

    # Rate Limiting (per tenant, per minute)
    RATE_LIMIT_PER_MINUTE: int = 100

    class Config:
        env_file = ".env"
        case_sensitive = True


@lru_cache()
def get_settings() -> Settings:
    return Settings()


settings = get_settings()
