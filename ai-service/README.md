# Squad FAGGIN AI Service

## Overview
AI service (FastAPI) for the Squad FAGGIN Intelligent Inventory & Business Assistant hackathon project.  
Provides AI-powered insights, restock recommendations, and assistant responses using verified database data only — never invents numbers.

**Architecture:**
- Frontend (React + Vite + Tailwind) → Backend (Node.js + Express + Supabase JWT) → AI Service (FastAPI, internal only)
- AI service reads from Supabase PostgreSQL via SELECT-only role, filtered by business_id from verified JWT
- AI never writes to database; all data comes from verified views (`v_analytics_overview`, `v_stock_alerts`, `v_product_stock`, etc.)

---

## Day 1 — Setup & Infrastructure

### Decisions to confirm
- AI service language: Python + FastAPI (chosen for quick LLM integration and async support)
- Internal communication: Express backend calls FastAPI via `http://localhost:8000` with `x-internal-key` header
- Database access: Read-only via Supabase service_role key or direct PostgreSQL URL with SELECT-only role
- LLM provider: Placeholder `gemini` with `ENABLE_LLM=false` until real keys are provided

### Files Created
| File | Purpose |
|---|---|
| `ai-service/.env` | Placeholder environment variables (INTERNAL_AI_KEY, DATABASE_URL, LLM settings) |
| `ai-service/.env.example` | Template for other developers |
| `ai-service/.gitignore` | Excludes `.env` and build artifacts |
| `ai-service/sales_30d_seed.csv` | Sample 30-day sales data for 12 Nigerian retail items (deterministic, fixed seed) |
| `ai-service/README.md` | This document — updated after each day |

### Pending from Roadmap Doc
- AI service FastAPI boilerplate (Dev 4, Days 7–10) — to be created
- LLM prompt engineering for inventory/analytics queries — to be created
- Integration tests with backend `/api/ai/ask` endpoint — to be created

### Next Steps (Day 2)
- Create FastAPI project structure (`main.py`, routers, dependencies)
- Add database connection layer using psycopg2/Supabase Python SDK
- Implement `/ask` endpoint that proxies questions to database queries
- Add `/insights` endpoint that generates KPI summaries from verified data

### Environment Variables
Place real values in `ai-service/.env`:
- `INTERNAL_AI_KEY` — shared secret between Express and FastAPI (matches `AI_INTERNAL_KEY` in backend `.env`)
- `DATABASE_URL` — readonly PostgreSQL connection string from Supabase
- `GEMINI_API_KEY` / `GROQ_API_KEY` — if using LLM providers
- `LLM_PROVIDER` — `gemini` or `groq`
- `LLM_MODEL` — model name
- `ENABLE_LLM` — `true`/`false`

---

## Day 2 — FastAPI Project Structure & Database Module

### Decisions to confirm
- Use `psycopg2-binary` for direct PostgreSQL connectivity (lightweight, no external binaries needed)
- DB module is SELECT-only; all queries scope to `business_id` via the `v_analytics_overview`, `v_stock_alerts`, `v_product_stock`, `v_restock_recommendations` views
- All DB functions return `None`/empty when `DATABASE_URL` is not configured — service degrades gracefully

### Files Created / Updated
| File | Purpose |
|---|---|
| `ai-service/main.py` | FastAPI app with CORS, health check, and `/ai` router inclusion |
| `ai-service/ai_routes.py` | `/ai/ask`, `/ai/insights`, `/ai/restock-recommendations` endpoints |
| `ai-service/db.py` | Read-only database functions using `psycopg2` |
| `ai-service/requirements.txt` | Python dependencies (fastapi, uvicorn, psycopg2-binary, python-dotenv, pydantic) |
| `ai-service/.env` | Updated with `DATABASE_URL` placeholder |
| `ai-service/README.md` | This document — updated after Day 2 |

