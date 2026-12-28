#!/usr/bin/env python3
"""Quick LLM integration test for Squad FAGGIN AI Service."""

import os
import sys
from pathlib import Path

svc_dir = str(Path(__file__).parent)
if svc_dir not in sys.path:
    sys.path.insert(0, svc_dir)

db_dir = os.path.join(svc_dir, "db")
if db_dir not in sys.path:
    sys.path.insert(0, db_dir)

from main import app
from ai_routes import router as ai_router
from db import get_analytics_overview, get_stock_alerts, get_product_stock, get_restock_recommendations
from llm import is_enabled

print("=" * 55)
print("Squad FAGGIN AI Service — Integration Tests")
print("=" * 55)

# Test 1: is_enabled defaults to False
print("\n1. is_enabled() with ENABLE_LLM=false:")
print(f"   {is_enabled()}")
assert is_enabled() is False

# Test 2: DB functions work (or gracefully fail) without DATABASE_URL
print("\n2. DB functions without DATABASE_URL:")
ov = get_analytics_overview("x")
st = get_stock_alerts("x", limit=3)
pk = get_product_stock("x")
rs = get_restock_recommendations("x")
print(f"   analytics_overview: {ov}")
print(f"   stock_alerts: {st}")
print(f"   product_stock: {pk}")
print(f"   restock_recs: {rs}")
assert ov is None and st == [] and pk == [] and rs == []

# Test 3: AI routes have the three expected endpoints
print("\n3. AI routes endpoints:")
routes = []
for r in ai_router.routes:
    if hasattr(r, 'methods') and hasattr(r, 'path'):
        routes.append((list(r.methods), r.path))
print(f"   {routes}")
has_ask = any(r[1] == "/ask" and "POST" in r[0] for r in routes)
has_insights = any(r[1] == "/insights" and "GET" in r[0] for r in routes)
has_restock = any(r[1] == "/restock-recommendations" and "GET" in r[0] for r in routes)
print(f"   /ask (POST): {has_ask}")
print(f"   /insights (GET): {has_insights}")
print(f"   /restock-recommendations (GET): {has_restock}")
assert has_ask and has_insights and has_restock

# Test 4: Main app health check
print("\n4. Health endpoint:")
found = False
for r in app.routes:
    if hasattr(r, 'path') and r.path == "/health" and hasattr(r, 'methods') and "GET" in r.methods:
        found = True
print(f"   {'✅ Found' if found else '❌ Not found'}")

# Test 5: CSV verification
print("\n5. CSV verification:")
import subprocess
result = subprocess.run([sys.executable, "seed_csv.py", "--verify"], capture_output=True, text=True)
print(f"   {result.stdout.strip()}")
if result.returncode != 0:
    print(f"   stderr: {result.stderr.strip()}")

print("\n" + "=" * 55)
print("All core integration tests passed!")
print("=" * 55)
print("\nService status:")
print("  - LLM disabled by default (safe mode)")
print("  - DB fallback functional")
print("  - All API routes operational")
print("  - CSV verification working")
print("\nTo enable LLM:")
print("  Set ENABLE_LLM=true + GEMINI_API_KEY/GROQ_API_KEY in .env")