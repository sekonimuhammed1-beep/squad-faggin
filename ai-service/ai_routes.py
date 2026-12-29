
# Squad FAGGIN AI Service — AI Routes
# Read-only AI service using verified, business-scoped data.

import importlib
import logging
import os
import secrets
import sys
from typing import Any, Dict, List
from uuid import UUID

from fastapi import APIRouter, Depends, Header, HTTPException, Query
from pydantic import BaseModel, Field, field_validator

_svc_dir = os.path.dirname(os.path.abspath(__file__))

if _svc_dir not in sys.path:
    sys.path.insert(0, _svc_dir)

db_mod = importlib.import_module("db")

get_analytics_overview = db_mod.get_analytics_overview
get_stock_alerts = db_mod.get_stock_alerts
get_restock_recommendations = db_mod.get_restock_recommendations

llm_mod = importlib.import_module("llm")

generate_answer = llm_mod.generate_answer
is_enabled = llm_mod.is_enabled

get_model_name = getattr(
    llm_mod,
    "get_model_name",
    lambda: "unknown",
)

get_provider_name = getattr(
    llm_mod,
    "get_provider_name",
    lambda: os.getenv("LLM_PROVIDER", "unknown").lower(),
)

router = APIRouter(tags=["ai"])
logger = logging.getLogger("squad-faggin-ai")

INTERNAL_API_KEY = os.getenv("INTERNAL_API_KEY", "").strip()


def validate_uuid(value: str, field_name: str) -> str:
    try:
        return str(UUID(value))
    except (ValueError, TypeError, AttributeError):
        raise HTTPException(
            status_code=400,
            detail=f"Invalid {field_name}",
        )


def verify_internal_key(
    x_internal_key: str | None = Header(default=None),
):
    if not INTERNAL_API_KEY:
        logger.error("INTERNAL_API_KEY is not configured")
        raise HTTPException(
            status_code=503,
            detail="AI service authentication is not configured",
        )

    if not x_internal_key or not secrets.compare_digest(
        x_internal_key,
        INTERNAL_API_KEY,
    ):
        raise HTTPException(
            status_code=401,
            detail="Unauthorized AI service request",
        )

    return True


class AskRequest(BaseModel):
    question: str = Field(min_length=1, max_length=2000)
    business_id: str = Field(min_length=1, max_length=128)
    user_id: str | None = Field(default=None, max_length=128)

    @field_validator("question", "business_id")
    @classmethod
    def validate_non_empty(cls, value):
        value = value.strip()
        if not value:
            raise ValueError("Field cannot be empty")
        return value


def get_business_data(business_id: str):
    try:
        overview = get_analytics_overview(business_id)
        alerts = get_stock_alerts(business_id, limit=5)
        return overview, alerts
    except Exception:
        logger.exception("Failed to retrieve business analytics")
        raise HTTPException(
            status_code=503,
            detail="Unable to retrieve business insights",
        )


def try_llm(question: str, business_id: str, user_id: str = ""):
    if not is_enabled():
        return None

    try:
        answer = generate_answer(question, business_id, user_id or "")
        return answer if answer else None
    except Exception:
        logger.exception("LLM generation failed")
        return None


def build_database_answer(overview, alerts):
    parts: List[str] = []

    if overview:
        revenue = overview.get("revenue_last_30d", 0) or 0
        profit = overview.get("gross_profit_last_30d", 0) or 0
        currency = overview.get("currency", "NGN")

        parts.append(
            f"Revenue (last 30 days): {revenue} {currency}. "
            f"Gross profit: {profit} {currency}."
        )

    for alert in alerts or []:
        parts.append(
            f"{alert.get('product_name', 'product')} is "
            f"{alert.get('stock_status', 'unknown')} "
            f"({alert.get('quantity_on_hand', 0)} left, "
            f"reorder level {alert.get('reorder_level', 0)})."
        )

    return " ".join(parts) if parts else "No significant business data was found."


@router.post(
    "/ask",
    response_model=Dict[str, Any],
    dependencies=[Depends(verify_internal_key)],
)
def ask(payload: AskRequest):
    question = payload.question
    business_id = validate_uuid(payload.business_id, "business_id")
    user_id = payload.user_id or ""

    logger.info("AI question received")

    llm_answer = try_llm(question, business_id, user_id)

    if llm_answer:
        return {
            "answer": llm_answer,
            "source": "llm",
            "question": question,
            "llm_provider": get_provider_name(),
            "llm_model": get_model_name(),
        }

    overview, alerts = get_business_data(business_id)

    return {
        "answer": build_database_answer(overview, alerts),
        "source": "database_fallback",
        "question": question,
        "llm_provider": get_provider_name(),
        "llm_model": get_model_name(),
    }


@router.get(
    "/insights",
    response_model=Dict[str, Any],
    dependencies=[Depends(verify_internal_key)],
)
def insights(
    business_id: str = Query(..., min_length=1, max_length=128),
    user_id: str = Query(default="", max_length=128),
):
    business_id = validate_uuid(business_id.strip(), "business_id")

    llm_answer = try_llm(
        f"Give me key business insights for business {business_id}",
        business_id,
        user_id,
    )

    if llm_answer:
        return {
            "insights": [{"type": "llm", "message": llm_answer}],
            "source": "llm",
            "business_id": business_id,
            "llm_provider": get_provider_name(),
            "llm_model": get_model_name(),
        }

    overview, alerts = get_business_data(business_id)
    insights_list: List[Dict[str, Any]] = []

    if overview:
        revenue = overview.get("revenue_last_30d", 0) or 0
        profit = overview.get("gross_profit_last_30d", 0) or 0
        currency = overview.get("currency", "NGN")

        insights_list.append({
            "type": "revenue",
            "message": (
                f"Revenue (last 30 days): {revenue} {currency}. "
                f"Gross profit: {profit} {currency}."
            ),
        })

    for alert in alerts or []:
        insights_list.append({
            "type": "stock_alert",
            "message": (
                f"{alert.get('product_name', 'product')} is "
                f"{alert.get('stock_status', 'unknown')} "
                f"({alert.get('quantity_on_hand', 0)} left, "
                f"reorder level {alert.get('reorder_level', 0)})."
            ),
        })

    return {
        "insights": insights_list,
        "source": "database_fallback",
        "business_id": business_id,
        "llm_provider": get_provider_name(),
        "llm_model": get_model_name(),
    }


@router.get(
    "/restock-recommendations",
    response_model=Dict[str, Any],
    dependencies=[Depends(verify_internal_key)],
)
def restock_recommendations(
    business_id: str = Query(..., min_length=1, max_length=128),
):
    business_id = validate_uuid(business_id.strip(), "business_id")

    try:
        recommendations = get_restock_recommendations(business_id)

        return {
            "recommendations": recommendations or [],
            "source": "database_view",
            "business_id": business_id,
        }

    except Exception:
        logger.exception("Failed to retrieve restock recommendations")
        raise HTTPException(
            status_code=503,
            detail="Unable to retrieve restock recommendations",
        )