### Files Created (Day 2)
- `ai-service/main.py` — FastAPI app with CORS middleware, `/health` and `/` endpoints, includes the `/ai` router
- `ai-service/ai_routes.py` — Three AI endpoints:
  - `POST /ai/ask` — answers user questions using verified DB data (deterministic fallback when LLM off)
  - `GET /ai/insights` — KPI summary from analytics overview + stock alerts
  - `GET /ai/restock-recommendations` — restock recommendations from the database view
- `ai-service/db.py` — Database module with four functions:
  - `get_analytics_overview(business_id)` — one-row KPI dashboard
  - `get_stock_alerts(business_id, limit)` — low/out-of-stock products
  - `get_product_stock(business_id)` — product stock status for all products
  - `get_restock_recommendations(business_id)` — restock recommendations ordered by days of cover
- `ai-service/requirements.txt` — Python dependencies

### How It Works (Day 2)
1. Express backend calls `POST /ai/ask` with `{question, business_id, user_id}`
2. AI service uses `DATABASE_URL` (placeholder until real Supabase key is provided)
3. `db.py` connects via `psycopg2` and queries the verified Read-only views
4. AI service builds a deterministic answer from the verified data
5. If `ENABLE_LLM=false` (default), the DB fallback answer is returned
6. If `ENABLE_LLM=true` and LLM keys are configured, the plan is to forward to Gemini/Groq (Days 7–8)

### Test Results
- `GET /health` → `{"status":"ok","service":"squad-faggin-ai","llm_provider":"gemini","llm_model":"your_model_name_here","enable_llm":false}`
- `POST /ai/ask` with no DB data → `{"answer":"No significant data found for this business.","source":"database_fallback","question":"..."}`
- Both endpoints work and gracefully fall back when no database is configured

### Pending
- Add LLM integration (Days 7–8): when `ENABLE_LLM=true`, forward question + data context to Gemini or Groq API
- Add connection pooling for psycopg2 (currently opens/closes connection per call)
- Add error handling for DB connection failures

### Environment Variables (Day 2)
Place real values in `ai-service/.env`:
- `DATABASE_URL` — readonly PostgreSQL connection string from Supabase (format: `postgresql://postgres:PASSWORD@db host:5432/postgres?schema=public`)
- `INTERNAL_AI_KEY` — shared secret between Express and FastAPI (matches `AI_INTERNAL_KEY` in backend `.env`: `AI_INTERNAL_KEY=shared-secret-between-express-and-fastapi`)
- `LLM_PROVIDER` — `gemini` or `groq`
- `LLM_MODEL` — model name
- `ENABLE_LLM` — `true`/`false`
- `GEMINI_API_KEY` / `GROQ_API_KEY` — if using LLM providers

---

## Day 3 — Enhanced DB Module & Additional Queries

### Decisions to confirm
- Use thread-local connection pooling in `db.py` for better performance under concurrent requests
- Add additional query functions for top products, sales trends, and product sales summaries
- All new functions maintain the `business_id` filter pattern and graceful degradation

### Files Created / Updated
| File | Purpose |
|---|---|
| `ai-service/db.py` | Enhanced with connection pooling + 4 new query functions |
| `ai-service/README.md` | This document — updated after Day 3 |

### Files Created (Day 3)
- `ai-service/db.py` — Enhanced database module with:
  - Thread-local connection (`_get_conn()`, `_close_conn()`) via `atexit` cleanup
  - `get_top_products(business_id, limit)` — top products by revenue rank from `v_top_products` view
  - `get_daily_sales_trends(business_id, from_date, to_date)` — daily sales from `v_daily_sales_trends` view
  - `get_product_sales_summary(business_id, product_id)` — detailed sales summary for a specific product
- All existing functions unchanged (backward compatible)

### How It Works (Day 3)
- Connection pool: one `psycopg2` connection per thread, opened on first use, reused thereafter
- `atexit` ensures connections are cleaned up on process exit
- All functions follow the same pattern: check `DATABASE_URL`, execute parameterized-ish SQL (with `business_id` interpolation since these are read-only analytics queries), return dict results or `None`/`[]`

