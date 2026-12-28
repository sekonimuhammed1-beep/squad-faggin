# Squad FAGGIN AI Service — AI Routes
# Proxies questions and queries to the database layer; falls back to deterministic
# templates when LLM is disabled or unavailable. When ENABLE_LLM=true and keys are
# configured, the LLM generates answers from verified data context.

import logging
import importlib
import os
import sys
from typing import Dict, Any, List
from starlette import status
from fastapi import APIRouter, HTTPException

# Ensure the ai-service directory and db folder are on the path for imports
_svc_dir = os.path.dirname(os.path.abspath(__file__))
if _svc_dir not in sys.path:
    sys.path.insert(0, _svc_dir)
db_dir = os.path.join(_svc_dir, "db")
if db_dir not in sys.path:
    sys.path.insert(0, db_dir)

db_mod = importlib.import_module("db")
get_analytics_overview = db_mod.get_analytics_overview
get_stock_alerts = db_mod.get_stock_alerts
get_product_stock = db_mod.get_product_stock
get_restock_recommendations = db_mod.get_restock_recommendations

llm_mod = importlib.import_module("llm")
call_gemini = llm_mod.call_gemini
call_groq = llm_mod.call_groq
generate_answer = llm_mod.generate_answer
is_enabled = llm_mod.is_enabled

router = APIRouter(tags=["ai"])
logger = logging.getLogger("squad-faggin-ai")


# ——— Helper: build the payload the Express backend expects ————————————————————————————————————————

def _build_ai_payload(question: str, business_id: str, user_id: str) -> Dict[str, Any]:
    """Construct the internal payload forwarded to the AI provider or DB fallback."""
    return {
        "question": question,
        "business_id": business_id,
        "user_id": user_id,
        "source": "db_fallback",  # updated if LLM produces a real answer
    }


# ——— POST /api/ai/ask ————————————————————————————————————————

@router.post("/ask", response_model=Dict[str, Any])
async def ask(payload: Dict[str, str]):
    """Answer a user question using verified database data only.

    The Express backend sends {question, business_id, user_id}.
    - If ENABLE_LLM=true and LLM keys are configured, forward to Gemini/Groq
      with verified data context.
    - Otherwise, use the deterministic DB fallback (analytics views + templates).
    """
    question = payload.get("question", "")
    business_id = payload.get("business_id", "")
    user_id = payload.get("user_id", "")

    if not question or not business_id:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="question and business_id are required",
        )

    # ——— Check if LLM is enabled ————————————————————————
    if is_enabled():
        logger.info(f"LLM enabled — generating answer via {os.getenv('LLM_PROVIDER', 'gemini')} for business {business_id}")
        llm_answer = generate_answer(question, business_id, user_id)
        if llm_answer:
            return {
                "answer": llm_answer,
                "source": "llm",
                "question": question,
                "llm_provider": os.getenv("LLM_PROVIDER", "gemini"),
                "llm_model": os.getenv("LLM_MODEL", "placeholder"),
            }
        else:
            logger.warning("LLM call failed — falling back to database")

    # ——— Deterministic DB fallback (always works) ————————————————
    overview = get_analytics_overview(business_id)
    alerts = get_stock_alerts(business_id, limit=5)
    stock = get_product_stock(business_id)

    # ——— Build a helpful answer from verified data ————————————————
    parts: List[str] = []

    if overview:
        revenue = overview.get("revenue_last_30d", 0) or 0
        profit = overview.get("gross_profit_last_30d", 0) or 0
        currency = overview.get("currency", "NGN")
        parts.append(
            f"Revenue (last 30 days): {revenue} {currency}. "
            f"Gross profit: {profit}."
        )

    if alerts:
        for a in alerts:
            name = a.get("product_name", "product")
            qty = a.get("quantity_on_hand", 0)
            stock_status = a.get("stock_status", "unknown")
            reorder = a.get("reorder_level", 0)
            parts.append(
                f"{name} is {stock_status} ({qty} left, reorder level {reorder})."
            )

    if not parts:
        parts.append("No significant data found for this business.")

    answer = " ".join(parts)

    return {
        "answer": answer,
        "source": "database_fallback",
        "question": question,
    }


# ——— GET /api/ai/insights ————————————————————————————————————————

@router.get("/insights", response_model=Dict[str, Any])
async def insights(business_id: str = "", user_id: str = ""):
    """Return AI insights (deterministic DB fallback when LLM is off).

    Corresponds to GET /api/ai/insights on the Express backend.
    """
    if is_enabled():
        logger.info(f"LLM enabled — generating insights via {os.getenv('LLM_PROVIDER', 'gemini')} for business {business_id}")
        llm_answer = generate_answer(f"Give me key business insights for business {business_id}", business_id, user_id)
        if llm_answer:
            return {
                "insights": [{"type": "llm", "message": llm_answer}],
                "source": "llm",
                "business_id": business_id,
            }
        else:
            logger.warning("LLM call failed for insights — falling back to database")

    overview = get_analytics_overview(business_id) if business_id else None
    alerts = get_stock_alerts(business_id, limit=5) if business_id else []

    insights_list: List[Dict[str, Any]] = []

    if overview:
        revenue = overview.get("revenue_last_30d", 0) or 0
        profit = overview.get("gross_profit_last_30d", 0) or 0
        currency = overview.get("currency", "NGN")
        insights_list.append(
            {
                "type": "revenue",
                "message": f"Revenue (last 30 days): {revenue} {currency}. Gross profit: {profit}.",
            }
        )

    for a in alerts or []:
        name = a.get("product_name", "product")
        qty = a.get("quantity_on_hand", 0)
        stock_status = a.get("stock_status", "unknown")
        reorder = a.get("reorder_level", 0)
        insights_list.append(
            {
                "type": "stock_alert",
                "message": f"{name} is {stock_status} ({qty} left, reorder level {reorder}).",
            }
        )

    return {
        "insights": insights_list,
        "source": "database_fallback",
        "business_id": business_id,
    }


# ——— GET /api/ai/restock-recommendations ————————————————————————————————————————

@router.get("/restock-recommendations", response_model=Dict[str, Any])
async def restock_recommendations(business_id: str = ""):
    """Return restock recommendations from the verified database view.

    Corresponds to GET /api/ai/restock-recommendations on the Express backend.
    """
    recs = get_restock_recommendations(business_id) if business_id else []
    return {
        "recommendations": recs,
        "source": "database_view",
        "business_id": business_id,
    }