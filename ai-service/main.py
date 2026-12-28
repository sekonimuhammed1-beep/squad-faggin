
# Squad FAGGIN AI Service — Main Entry Point
# Provides AI insights using verified database data only.

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
import os
import logging

from ai_routes import router as ai_router

logging.basicConfig(level=logging.INFO)
logger = logging.getLogger("squad-faggin-ai")

app = FastAPI(
    title="Squad FAGGIN AI Service",
    description=(
        "AI service for Intelligent Inventory & Business Assistant "
        "— reads verified data only"
    ),
    version="1.0.0",
)

# CORS configuration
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
    allow_methods=["POST", "GET"],
    allow_headers=["Content-Type", "x-internal-key"],
)

# Runtime configuration
ai_provider = os.getenv("LLM_PROVIDER", "none")
ai_model = os.getenv("LLM_MODEL", "placeholder")
enable_llm = os.getenv("ENABLE_LLM", "false").lower() in (
    "1", "true", "yes"
)

logger.info(
    "AI Service starting — provider=%s, model=%s, ENABLE_LLM=%s",
    ai_provider,
    ai_model,
    enable_llm,
)

logger.info("Allowed origins: %s", allowed_origins)

# Register AI routes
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
        "llm_provider": ai_provider,
        "llm_model": ai_model,
        "enable_llm": enable_llm,
    }