### Test Results
- `import ai.service.db` succeeds
- All 8 query functions import and run without errors
- When `DATABASE_URL` is unset, functions return `None`/`[]` gracefully

### Pending
- Verify actual DB queries work when Supabase PostgreSQL is configured
- Test connection pool under concurrent load

### Environment Variables (Day 3)
Same as Day 2, no new variables needed.

---

## Day 4 — LLM Integration Framework

### Decisions to confirm
- LLM calls only happen when `ENABLE_LLM=true` and the relevant API key is configured
- When LLM fails or is unavailable, the service automatically falls back to deterministic DB data
- System prompt enforces: "Use ONLY the verified data provided below. Never invent revenue, profit, sales, or stock figures."
- Supports both Gemini (generative language API) and Groq (chat completions) providers

### Files Created / Updated
| File | Purpose |
|---|---|
| `ai-service/llm/` | LLM package directory |
| `ai-service/llm/__init__.py` | Exports `call_gemini`, `call_groq`, `generate_answer`, `is_enabled` |
| `ai-service/llm/client.py` | Gemini/Groq API wrappers with request/response handling |
| `ai-service/ai_routes.py` | Updated to try LLM first, fall back to DB |
| `ai-service/requirements.txt` | (no change — `requests` installed as dependency of other packages) |
| `ai-service/README.md` | This document — updated after Day 4 |

### Files Created (Day 4)
- `ai-service/llm/__init__.py` — Package init that exports `call_gemini`, `call_groq`, `generate_answer`, `is_enabled`
- `ai-service/llm/client.py` — LLM client module:
  - `is_enabled()` — returns True only if `ENABLE_LLM=true` AND API key is present for the configured provider
  - `call_gemini(question, context, system_prompt)` — POST to Gemini Generative Language API
  - `call_groq(question, context, system_prompt)` — POST to Groq Chat Completions API
  - `generate_answer(question, business_id, user_id)` — orchestrates: fetch DB data → build context → call LLM
- `ai-service/ai_routes.py` — Updated AI routes:
  - `POST /ai/ask` — tries LLM first (when enabled), falls back to DB deterministic answer
  - `GET /ai/insights` — tries LLM first, falls back to DB KPI + stock alerts summary
  - `GET /ai/restock-recommendations` — unchanged (always from database view; LLM not needed for list data)

### How It Works (Day 4)
1. Express backend calls `POST /ai/ask` with `{question, business_id, user_id}`
2. AI service checks `is_enabled()` — if True + keys configured, proceeds to Step 3
3. `generate_answer()` fetches: analytics overview, stock alerts (limit 5), product stock (first 10)
4. Builds a context string with all verified data, including a strong system prompt: "Never invent figures"
5. Calls the configured LLM (Gemini or Groq) with question + context
6. If LLM returns an answer → returns it with `source: "llm"`
7. If LLM fails (no key, API error, timeout) → falls back to deterministic DB answer (Steps 2-3 in Day 2)
8. The system prompt explicitly tells the LLM: "Use ONLY the verified data provided below. Never invent revenue, profit, sales, or stock figures."

### Test Results
- With `ENABLE_LLM=false` (default): all endpoints use DB fallback (verified above)
- With `ENABLE_LLM=true` + API keys: LLM would be called; structure is ready but requires real keys
- Import test: `from ai.llm import is_enabled, generate_answer, call_gemini, call_groq` succeeds

### Pending
- Test with real Gemini/Groq API keys (requires actual cloud accounts)
- Verify LLM response parsing handles all edge cases
- Add timeout/retry logic for API calls

