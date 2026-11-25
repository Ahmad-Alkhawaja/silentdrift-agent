"""Ordered agent orchestration, optional explanation only, no external action tools."""
import json
import logging
import os
import threading
import urllib.request
from functools import lru_cache
from agent_tools import (weather_load_normalizer, utility_drift_detector,
                         equipment_fault_classifier, maintenance_roi_planner)
from data_generator import ROWS

GUARDRAILS = ["Never auto-book a technician", "Never authorize payments or invoices",
              "Never send power-cutoff or equipment-control commands"]


def run_agent(day=36, equipment="refrigerator", rate=0.15):
    history = [dict(r) for r in ROWS if r["equipment_type"] == equipment and r["day"] <= day]
    current = history[-1]
    normalized = weather_load_normalizer(current["daily_utility_kwh"], current["operating_hours"],
                                         current["outside_temp_c"], equipment)
    drift = utility_drift_detector(history)
    fault = equipment_fault_classifier(drift, current["operating_hours"],
                                       current["is_peak_or_night_context"], equipment)
    waste = max(0, current["daily_utility_kwh"] - normalized["expected_kwh"])
    plan = maintenance_roi_planner(fault["suspected_equipment"], fault["failure_likelihood"], waste, rate)
    trace = [
        dict(step=1, tool="weather_load_normalizer", status="completed",
             summary=f'Expected {normalized["expected_kwh"]:.1f} kWh after weather and hours adjustment.',
             output=normalized),
        dict(step=2, tool="utility_drift_detector", status="completed",
             summary=f'{drift["consecutive_days"]} consecutive days above the 12% threshold.', output=drift),
        dict(step=3, tool="equipment_fault_classifier", status="completed" if drift["drift_flag"] else "not_triggered",
             summary=fault["fault_hypothesis"], output=fault),
        dict(step=4, tool="maintenance_roi_planner", status="completed" if drift["drift_flag"] else "not_triggered",
             summary=plan["recommendation"] if drift["drift_flag"] else "No intervention recommended.", output=plan),
    ]
    total = 0
    for row in history:
        row["threshold_kwh"] = round(row["baseline_expected_kwh"] * 1.12, 4)
        row["deviation_pct"] = round((row["daily_utility_kwh"] / row["baseline_expected_kwh"] - 1) * 100, 2)
        total += max(0, row["daily_utility_kwh"] - row["baseline_expected_kwh"])
    explanation = (
        f'{fault["suspected_equipment"]} is using {drift["percentage_deviation"]:.1f}% more than its '
        f'weather-adjusted baseline for {drift["consecutive_days"]} consecutive days. '
        f'Estimated excess cost is ${plan["daily_wasted_cost"]:.2f}/day. '
        f'A ${plan["maintenance_cost"]} inspection can be compared with '
        f'${plan["downtime_loss"]:,} of assumed downtime/inventory exposure. '
        "Owner review is required; approval only records intent and never places a booking."
        if drift["drift_flag"] else
        "No sustained drift: the rule requires more than 12% excess usage for three consecutive days. "
        "Weather and operating hours are accounted for. Continue monitoring."
    )
    return dict(day=day, equipment=equipment, current=current, history=history, drift=drift,
                fault=fault, plan=plan, trace=trace, explanation=explanation, mode="deterministic",
                llm_available=bool(os.environ.get("OPENAI_API_KEY")), guardrails=GUARDRAILS,
                total_wasted_kwh=round(total, 2), total_wasted_cost=round(total * rate, 2),
                alert_id=f"{equipment}:{day}")


_explanation_lock = threading.Lock()


def explain(day, equipment):
    # Single flight + cache both successful and failed attempts: no wasted retries.
    with _explanation_lock:
        return _cached_explanation(day, equipment)


@lru_cache(maxsize=720)
def _cached_explanation(day, equipment):
    result = run_agent(day, equipment)
    key = os.environ.get("OPENAI_API_KEY")
    if not key:
        return dict(text=result["explanation"], mode="deterministic")
    try:
        payload = {"model": os.environ.get("OPENAI_MODEL", "gpt-4o-mini"), "max_tokens": 180,
                   "messages": [
                       {"role": "system", "content": "Explain this synthetic equipment warning in at most "
                        "three sentences. Use only provided numbers. All risks are unvalidated heuristics. "
                        "Do not claim any action was taken. Owner approval records intent only; no booking, "
                        "payment or equipment control is possible."},
                       {"role": "user", "content": result["explanation"]}]}
        req = urllib.request.Request("https://api.openai.com/v1/chat/completions",
                                     data=json.dumps(payload).encode(),
                                     headers={"Authorization": f"Bearer {key}", "Content-Type": "application/json"})
        with urllib.request.urlopen(req, timeout=8) as response:
            text = json.load(response)["choices"][0]["message"]["content"]
        if not isinstance(text, str) or not text.strip():
            raise ValueError("Empty explanation")
        return dict(text=text.strip(), mode="llm")
    except Exception:
        logging.getLogger(__name__).warning("Optional explanation unavailable; using deterministic explanation")
        return dict(text=result["explanation"], mode="deterministic_fallback")
