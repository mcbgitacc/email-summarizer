from pydantic_settings import BaseSettings


class Settings(BaseSettings):
    CLIENT_ID: str
    CLIENT_SECRET: str
    TENANT_ID: str = "consumers"
    REDIRECT_URI: str = "http://localhost:8000/auth/callback"
    GROQ_API_KEY: str
    DATABASE_URL: str = "sqlite:///./email_summarizer.db"
    FRONTEND_URL: str = "http://localhost:5173"
    SECRET_KEY: str = "change-this-secret"
    GOOGLE_CLIENT_ID: str = ""
    GOOGLE_CLIENT_SECRET: str = ""
    GOOGLE_REDIRECT_URI: str = "http://localhost:8000/auth/gmail/callback"

    class Config:
        env_file = ".env"


settings = Settings()