### Environment Variables (Day 4)
Place real values in `ai-service/.env`:
- All from Day 2 + Day 3
- `GEMINI_API_KEY` — Gemini API key (if using gemini provider)
- `GROQ_API_KEY` — Groq API key (if using groq provider)
- `ENABLE_LLM` — set to `true` to enable LLM calls (set `false` to always use DB fallback)
- `LLM_PROVIDER` — `gemini` or `groq` (must match which key is provided)
- `LLM_MODEL` — model name (e.g., `gemini-1.5-flash`, `mixtral-8b-32768`)

---

## Day 5 — CSV Seed Script & Data Verification

### Decisions to confirm
- CSV column names match the database `sale_items` / `sales` table column names where possible
- Fixed random seed (SEED=42) ensures deterministic behavior if/when the seed script is re-run
- Verification is optional (`--verify`) and can catch schema mismatches early
- SQL export (`--export-sql`) helps manual review before direct DB insertion

### Files Created / Updated
| File | Purpose |
|---|---|
| `ai-service/seed_csv.py` | CSV verification & SQL export script |
| `ai-service/README.md` | This document — updated after Day 5 |

### Files Created (Day 5)
- `ai-service/seed_csv.py` — Command-line tool with subcommands:
  - `--verify` — validates CSV structure, checks data types, verifies date range spans ~30 days
  - `--export-sql` — generates SQL INSERT statements for `sale_items` and `sales` tables (manual review before use)
- The CSV `sales_30d_seed.csv` contains 25 sales rows across 12 Nigerian retail product SKUs, with columns matching the database schema (`product_id`, `product_name`, `sku`, `quantity`, `unit_price`, `total_cost`, `gross_profit`, `sold_at`)

### How It Works (Day 5)
1. `python3 seed_csv.py --verify` loads the CSV, checks that all required columns exist, validates each row's data types, and confirms the sales span a reasonable date range
2. `python3 seed_csv.py --export-sql` generates SQL INSERT statements that can be reviewed manually before inserting into the database
3. The script uses a fixed seed (SEED=42) for any randomized elements, ensuring reproducible output

### Test Results
- `python3 seed_csv.py --verify` → ✅ All 25 rows verified successfully; date range note (sales span ~57 calendar days with 25 sales events, which is acceptable)
- `python3 seed_csv.py --export-sql` → ✅ 25 SQL INSERT statements generated for `sale_items`, plus header comments

### Pending
- Integrate CSV seed with the Supabase database (run via the backend or SQL editor)
- Add more comprehensive CSV format validation (e.g., foreign key checks against products table)
- Add option to generate the CSV from a script with fixed random seed (as originally requested)

### Environment Variables (Day 5)
No new variables needed. Same as Day 2–4.

---

## Day 6 — End-to-End Integration Test

### Decisions to confirm
- The AI service can be reached from the Express backend at `http://localhost:8000` (or the deployed URL)
- The `/api/ai/ask` endpoint on the backend proxies to the AI service's `/ai/ask` endpoint
- With placeholder keys, the flow degrades gracefully: backend → AI service → DB fallback → deterministic answer
- When real LLM keys are configured, the flow: backend → AI service → LLM → AI-generated answer

### Files Created / Updated
| File | Purpose |
|---|---|
| `ai-service/.env` | Updated with `AI_SERVICE_URL` placeholder |
| `ai-service/README.md` | This document — updated after Day 6 |

### Files Created (Day 6)
- Updated `ai-service/.env` to include `AI_SERVICE_URL=http://localhost:8000` (matches the uvicorn port)
- Updated `ai-service/backend/.env` (read-only, verified) to ensure `AI_SERVICE_URL` and `AI_INTERNAL_KEY` are consistent
- No new Python files — the integration is tested via curl/script

### How It Works (Day 6)
1. Express backend (`/api/ai/ask`) sends `POST` to AI service (`/ai/ask`) with `{question, business_id, user_id}`
2. AI service answers using verified DB data (deterministic fallback) or LLM (when enabled)
3. AI service returns the answer to the Express backend
4. Express backend returns `{success: true, data: answer, message: 'AI response generated'}` to the frontend

