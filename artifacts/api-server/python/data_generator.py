"""Seeded synthetic demonstration: 180 days × four independent equipment histories."""
import csv
import math
import random
from datetime import date, timedelta
from pathlib import Path
from agent_tools import PROFILES, weather_load_normalizer, utility_drift_detector

DATA_PATH = Path(__file__).resolve().parents[3] / "data" / "energy_180_days.csv"
SCENARIOS = [
    dict(id=1, equipment="refrigerator", name="The overnight energy leak", business="Neighborhood bakery",
         context="night", start_day=20, end_day=47,
         description="Cooling demand rises outside business hours as a seal/compressor fault develops."),
    dict(id=2, equipment="oven", name="The harder-working oven", business="Artisan bakery",
         context="peak", start_day=60, end_day=87,
         description="Peak-hour heating draws progressively more energy despite weather normalization."),
    dict(id=3, equipment="air_compressor", name="The hidden pressure loss", business="Dental clinic",
         context="closed", start_day=100, end_day=127,
         description="A gradual pneumatic leak increases compressor cycling after the clinic closes."),
    dict(id=4, equipment="espresso_machine", name="The scaling boiler", business="Independent cafe",
         context="peak", start_day=140, end_day=167,
         description="Boiler scale and steam-valve wear push espresso-machine consumption upward."),
]


def generate_dataset():
    rng = random.Random(2026)
    rows = []
    start = date(2026, 1, 1)
    for day in range(1, 181):
        dt = start + timedelta(days=day - 1)
        temp = round(19 + 10 * math.sin((day - 35) / 180 * math.pi) + rng.uniform(-3, 3), 1)
        for scenario in SCENARIOS:
            key = scenario["equipment"]
            hours = round(PROFILES[key]["hours"] + (0.5 if dt.weekday() >= 5 else 0) + rng.uniform(-0.5, 0.5), 1)
            expected = weather_load_normalizer(0, hours, temp, key)["expected_kwh"]
            in_fault = scenario["start_day"] <= day <= scenario["end_day"]
            progress = (day - scenario["start_day"]) / (scenario["end_day"] - scenario["start_day"])
            drift = 0.40 * max(0, progress) ** 1.2 if in_fault else 0
            actual = round(expected * (1 + drift + rng.uniform(-0.014, 0.014)), 4)
            rows.append(dict(day=day, date=dt.isoformat(), equipment_type=key, operating_hours=hours,
                             outside_temp_c=temp, daily_utility_kwh=actual, baseline_expected_kwh=expected,
                             is_peak_or_night_context=scenario["context"] if in_fault else "normal",
                             injected_fault_scenario=f'curve_{scenario["id"]}' if in_fault else "normal"))
    return rows


ROWS = generate_dataset()
for scenario in SCENARIOS:
    history = [r for r in ROWS if r["equipment_type"] == scenario["equipment"]]
    scenario["trigger_day"] = next(r["day"] for i, r in enumerate(history)
                                   if utility_drift_detector(history[:i + 1])["drift_flag"])


def write_csv():
    DATA_PATH.parent.mkdir(parents=True, exist_ok=True)
    with DATA_PATH.open("w", newline="") as handle:
        writer = csv.DictWriter(handle, fieldnames=list(ROWS[0]))
        writer.writeheader()
        writer.writerows(ROWS)


if __name__ == "__main__":
    write_csv()
