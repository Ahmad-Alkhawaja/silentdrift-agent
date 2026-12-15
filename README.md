# SilentDrift Agent

SilentDrift Agent is a lightweight, deterministic AI agent MVP built for the **Small & Medium Businesses (SMB)** track of **RoboCraft 2.0.0**. It helps small businesses (bakeries, cafes, butcher shops, dental clinics) detect "silent energy drift" (25%–40% excess utility consumption) 2–3 weeks before equipment failure—without requiring expensive IoT sensors.

The system runs in **zero-LLM deterministic mode** by default, supports an optional on-demand LLM explanation when `OPENAI_API_KEY` is configured, enforces strict **Human-in-the-Loop (HITL)** guardrails, and provides a bilingual (**EN / عربي** with RTL) and **Dark / Light** interactive web dashboard.

> **Demo Disclaimer:** All energy readings, cost assumptions, and failure-likelihood scores are synthetic and heuristic. They are intended for educational demonstration and are not validated diagnostic or failure-prediction models.

---

## Key Capabilities

- **Four Deterministic Agent Tools** (`artifacts/api-server/python/agent_tools.py`):
  1. `weather_load_normalizer` — computes weather- and operating-hours-adjusted expected daily consumption (`kWh`).
  2. `utility_drift_detector` — evaluates trailing history per equipment and flags sustained drift only when actual usage strictly exceeds `+12%` above expected baseline for at least **3 consecutive calendar days**.
  3. `equipment_fault_classifier` — matches equipment profile and operating context (`night`, `peak`, `closed`) to a fault hypothesis and an illustrative 14–21 day heuristic failure-likelihood score.
  4. `maintenance_roi_planner` — compares preventive maintenance cost against ongoing 21-day wasted energy cost and likelihood-weighted downtime/inventory exposure, recommending a specialist technician and off-peak window.
- **Ordered Orchestrator** (`artifacts/api-server/python/agent_core.py`): executes steps `1 → 2 → 3 → 4` cleanly, records a structured execution trace, and falls back deterministically when no LLM key is present.
- **Hard Guardrails (Never Violated)**:
  - Never auto-book a technician.
  - Never authorize payments or invoices.
  - Never send power-cutoff or equipment-control commands.
  - Owner actions (**Approve / Defer / Reject**) record human intent only in a PostgreSQL-backed audit log.
- **Interactive Dashboard** (`artifacts/silentdrift`):
  - Day selector/slider (`1–180`), play/pause stepping, electricity rate control (default `$0.15/kWh`), and one-click scenario trigger shortcuts.
  - Actual vs. baseline vs. `+12%` threshold energy chart, expandable 4-step tool trace, Early Warning Card, shared Decision Audit Log (`/audit`), Methodology view (`/methodology`), and CSV download (`/api/dataset`).
  - Top-bar **EN / عربي** language toggle (dynamic `lang="ar"` and `dir="rtl"`) and persistent **Dark / Light** theme switcher.

---

## Setup & Running Locally

### Prerequisites

- **Node.js 24+** and **pnpm**
- **Python 3.11+** and **uv**
- **PostgreSQL** database accessible via `DATABASE_URL`

### Environment Variables

| Variable | Required | Description |
| --- | --- | --- |
| `DATABASE_URL` | Yes | PostgreSQL connection string used to persist human approval decisions (`drift_decisions` table). |
| `PORT` | Yes (per service) | Port for the Flask API server (default `8080` in production / `5000` fallback) and Vite frontend (`18541` in workspace config). |
| `BASE_PATH` | Yes (frontend) | URL base path for the Vite app (e.g., `/`). |
| `OPENAI_API_KEY` | No | Optional. Enables the on-demand plain-language explanation button. App runs fully in deterministic mode without it. |
| `OPENAI_MODEL` | No | Optional model override when `OPENAI_API_KEY` is set (defaults to `gpt-4o-mini`). |

### Installation & Startup

1. **Install workspace and Python dependencies:**
   ```bash
   pnpm install
   uv sync
   ```

2. **Push the PostgreSQL schema:**
   ```bash
   pnpm --filter @workspace/db run push
   ```

3. **(Optional) Regenerate the synthetic 180-day CSV dataset:**
   ```bash
   uv run python artifacts/api-server/python/data_generator.py
   ```
   *(The Flask server also ensures `data/energy_180_days.csv` is written on startup.)*

4. **Start the Flask API server:**
   ```bash
   PORT=8080 pnpm --filter @workspace/api-server run dev
   ```

5. **Start the React + Vite frontend:**
   ```bash
   PORT=5173 BASE_PATH=/ pnpm --filter @workspace/silentdrift run dev
   ```

6. **Verify TypeScript and Python syntax:**
   ```bash
   pnpm run typecheck
   python -m compileall -q artifacts/api-server/python
   ```

> On Replit, the managed workflows (`artifacts/api-server: API Server` and `artifacts/silentdrift: web`) automatically inject `PORT`, `BASE_PATH`, and `/api` proxy routing.

---

## Synthetic Dataset Description

**File:** `data/energy_180_days.csv` (also downloadable from the UI via `GET /api/dataset`)  
**Generator:** `artifacts/api-server/python/data_generator.py` (fixed seed `2026` for deterministic reproducibility)  
**Size:** 720 data rows (`180` calendar days starting `2026-01-01` × `4` independent equipment profiles)

### Columns