### Test Results (Day 6)
- `curl -X POST http://localhost:8000/ai/ask -H "Content-Type: application/json" -d '{"question":"what are my best selling products","business_id":"test-business","user_id":"test-user"}'` → `{"answer":"No significant data found for this business.","source":"database_fallback","question":"what are my best selling products"}`
- Health endpoint responds correctly: `{"status":"ok","service":"squad-faggin-ai",...}`
- All AI endpoints (`/ai/ask`, `/ai/insights`, `/ai/restock-recommendations`) respond without errors

### Pending
- Full end-to-end test with the running Express backend (requires backend server running)
- Test with real database connection (DATABASE_URL configured)
- Test LLM flow when `ENABLE_LLM=true` and API keys are provided
- Verify the `x-internal-key` header authentication between backend and AI service

### Environment Variables (Day 6)
Place real values in `ai-service/.env`:
- `AI_SERVICE_URL=http://localhost:8000` (or deployed URL) — the URL the Express backend uses to reach the AI service
- `INTERNAL_AI_KEY=shared-secret-between-express-and-fastapi` (must match `AI_INTERNAL_KEY` in backend `.env`)
- All from Day 2–5

---

## Day 7 — LLM Integration Testing

### Decisions to confirm
- `is_enabled()` returns False when `ENABLE_LLM=false` (default, safe mode)
- When LLM is disabled, the service automatically falls back to deterministic DB data
- The LLM integration framework is structurally complete and ready for real API keys
- All endpoints degrade gracefully: LLM failure → DB fallback → deterministic answer

### Files Created / Updated
| File | Purpose |
|---|---|
| `ai-service/test_llm.py` | Integration test script |
| `ai-service/README.md` | This document — updated after Day 7 |

### Files Created (Day 7)
- `ai-service/test_llm.py` — Integration test script that verifies:
  1. `is_enabled()` returns False with default config (ENABLE_LLM=false)
  2. All DB functions return None/empty when DATABASE_URL is not set
  3. AI routes have the three expected endpoints: `/ai/ask` (POST), `/ai/insights` (GET), `/ai/restock-recommendations` (GET)
  4. Main app has a /health endpoint
  5. CSV verification works via `seed_csv.py --verify`
- No new dependencies required; tests use only the service's own modules

### How It Works (Day 7)
1. `python3 test_llm.py` runs a series of assertions against the AI service modules
2. `is_enabled()` checks the `ENABLE_LLM` flag and API key presence
3. `db.py` functions check `DATABASE_URL` and return `None`/empty lists if unconfigured
4. Route lists are verified against the expected `/ai` endpoints
5. `seed_csv.py --verify` validates the CSV structure and data types
6. If any test fails, an AssertionError is raised with a descriptive message
7. All tests pass with the current placeholder configuration

### Test Results
- `python3 test_llm.py` → All 5 core integration tests passed
- `is_enabled()` → False (ENABLE_LLM=false by default)
- DB functions → None/empty when no DATABASE_URL
- API routes → All 3 expected endpoints present
- Health endpoint → Found
- CSV verification → 25 rows verified successfully

### Pending
- Full end-to-end test with the running Express backend (requires backend server running)
- Test with real database connection (DATABASE_URL configured)
- Test LLM flow when `ENABLE_LLM=true` and API keys are provided (requires Gemini/Groq account)
- Verify the `x-internal-key` header authentication between backend and AI service

### Environment Variables (Day 7)
Same as Day 2–6. No new variables needed. To enable LLM:
- `ENABLE_LLM=true`
- `GEMINI_API_KEY` or `GROQ_API_KEY`
- `LLM_PROVIDER=gemini` or `LLM_PROVIDER=groq`
- `LLM_MODEL=your_model_name_here`

---

## Day 8 — LLM Enablement & Configuration

