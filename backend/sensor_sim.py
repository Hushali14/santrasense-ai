"""Deterministic + scenario-triggerable IoT telemetry simulator."""

from __future__ import annotations

import random
from datetime import datetime, timedelta, timezone

IST = timezone(timedelta(hours=5, minutes=30))

SCENARIOS = {
    "normal": {
        "moisture": (43.0, 56.0),
        "temp": (28.0, 31.5),
        "humidity": (60.0, 70.0),
        "wind": (7.5, 11.0),
    },
    "drought": {
        "moisture": (20.0, 26.0),
        "temp": (36.5, 39.8),
        "humidity": (28.0, 36.0),
        "wind": (10.5, 13.8),
    },
    "high_wind": {
        "moisture": (42.0, 50.0),
        "temp": (30.0, 33.0),
        "humidity": (52.0, 62.0),
        "wind": (17.5, 22.4),
    },
    "pest_risk": {
        "moisture": (55.0, 66.0),
        "temp": (26.5, 29.0),
        "humidity": (81.0, 91.0),
        "wind": (5.0, 8.2),
    },
}


def generate_reading(scenario: str = "normal", zone_id: str = "Z-B2") -> dict:
    key = scenario if scenario in SCENARIOS else "normal"
    cfg = SCENARIOS[key]
    return {
        "recorded_at": datetime.now(IST).strftime("%H:%M:%S"),
        "zone_id": zone_id,
        "moisture_pct": round(random.uniform(*cfg["moisture"]), 1),
        "canopy_temp_c": round(random.uniform(*cfg["temp"]), 1),
        "humidity_pct": round(random.uniform(*cfg["humidity"]), 1),
        "wind_speed_kmh": round(random.uniform(*cfg["wind"]), 1),
        "scenario": key,
    }
