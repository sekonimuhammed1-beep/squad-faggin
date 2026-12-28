# Squad FAGGIN AI Service — LLM Client
# Wraps Gemini or Groq API calls.
# Responsible: generate an answer from a question + verified data context.
# When ENABLE_LLM=false or keys are missing, returns None.

import os
import logging
import json
import sys
from typing import Optional, Dict, Any

logger = logging.getLogger("squad-faggin-ai-llm")

# ——— Configuration ————————————————————————————————————————
ENABLE_LLM: bool = os.getenv("ENABLE_LLM", "false").lower() in ("1", "true", "yes")
LLM_PROVIDER: str = os.getenv("LLM_PROVIDER", "gemini")
GEMINI_API_KEY: Optional[str] = os.getenv("GEMINI_API_KEY")
GROQ_API_KEY: Optional[str] = os.getenv("GROQ_API_KEY")
LLM_MODEL: str = os.getenv("LLM_MODEL", "gemini-1.5-flash")

# ——— Public ————————————————————————————————————————

def is_enabled() -> bool:
    """Return True if LLM calls should be made (ENABLE_LLM=true and keys configured)."""
    return ENABLE_LLM and ((LLM_PROVIDER == "gemini" and GEMINI_API_KEY) or (LLM_PROVIDER == "groq" and GROQ_API_KEY))


def call_gemini(question: str, context: str, system_prompt: Optional[str] = None) -> Optional[str]:
    """Call the Gemini API with the question and data context.

    Returns the model's response text, or None if the call fails.
    """
    if not GEMINI_API_KEY:
        logger.warning("Gemini API key not set — cannot call Gemini")
        return None
    try:
        import requests
        # Gemini Flash API (v1)
        url = f"https://generativelanguage.googleapis.com/v1beta/models/{LLM_MODEL}:generateContent?key={GEMINI_API_KEY}"
        # Build the prompt: system instruction + user content with data context
        content_parts = []
        if system_prompt:
            content_parts.append(system_prompt)
        content_parts.append(f"Question: {question}\n\nVerified data context:\n{context}")
        payload = {
            "contents": [{"role": "user", "parts": [{"text": " ".join(content_parts)}]}],
            "temperature": 0.2,
            "maxOutputTokens": 1024,
        }
        resp = requests.post(url, json=payload, timeout=15)
        if resp.status_code != 200:
            logger.error(f"Gemini API error {resp.status_code}: {resp.text}")
            return None
        data = resp.json()
        # Navigate Gemini response structure
        candidates = data.get("candidates") or []
        if not candidates:
            return None
        content = candidates[0].get("content") or {}
        parts = content.get("parts") or []
        if not parts:
            return None
        text = parts[0].get("text")
        if text:
            return text.strip()
        return None
    except ImportError:
        logger.warning("requests not installed — cannot call Gemini")
        return None
    except Exception as e:
        logger.error(f"Unexpected error calling Gemini: {e}")
        return None


def call_groq(question: str, context: str, system_prompt: Optional[str] = None) -> Optional[str]:
    """Call the Groq API with the question and data context.

    Returns the model's response text, or None if the call fails.
    """
    if not GROQ_API_KEY:
        logger.warning("Groq API key not set — cannot call Groq")
        return None
    try:
        import requests
        url = "https://api.groq.com/openai/v1/chat/completions"
        # Build messages: system (optional) + user with context + question
        messages = []
        if system_prompt:
            messages.append({"role": "system", "content": system_prompt})
        user_content = f"Verified data context:\n{context}\n\nQuestion: {question}"
        messages.append({"role": "user", "content": user_content})
        payload = {
            "model": LLM_MODEL,
            "messages": messages,
            "temperature": 0.2,
            "max_tokens": 1024,
        }
        resp = requests.post(url, json=payload, timeout=15)
        if resp.status_code != 200:
            logger.error(f"Groq API error {resp.status_code}: {resp.text}")
            return None
        data = resp.json()
        choices = data.get("choices") or []
        if not choices:
            return None
        msg = choices[0].get("message") or {}
        content = msg.get("content")
        if content:
            return content.strip()
        return None
    except ImportError:
        logger.warning("requests not installed — cannot call Groq")
        return None
    except Exception as e:
        logger.error(f"Unexpected error calling Groq: {e}")
        return None


def generate_answer(question: str, business_id: str, user_id: str) -> Optional[str]:
    """Generate an LLM answer using verified database data context.

    Steps:
    1. Fetch relevant data from the database views
    2. Build a context string from the data
    3. Call the configured LLM (Gemini or Groq)
    4. Return the model's answer, or None if LLM is disabled/unavailable
    """
    if not is_enabled():
        logger.info("LLM not enabled — returning None (DB fallback will be used)")
        return None

    # ——— Step 1: Fetch relevant data ————————————————————————
    import importlib
    import os
    from pathlib import Path
    svc_dir = str(Path(__file__).parent.parent)
    db_dir = os.path.join(svc_dir, "db")
    if db_dir not in sys.path:
        import sys
        sys.path.insert(0, db_dir)
    from db import get_analytics_overview, get_stock_alerts, get_product_stock

    overview = get_analytics_overview(business_id)
    alerts = get_stock_alerts(business_id, limit=5)
    stock = get_product_stock(business_id)

    # ——— Step 2: Build context string ————————————————————————
    context_parts: list[str] = []

    if overview:
        revenue = overview.get("revenue_last_30d", 0) or 0
        profit = overview.get("gross_profit_last_30d", 0) or 0
        currency = overview.get("currency", "NGN")
        total_rev = overview.get("total_revenue", 0) or 0
        total_cost = overview.get("total_cost", 0) or 0
        context_parts.append(
            f"BUSINESS KPI (last 30 days):\n"
            f"  Revenue: {revenue} {currency}\n"
            f"  Gross profit: {profit}\n"
            f"  Total revenue: {total_rev} {currency}\n"
            f"  Total cost: {total_cost} {currency}\n"
        )

    if alerts:
        context_parts.append("STOCK ALERTS (low/out-of-stock):")
        for a in alerts:
            name = a.get("product_name", "product")
            qty = a.get("quantity_on_hand", 0)
            status = a.get("stock_status", "unknown")
            reorder = a.get("reorder_level", 0)
            context_parts.append(f"  - {name}: {status} ({qty} left, reorder level {reorder})")

    context_parts.append("PRODUCT STOCK STATUS:")
    for s in stock[:10]:  # limit to first 10
        name = s.get("product_name", "product")
        qty = s.get("quantity_on_hand", 0)
        status = s.get("stock_status", "unknown")
        unit = s.get("unit", "pcs")
        context_parts.append(f"  - {name}: {qty} {unit} — {status}")

    context_parts.append(
        "NOTE: All numbers above are verified from the database. "
        "Do not invent or extrapolate figures not present above."
    )

    context = "\n".join(context_parts)

    # ——— Step 3: Call the LLM ————————————————————————
    provider = LLM_PROVIDER.lower()
    system_prompt = (
        "You are a helpful business assistant for an Nigerian retail inventory management system. "
        "Use ONLY the verified data provided below. Never invent revenue, profit, sales, or stock figures. "
        "If the data doesn't contain the answer, say so clearly. "
        " Respond in a concise, helpful tone. "
        "All numbers are in the business's local currency (typically NGN)."
    )

    if provider == "gemini":
        return call_gemini(question, context, system_prompt=system_prompt)
    elif provider == "groq":
        return call_groq(question, context, system_prompt=system_prompt)
    else:
        logger.warning(f"Unknown LLM provider: {provider}")
        return None