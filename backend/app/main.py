from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from .config import settings
from .database import Base, engine
from .routes import auth, auth_gmail, summaries

# Create all DB tables on startup (safe to call repeatedly)
Base.metadata.create_all(bind=engine)

app = FastAPI(title="Email Summarizer API", version="1.0.0")

app.add_middleware(
    CORSMiddleware,
    allow_origins=[settings.FRONTEND_URL, "http://localhost:5173", "http://localhost:3000"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(auth.router)
app.include_router(auth_gmail.router)
app.include_router(summaries.router)


@app.get("/health")
def health():
    return {"status": "ok"}
