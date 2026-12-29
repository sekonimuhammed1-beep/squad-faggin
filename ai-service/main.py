# Squad FAGGIN AI Service — Main Entry Point

import logging
import os
from pathlib import Path

from dotenv import load_dotenv

# Load the AI service environment before importing routes.
SERVICE_DIR = Path(__file__).resolve().parent
ENV_FILE = SERVICE_DIR / ".env"
load_dotenv(ENV_FILE, override=False)

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from ai_routes import router as ai_router
from llm.client import get_model_name, get_provider_name, is_enabled

logging.basicConfig(level=logging.INFO)
logger = logging.getLogger("squad-faggin-ai")

app = FastAPI(
    title="Squad FAGGIN AI Service",
    description=(
        "AI service for Intelligent Inventory & Business Assistant "
        "— reads verified business data only"
    ),
    version="1.0.0",
)

allowed_origins = [
    origin.strip()
    for origin in os.getenv("ALLOWED_ORIGINS", "").split(",")
    if origin.strip()
]

if not allowed_origins:
    allowed_origins = ["http://localhost:4000"]

app.add_middleware(
    CORSMiddleware,
    allow_origins=allowed_origins,
    allow_credentials=True,
    allow_methods=["GET", "POST"],
    allow_headers=["Content-Type", "x-internal-key"],
)

logger.info(
    "AI Service starting — provider=%s, model=%s, ENABLE_LLM=%s",
    get_provider_name(),
    get_model_name(),
    is_enabled(),
)

logger.info("Allowed origins: %s", allowed_origins)

app.include_router(ai_router, prefix="/ai", tags=["ai"])


@app.get("/", include_in_schema=False)
async def root():
    return {
        "message": "Squad FAGGIN AI Service is running"
    }


@app.get("/health", include_in_schema=False)
async def health():
    return {
        "status": "ok",
        "service": "squad-faggin-ai",
        "llm_provider": get_provider_name(),
        "llm_model": get_model_name(),
        "enable_llm": is_enabled(),
    }