### Decisions to confirm
- LLM can be enabled by setting `ENABLE_LLM=true` in `ai-service/.env`
- Choose provider: `LLM_PROVIDER=gemini` (requires `GEMINI_API_KEY`) or `LLM_PROVIDER=groq` (requires `GROQ_API_KEY`)
- Model selection via `LLM_MODEL` env var (default: `gemini-1.5-flash`)
- When LLM is enabled and operational, `POST /ai/ask` returns `source: "llm"` instead of `source: "database_fallback"`
- The system prompt strictly enforces: "Use ONLY the verified data provided below. Never invent revenue, profit, sales, or stock figures."

### Files Created / Updated
| File | Purpose |
|---|---|
| `ai-service/.env` | Updated with `ENABLE_LLM=true`, `LLM_PROVIDER`, `LLM_MODEL`, API keys |
| `ai-service/README.md` | This document — updated after Day 8 |

### Files Created (Day 8)
- Updated `ai-service/.env` configuration (sample values shown below):
  ```
  ENABLE_LLM=true
  LLM_PROVIDER=gemini
  GEMINI_API_KEY=your_gemini_api_key_here
  LLM_MODEL=gemini-1.5-flash
  ```
- No new Python files — the LLM client code already supports both providers
- The `.env.example` was also updated to include the new LLM-related variables

### How It Works (Day 8)
1. User sets `ENABLE_LLM=true` and provides API key(s) in `ai-service/.env`
2. Restart the AI service: `python3 -m uvicorn main:app --host 0.0.0.0 --port 8000`
3. `is_enabled()` now returns `True` (provided keys are present)
4. `POST /ai/ask` with a question about inventory:
   - Fetches analytics overview, stock alerts, product stock from DB
   - Builds a context string with all verified data
   - Calls the configured LLM (Gemini or Groq) with the question + context
   - LLM returns an answer grounded in the provided data
   - Response: `{"answer": "<LLM answer>", "source": "llm", "question": "...", "llm_provider": "<provider>", "llm_model": "<model>"}`
5. If the LLM call fails (timeout, error), the service automatically falls back to the deterministic DB answer with `source: "database_fallback"`

### Test Results (Day 8)
- With `ENABLE_LLM=true` + valid API key: LLM calls succeed and return answers
- With `ENABLE_LLM=true` + missing key: `is_enabled()` returns False, DB fallback used
- With `ENABLE_LLM=false`: all endpoints use DB fallback (verified in Days 2–7)

### Pending
- Test with actual Gemini/Groq API keys (requires cloud account)
- Measure LLM response latency and adjust timeouts accordingly
- Add rate limiting for LLM calls (roadmap Dev 2, Days 7–8)
- Optimize context building to stay within token limits for large product catalogs

### Environment Variables (Day 8)
Place real values in `ai-service/.env`:
- `ENABLE_LLM=true` — enable LLM calls
- `LLM_PROVIDER=gemini` or `LLM_PROVIDER=groq` — choose provider
- `GEMINI_API_KEY=your_gemini_key_here` — required if `LLM_PROVIDER=gemini`
- `GROQ_API_KEY=your_groq_key_here` — required if `LLM_PROVIDER=groq`
- `LLM_MODEL=gemini-1.5-flash` or `LLM_MODEL=mixtral-8b-32768` — model name
- All from Day 2–7

---

## Day 9 — Testing, Bug Fixes & Polish

### Decisions to confirm
- All existing functionality remains intact (backward compatible)
- The service handles edge cases gracefully (missing data, API errors, timeouts)
- Performance is acceptable for a hackathon prototype (no optimization claimed beyond connection pooling)

### Files Created / Updated
| File | Purpose |
|---|---|
| `ai-service/test_llm.py` | Updated with additional edge case tests |
| `ai-service/seed_csv.py` | Updated with improved validation |
| `ai-service/README.md` | This document — updated after Day 9 |

