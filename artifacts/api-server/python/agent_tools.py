"""Four deterministic tools. All risk/cost values are illustrative, not diagnostics."""
import math

PROFILES = {
    "refrigerator": dict(name="Refrigerator / cooling unit", base=46, hourly=0.35, hours=12,
                         maintenance=180, loss=1800, specialist="Commercial refrigeration technician",
                         window="06:00–08:00, before opening"),
    "oven": dict(name="Commercial oven", base=8, hourly=7.2, hours=10,
                maintenance=240, loss=2400, specialist="Commercial oven / heating specialist",
                window="06:00–08:00, before the first bake"),
    "air_compressor": dict(name="Dental air compressor", base=4, hourly=3.5, hours=9,
                          maintenance=160, loss=3200, specialist="Dental pneumatic equipment technician",
                          window="18:00–20:00, after the last appointment"),
    "espresso_machine": dict(name="Espresso machine", base=5, hourly=2.2, hours=12,
                            maintenance=130, loss=1200, specialist="Commercial espresso machine technician",
                            window="18:00–20:00, after cafe closing"),
}


def weather_load_normalizer(daily_utility_kwh, operating_hours, outside_temp_c, equipment_type):
    """Physics-inspired synthetic baseline; no model/API call, no fitting on fault data."""
    if equipment_type not in PROFILES:
        raise ValueError("Unknown equipment type")
    actual, hours, temp = map(float, (daily_utility_kwh, operating_hours, outside_temp_c))
    if not all(math.isfinite(v) for v in (actual, hours, temp)) or actual < 0 or not 0 <= hours <= 24:
        raise ValueError("Consumption must be nonnegative and hours between 0 and 24")
    p = PROFILES[equipment_type]
    weather_factor = {
        "refrigerator": 1 + 0.022 * (temp - 22),
        "oven": 1 - 0.005 * (temp - 22),
        "air_compressor": 1 + 0.008 * (temp - 22),
        "espresso_machine": 1 - 0.003 * (temp - 22),
    }[equipment_type]
    expected = round((p["base"] + p["hourly"] * hours) * max(0.5, weather_factor), 4)
    return {"expected_kwh": expected, "actual_kwh": actual,
            "normalized_ratio": round(actual / expected, 5),
            "percentage_deviation": round((actual / expected - 1) * 100, 2),
            "weather_factor": round(weather_factor, 4), "operating_hours": hours}


def utility_drift_detector(history_df_or_rows):
    """A trailing streak of >12% deviation on at least three calendar-consecutive days.

    Mixed equipment history is isolated to the latest row's equipment. Rounded display
    percentages never determine the threshold comparison.
    """
    rows = (history_df_or_rows.to_dict("records") if hasattr(history_df_or_rows, "to_dict")
            else list(history_df_or_rows))
    if not rows:
        return {"drift_flag": False, "consecutive_days": 0, "percentage_deviation": 0}
    rows = sorted(rows, key=lambda r: int(r["day"]))
    equipment = rows[-1]["equipment_type"]
    rows = [r for r in rows if r["equipment_type"] == equipment]
    streak, previous_day, latest = 0, None, None
    for row in rows:
        latest = weather_load_normalizer(row["daily_utility_kwh"], row["operating_hours"],
                                         row["outside_temp_c"], equipment)
        day = int(row["day"])
        if previous_day is not None and day != previous_day + 1:
            streak = 0
        streak = streak + 1 if row["daily_utility_kwh"] > latest["expected_kwh"] * 1.12 else 0
        previous_day = day
    return {"drift_flag": streak >= 3, "consecutive_days": streak,
            "percentage_deviation": latest["percentage_deviation"]}


def equipment_fault_classifier(drift_info, operating_hours, is_peak_or_night_context, equipment_type):
    p = PROFILES[equipment_type]
    context = str(is_peak_or_night_context)
    hypotheses = {
        "refrigerator": "Compressor inefficiency, door-seal leakage, or refrigerant loss",
        "oven": "Heating element degradation or insulation loss under peak load",
        "air_compressor": "Air-line leakage or worn compressor seals",
        "espresso_machine": "Boiler scaling or a leaking pressure / steam valve",
    }
    flagged = drift_info["drift_flag"]
    # Explicit synthetic score, NOT a calibrated probability or learned predictor.
    score = min(92, 40 + max(0, drift_info["percentage_deviation"]) * 1.1
                + min(drift_info["consecutive_days"], 14) * 1.3) if flagged else 0
    return {"suspected_equipment": p["name"],
            "fault_hypothesis": hypotheses[equipment_type] if flagged else "No sustained drift detected",
            "failure_likelihood": round(score, 1), "horizon": "14–21 days",
            "evidence": f'{context} context; {operating_hours:g} operating hours; '
                        f'{drift_info["percentage_deviation"]:.1f}% weather-adjusted deviation. '
                        "Heuristic demo estimate, not a validated failure probability."}


def maintenance_roi_planner(suspected_equipment, failure_likelihood, daily_wasted_kwh, electricity_rate=0.15):
    p = next((p for key, p in PROFILES.items()
              if suspected_equipment in (key, p["name"])), None)
    if p is None:
        raise ValueError("Unknown suspected equipment")
    risk, waste, rate = map(float, (failure_likelihood, daily_wasted_kwh, electricity_rate))
    if not all(math.isfinite(v) for v in (risk, waste, rate)) or not 0 <= risk <= 100 or waste < 0 or rate < 0:
        raise ValueError("Invalid ROI inputs")
    cost = waste * rate
    exposure = p["loss"] * risk / 100
    savings = exposure + cost * 21 - p["maintenance"]
    return {"daily_wasted_kwh": round(waste, 2), "daily_wasted_cost": round(cost, 2),
            "maintenance_cost": p["maintenance"], "downtime_loss": p["loss"],
            "expected_risk_cost": round(exposure, 2), "wasted_energy_21_days": round(cost * 21, 2),
            "net_expected_savings": round(savings, 2), "specialist": p["specialist"],
            "maintenance_window": p["window"],
            "recommendation": "Consider preventive inspection" if savings > 0 else "Continue monitoring"}