| Column | Description |
| --- | --- |
| `day` | Simulation day index (`1` to `180`). |
| `date` | ISO calendar date (`2026-01-01` through `2026-06-29`). |
| `equipment_type` | Equipment key: `refrigerator`, `oven`, `air_compressor`, or `espresso_machine`. |
| `operating_hours` | Daily operating hours with weekend adjustment and minor daily variation. |
| `outside_temp_c` | Seasonal sine-wave ambient temperature (°C) plus realistic daily noise. |
| `daily_utility_kwh` | Simulated actual daily electricity usage (`kWh`). |
| `baseline_expected_kwh` | Physics-inspired weather- and hours-normalized expected baseline (`kWh`). |
| `is_peak_or_night_context` | Operating context (`normal`, `night`, `peak`, or `closed`). |
| `injected_fault_scenario` | `normal` or one of `curve_1`–`curve_4`. |

### Injected Gradual Degradation Curves

Each equipment profile experiences one staggered 28-day gradual degradation curve (ramping up to `+40%` excess consumption), followed by a clean reset simulating post-maintenance recovery. Normal days include ±1.4% random noise and seasonal weather variation so drift detection is non-trivial.

| Curve | Equipment | Business Context | Fault Context | Active Window | First Trigger Day (`>12%` for 3 consecutive days) |
| --- | --- | --- | --- | --- | --- |
| `curve_1` | Refrigerator (`refrigerator`) | Neighborhood bakery | `night` (off-hours cooling leak) | Days 20–47 | **Day 32** |
| `curve_2` | Commercial Oven (`oven`) | Artisan bakery | `peak` (heating element degradation) | Days 60–87 | **Day 73** |
| `curve_3` | Dental Air Compressor (`air_compressor`) | Dental clinic | `closed` (pneumatic pressure leak) | Days 100–127 | **Day 112** |
| `curve_4` | Espresso Machine (`espresso_machine`) | Independent cafe | `peak` (boiler scale / valve wear) | Days 140–167 | **Day 152** |

---

## Day 36 Reviewer Flow

The dashboard opens directly on **Day 36 · Refrigerator** (`2026-02-05`), a clear mid-degradation warning state inside `curve_1`, so reviewers can verify the full pipeline immediately:

1. **Inspect the Status Strip & Daily Energy Chart (`/`)**:
   - Confirm **Drift flagged** is active: actual usage is **55.0 kWh** against a weather-adjusted baseline of **45.6 kWh** (**+20.7%** deviation, above the **51.0 kWh** `+12%` threshold) for **7 consecutive days**.
   - Note the chart plots history strictly through Day 36 (no future leakage) and clearly separates actual usage, baseline, and the `+12%` threshold band.
2. **Audit the 4-Step Deterministic Tool Trace**:
   - Expand steps `1` through `4` (`weather_load_normalizer`, `utility_drift_detector`, `equipment_fault_classifier`, `maintenance_roi_planner`) to inspect the exact structured JSON outputs and verify zero LLM calls in deterministic mode.
3. **Review the Early Warning Card & Hard Guardrails**:
   - Verify the suspected equipment (**Refrigerator / cooling unit**), fault hypothesis (*Compressor inefficiency, door-seal leakage, or refrigerant loss*), and clearly labeled heuristic likelihood (**71.9%**, 14–21 day horizon).
   - Review the financial comparison at `$0.15/kWh`: daily wasted energy (**9.43 kWh / $1.41**), 21-day projected waste (**$29.69**), preventive maintenance (**$180.00**) vs. assumed downtime/inventory loss (**$1,800.00**), expected risk cost (**$1,294.20**), net expected savings (**$1,143.89**), recommended specialist (**Commercial refrigeration technician**), and off-peak slot (**06:00–08:00, before opening**).
   - Confirm the **Guardrails in force** panel explicitly states no auto-booking, no automatic payments, and no equipment power-cutoff commands.
4. **Test Human-in-the-Loop (HITL) Decision Persistence**:
   - Enter an optional note and click **Approve**, **Defer**, or **Reject**.
   - Navigate to **Decision audit** (`/audit`) to verify the decision is persisted with timestamp, alert ID (`refrigerator:36`), and note.
   - Step back to a normal day (e.g., Day 15) and confirm the decision buttons are disabled when no drift is flagged.
5. **Explore All 4 Scenarios, Bilingual RTL, and Dark Mode**:
   - Click each of the 4 **Scenario shortcuts** to jump directly to Days **32**, **73**, **112**, and **152**.
   - Toggle **EN / عربي** in the top bar to verify full Arabic translation, `dir="rtl"` layout, Arabic HITL buttons (`موافقة` / `تأجيل` / `رفض`), and preserved technical tool identifiers.
   - Toggle **Dark / Light** to verify the obsidian/amber dark palette, chart adaptation, and `localStorage` persistence across page reloads.

---

## Project Structure

```text
├── artifacts/
│   ├── api-server/python/
│   │   ├── agent_tools.py       # 4 deterministic Python agent tools
│   │   ├── agent_core.py        # Ordered orchestrator + optional cached LLM explanation
│   │   ├── data_generator.py    # Seeded 180-day synthetic CSV generator
│   │   └── app.py               # Flask API (/api/simulation, /api/scenarios, /api/decisions, /api/dataset)
│   └── silentdrift/             # React + Vite + Recharts bilingual & themed frontend
├── data/
│   └── energy_180_days.csv      # Generated 720-row synthetic dataset
├── lib/
│   ├── api-spec/openapi.yaml    # OpenAPI 3.1 contract
│   ├── api-client-react/        # Generated React Query hooks
│   ├── api-zod/                 # Generated Zod schemas
│   └── db/src/schema/           # Drizzle PostgreSQL schema (drift_decisions)
└── README.md
```