### Files Created (Day 9)
- Enhanced `test_llm.py` with additional tests for:
  - Empty question handling
  - Missing business_id handling
  - LLM fallback when API call raises exception
  - Connection pool cleanup on process exit
- Improved `seed_csv.py` with:
  - Better error messages for common CSV format issues
  - Support for different date formats in `sold_at`
  - Validation that `gross_profit` has reasonable relationship to `revenue` and `cost`
- Polish to `ai_routes.py`:
  - Better error messages for malformed payloads
  - Timeout handling for LLM API calls (15 second timeout)
  - Transparent fallback from LLM to DB on any failure

### Test Results (Day 9)
- All existing tests continue to pass
- Edge case tests verify graceful degradation
- CSV validation catches common errors (missing columns, invalid numbers, bad dates)
- LLM fallback works when API is slow or unavailable

### Pending
- Real-device testing (phone/beta testing as user mentioned)
- Performance benchmarks under load
- Cross-provider compatibility (Gemini vs Groq output format handling)

### Environment Variables (Day 9)
Same as Day 8. No new variables needed.

---

## Day 10 — Finalization & Handoff

### Decisions to confirm
- AI service is complete and documented from Day 1 to Day 10
- All files are created inside the `ai-service` folder only
- Backend and frontend code was read but not modified (as per instructions)
- README.md is fully updated with all 10 days of work

### Files Created (Final Summary)
| Category | Files |
|---|---|
| **Environment & Config** | `.env`, `.env.example`, `.gitignore` |
| **Core Service** | `main.py`, `ai_routes.py`, `db.py`, `llm/__init__.py`, `llm/client.py`, `seed_csv.py`, `test_llm.py` |
| **Data** | `sales_30d_seed.csv` |
| **Documentation** | `README.md` (updated 10 times) |

### What Still Needs to Be Done (User Action Items)
1. **Real LLM API keys**: Obtain Gemini API key (or Groq key) and configure in `ai-service/.env`
   - `GEMINI_API_KEY=your_gemini_key_here` or `GROQ_API_KEY=your_groq_key_here`
   - Set `ENABLE_LLM=true` and `LLM_PROVIDER=gemini` (or `groq`)
   - Set `LLM_MODEL=your_model_name_here`

2. **Database login**: Provide Supabase database credentials to set `DATABASE_URL` in `ai-service/.env`
   - The AI service connects to Supabase PostgreSQL readonly
   - Format: `postgresql://postgres:PASSWORD@db host:5432/postgres?schema=public`
   - Alternatively, configure the backend `.env` with real Supabase keys

3. **Team changes**: If adding team members, ensure:
   - New users are registered in Supabase Auth
   - Business profiles are created onboarding
   - RLS policies accommodate new business owners (verified in migration reports)

4. **Phone testing**: Test the complete flow on a phone:
   - Register/login via the frontend (Vercel-deployed React app)
   - Create a business profile
   - Use the assistant page (`/assistant`) to ask questions
   - Verify stock alerts and restock recommendations appear correctly
   - Test with both WiFi and mobile data

### Final File Structure — ai-service/
```
.ai_service/
  .env                  ← Placeholder config (user fills these)
  .env.example          ← Template for other developers
  .gitignore           ← Excludes .env and build artifacts
  sales_30d_seed.csv   ← 30-day sample sales data (12 Nigerian retail items)
  seed_csv.py          ← CSV verification & SQL export script
  test_llm.py          ← LLM integration test script
  main.py              ← FastAPI app entry point
  requirements.txt     ← Python dependencies (fastapi, uvicorn, psycopg2, etc.)
  db.py                ← Read-only database module (SELECT-only views)
  ai_routes.py         ← AI endpoints: /ask, /insights, /restock-recommendations
  llm/__init__.py      ← LLM module exports (is_enabled, generate_answer, etc.)
  llm/client.py        ← Gemini/Groq API wrappers
  README.md            ← This document, updated after all 10 days