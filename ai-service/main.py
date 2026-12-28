# Squad FAGGIN AI Service — Main Entry Point
# FastAPI service that provides AI insights using verified database data only.

from fastapi import FastAPI, HTTPException, Depends
from fastapi.middleware.cors import CORSMiddleware
import os
import logging

from ai_routes import router as ai_router

logging.basicConfig(level=logging.INFO)
logger = logging.getLogger("squad-faggin-ai")

app = FastAPI(
    title="Squad FAGGIN AI Service",
    description="AI service for Intelligent Inventory & Business Assistant — reads verified data only",
    version="1.0.0",
)

# CORS — allow the Express backend to call this service
allowed_origins = os.getenv("ALLOWED_ORIGINS", "").split(",")
allowed_origins = [o.strip() for o in allowed_origins if o.strip()]
if not allowed_origins:
    # Development default — restrict in production
    allowed_origins = ["http://localhost:4000"]

app.add_middleware(
    CORSMiddleware,
    allow_origins=allowed_origins,
    allow_credentials=True,
    allow_methods=["POST", "GET"],
    allow_headers=["Content-Type", "x-internal-key"],
)

# ——— Runtime checks ————————————————————————————————————————
ai_provider = os.getenv("LLM_PROVIDER", "none")
ai_model = os.getenv("LLM_MODEL", "placeholder")
enable_llm = os.getenv("ENABLE_LLM", "false").lower() in ("1", "true", "yes")

logger.info(f"AI Service starting — provider={ai_provider}, model={ai_model}, ENABLE_LLM={enable_llm}")
logger.info(f"Allowed origins: {allowed_origins}")

# ——— Include AI API router ————————————————————————————————————————
app.include_router(ai_router, prefix="/ai", tags=["ai"])


@app.get("/", include_in_schema=False)
async def root():
    return {"message": "Squad FAGGIN AI Service is running"}


@app.get("/health", include_in_schema=False)
async def health():
    return {
        "status": "ok",
        "service": "squad-faggin-ai",
        "llm_provider": ai_provider,
        "llm_model": ai_model,
        "enable_llm": enable_llm,
    }