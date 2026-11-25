# SilentDrift Agent

RoboCraft 2.0.0 Small & Medium Businesses MVP for explaining sustained equipment energy drift without IoT sensors.

## Run & operate

- `pnpm --filter @workspace/api-server run dev` — Flask API on the workflow-provided PORT.
- `pnpm --filter @workspace/api-server run start` — Gunicorn production API.
- `pnpm --filter @workspace/silentdrift run dev` — dashboard.
- `pnpm run typecheck` — workspace TypeScript checks.
- `pnpm --filter @workspace/api-spec run codegen` — regenerate typed API hooks after contract edits.
- `pnpm --filter @workspace/db run push` — apply development database schema; Publish manages production.
- `python artifacts/api-server/python/data_generator.py` — regenerate the reproducible CSV.

## Product constraints

- The user requested Python (Flask or Streamlit), lightweight modular tools, minimal LLM calls, and a no-key deterministic mode.
- Four exact deterministic functions live in `artifacts/api-server/python/agent_tools.py`; `agent_core.py` executes them in order.
- Never book technicians, commit payments/invoices, or control/cut power to equipment. Approval only records owner intent.
- This is a synthetic educational demonstration, not a validated diagnostic or failure-prediction service.
- No sign-in was requested. The audit log is shared across all demo visitors; do not enter private customer information.

## Architecture

- Flask API (`artifacts/api-server/python/app.py`) uses the existing API service route `/api`.
- React + Vite dashboard (`artifacts/silentdrift`) uses typed generated hooks; frontend routes are `/`, `/audit`, `/methodology`.
- OpenAPI source of truth: `lib/api-spec/openapi.yaml`.
- PostgreSQL persists human decisions; schema source: `lib/db/src/schema/drift-decisions.ts`.
- `data/energy_180_days.csv` contains 720 rows: 180 calendar days for each of four independent equipment profiles.
- Seeded scenarios include weather/hours variation, normal noise, gradual 0–40% degradation, and an explicit reset after each fault window (simulated repair).
- Baselines are physics-inspired synthetic profiles, not fitted on degraded observations. Drift uses the exact trailing strict `>12%` threshold for three calendar-consecutive days, isolated by equipment.
- ROI uses illustrative preventive costs, 21 days of current waste, and likelihood-weighted assumed downtime exposure. It does not guarantee savings.

## Optional explanations

- Default use makes zero LLM calls. The app works without any AI credentials.
- If `OPENAI_API_KEY` exists in the project's secure environment, the UI offers an explicit on-demand explanation. Optional `OPENAI_MODEL` defaults to `gpt-4o-mini`.
- No credentials are shown or stored in code. Calls have an 8-second timeout, no retries, and a bounded per-process cache including failed attempts.
- Explanation text never drives risk scores, costs, decisions, or external actions. The API exposes no booking, payment, or equipment-control functions.

## Dependencies

Python dependencies are tracked in `pyproject.toml` and `uv.lock`. Runtime reads `DATABASE_URL` securely; no startup schema DDL is used. Node dependencies use pnpm.
