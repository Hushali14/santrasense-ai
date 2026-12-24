"""SantraSense AI — Main FastAPI Backend (Member 3)."""

from __future__ import annotations

import json
import os
import time
from contextlib import asynccontextmanager
from pathlib import Path
from typing import Literal

import httpx
from fastapi import FastAPI, File, Form, HTTPException, UploadFile
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles
from pydantic import BaseModel

from cv_analyzer import (
    ORGANIC_CATALOG,
    SAFETY_DISCLAIMER_EN,
    SAFETY_DISCLAIMER_HI,
    SAFETY_DISCLAIMER_MR,
    analyze_image_bytes,
    enrich_with_organic_care,
)
from database import get_conn, init_db
from seed_data import IST, ORCHARD_CENTER, ORCHARD_NAME, now_iso, seed_database
from datetime import datetime
from security_engine import analyze_camera_frame, compute_image_signature, save_worker_photo
from sensor_sim import generate_reading
from spray_engine import WIND_SAFETY_LIMIT_KMH, build_precision_mission
from voice_engine import parse_voice_command

BASE_DIR = Path(__file__).parent
ANNOTATED_DIR = BASE_DIR / "static" / "annotated"
WORKERS_DIR = BASE_DIR / "static" / "workers"
SECURITY_DIR = BASE_DIR / "static" / "security"
ANNOTATED_DIR.mkdir(parents=True, exist_ok=True)
WORKERS_DIR.mkdir(parents=True, exist_ok=True)
SECURITY_DIR.mkdir(parents=True, exist_ok=True)
AI_SERVICE_URL = os.getenv("AI_SERVICE_URL", "http://localhost:8001")


@asynccontextmanager
async def lifespan(_app: FastAPI):
    init_db()
    seed_database(force=False)
    yield


app = FastAPI(
    title="SantraSense AI Backend",
    description="Precision monitoring, GIS zoning & human-in-the-loop spraying API for Nagpur/Vidarbha orange orchards.",
    version="1.0.0",
    lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.mount("/static", StaticFiles(directory=str(BASE_DIR / "static")), name="static")


class SimulateSensorRequest(BaseModel):
    scenario: Literal["normal", "drought", "high_wind", "pest_risk"] = "normal"
    zone_id: str = "Z-B2"


class GenerateMissionRequest(BaseModel):
    target_zone_ids: list[str] | None = None


class ApproveMissionRequest(BaseModel):
    approved_by: str = "Orchard Owner / Operator"
    decision: Literal["approve", "reject", "rescout"]
    note: str = ""


class DailyCheckRequest(BaseModel):
    zone_id: str = "Z-B2"
    leaf_condition: Literal["green", "yellow", "spotted"]
    fruit_drop: Literal["none", "low", "medium", "high"]
    soil_feel: Literal["moist", "normal", "dry"]
    note: str = ""


class VoiceCommandRequest(BaseModel):
    transcript: str
    lang: Literal["en", "hi", "mr"] = "en"


class ToggleDeviceRequest(BaseModel):
    status: Literal["ON", "OFF"] | None = None
    updated_by: str = "manual_ui"


def _row_to_zone(row) -> dict:
    return {
        "zone_id": row["zone_id"],
        "name": row["name"],
        "block_label": row["block_label"],
        "area_acres": row["area_acres"],
        "tree_count": row["tree_count"],
        "status": row["status"],
        "health_score": row["health_score"],
        "dominant_issue": row["dominant_issue"],
        "confidence": row["confidence"],
        "moisture_pct": row["moisture_pct"],
        "ripe_fruit_pct": row["ripe_fruit_pct"],
        "unripe_fruit_pct": row["unripe_fruit_pct"],
        "polygon": json.loads(row["polygon_json"]),
        "center": [row["center_lat"], row["center_lng"]],
        "recommended_action": row["recommended_action_en"],
        "recommended_action_en": row["recommended_action_en"],
        "recommended_action_mr": row["recommended_action_mr"],
        "recommended_action_hi": row["recommended_action_hi"],
        "last_inspected": row["last_inspected"],
    }


def _row_to_mission(row) -> dict:
    return {
        "mission_id": row["mission_id"],
        "created_at": row["created_at"],
        "status": row["status"],
        "target_zones": json.loads(row["target_zones_json"]),
        "total_orchard_acres": row["total_orchard_acres"],
        "targeted_spray_acres": row["targeted_spray_acres"],
        "chemical_saved_pct": row["chemical_saved_pct"],
        "water_saved_liters": row["water_saved_liters"],
        "cost_saved_inr": row["cost_saved_inr"],
        "estimated_flight_min": row["estimated_flight_min"],
        "wind_speed_kmh": row["wind_speed_kmh"],
        "safety_check": row["safety_check"],
        "spray_polygons": json.loads(row["spray_polygons_json"]),
        "waypoints": json.loads(row["waypoints_json"]),
        "approved_by": row["approved_by"],
        "decision_note": row["decision_note"],
        "decided_at": row["decided_at"],
    }


def _latest_wind_kmh(conn) -> float:
    row = conn.execute(
        "SELECT wind_speed_kmh FROM sensor_readings ORDER BY id DESC LIMIT 1"
    ).fetchone()
    return float(row["wind_speed_kmh"]) if row else 8.8


@app.get("/api/health")
def health():
    return {"status": "ok", "service": "santrasense-backend", "time": now_iso()}


@app.post("/api/demo/reset")
def reset_demo():
    seed_database(force=True)
    return {"status": "reset_complete", "time": now_iso()}


@app.get("/api/orchard/zones")
def get_orchard_zones():
    conn = get_conn()
    rows = conn.execute("SELECT * FROM zones ORDER BY zone_id").fetchall()
    conn.close()
    return {
        "orchard_name": ORCHARD_NAME,
        "center": ORCHARD_CENTER,
        "total_acres": sum(float(r["area_acres"]) for r in rows),
        "zones": [_row_to_zone(r) for r in rows],
    }


@app.get("/api/orchard/trees")
def get_orchard_trees(zone_id: str | None = None):
    conn = get_conn()
    if zone_id:
        rows = conn.execute("SELECT * FROM trees WHERE zone_id = ? ORDER BY tree_id", (zone_id,)).fetchall()
    else:
        rows = conn.execute("SELECT * FROM trees ORDER BY tree_id").fetchall()
    conn.close()
    return {"trees": [dict(r) for r in rows]}


@app.get("/api/sensors/latest")
def get_sensors_latest(limit: int = 16):
    conn = get_conn()
    rows = conn.execute(
        "SELECT * FROM sensor_readings ORDER BY id DESC LIMIT ?",
        (max(1, min(limit, 60)),),
    ).fetchall()
    conn.close()
    history = [dict(r) for r in reversed(rows)]
    latest = history[-1] if history else generate_reading("normal")
    return {
        "latest": latest,
        "wind_safety_limit_kmh": WIND_SAFETY_LIMIT_KMH,
        "history": history,
    }


@app.post("/api/sensors/simulate")
def simulate_sensor(payload: SimulateSensorRequest):
    reading = generate_reading(payload.scenario, payload.zone_id)
    conn = get_conn()
    conn.execute(
        """
        INSERT INTO sensor_readings (
            recorded_at, zone_id, moisture_pct, canopy_temp_c,
            humidity_pct, wind_speed_kmh, scenario
        ) VALUES (?, ?, ?, ?, ?, ?, ?)
        """,
        (
            reading["recorded_at"],
            reading["zone_id"],
            reading["moisture_pct"],
            reading["canopy_temp_c"],
            reading["humidity_pct"],
            reading["wind_speed_kmh"],
            reading["scenario"],
        ),
    )

    if payload.scenario == "drought":
        conn.execute(
            "UPDATE zones SET moisture_pct = ?, status = 'watch', health_score = MIN(health_score, 62), dominant_issue = 'Water Stress (Severe)' WHERE zone_id = ?",
            (reading["moisture_pct"], payload.zone_id),
        )
        conn.execute(
            """
            INSERT INTO alerts (created_at, zone_id, severity, category, title, message_en, message_mr, message_hi, confidence, status)
            VALUES (?, ?, 'critical', 'water_stress', ?, ?, ?, ?, 0.93, 'open')
            """,
            (
                now_iso(),
                payload.zone_id,
                f"Drought spike in {payload.zone_id} ({reading['moisture_pct']}% moisture)",
                "Immediate drip irrigation recommended. Do not spray pesticides under high heat stress.",
                f"झोन {payload.zone_id} मध्ये ओलावा खूप कमी झाला ({reading['moisture_pct']}%). तात्काळ ठिबक सिंचन सुरू करा.",
                f"ज़ोन {payload.zone_id} में नमी बहुत कम हो गई ({reading['moisture_pct']}%)। तुरंत ड्रिप सिंचाई शुरू करें।",
            ),
        )
    elif payload.scenario == "high_wind":
        conn.execute(
            """
            INSERT INTO alerts (created_at, zone_id, severity, category, title, message_en, message_mr, message_hi, confidence, status)
            VALUES (?, ?, 'warning', 'safety', ?, ?, ?, ?, 0.99, 'open')
            """,
            (
                now_iso(),
                payload.zone_id,
                f"High wind safety lock ({reading['wind_speed_kmh']} km/h)",
                "Drone spraying automatically locked above 15 km/h to prevent chemical drift.",
                f"वारा {reading['wind_speed_kmh']} किमी/तास आहे. औषध उडू नये म्हणून ड्रोन फवारणी लॉक केली आहे.",
                f"हवा {reading['wind_speed_kmh']} किमी/घंटा है। दवा के बहाव को रोकने हेतु ड्रोन छिड़काव लॉक किया गया है।",
            ),
        )
    elif payload.scenario == "pest_risk":
        conn.execute(
            """
            INSERT INTO alerts (created_at, zone_id, severity, category, title, message_en, message_mr, message_hi, confidence, status)
            VALUES (?, ?, 'warning', 'pest', ?, ?, ?, ?, 0.87, 'open')
            """,
            (
                now_iso(),
                payload.zone_id,
                f"High humidity ({reading['humidity_pct']}%) — Psylla / Canker alert",
                "Favorable conditions for Citrus Psylla and fungal flare-ups. Schedule drone scouting pass.",
                f"वाढती आर्द्रता ({reading['humidity_pct']}%) — सायला व कॅन्करचा धोका. ड्रोन तपासणी करा.",
                f"अधिक नमी ({reading['humidity_pct']}%) — साइला और कैंकर का खतरा। ड्रोन निगरानी करें।",
            ),
        )

    conn.commit()
    conn.close()
    return {"reading": reading, "wind_safety_limit_kmh": WIND_SAFETY_LIMIT_KMH}


@app.post("/api/ai/analyze")
async def analyze_upload(zone_id: str = Form("Z-B2"), file: UploadFile = File(...)):
    started = time.perf_counter()
    raw_bytes = await file.read()
    if not raw_bytes:
        raise HTTPException(status_code=400, detail="Uploaded file is empty.")

    result = None
    # Try optional standalone AI microservice (Member 2's YOLOv8 service) first
    try:
        async with httpx.AsyncClient(timeout=4.0) as client:
            resp = await client.post(
                f"{AI_SERVICE_URL}/predict",
                files={"file": (file.filename or "upload.jpg", raw_bytes, file.content_type or "image/jpeg")},
            )
            if resp.status_code == 200:
                ai_json = resp.json()
                annotated_bytes = None
                if ai_json.get("annotated_image_b64"):
                    import base64

                    annotated_bytes = base64.b64decode(ai_json["annotated_image_b64"])
                out_name = f"ai_{int(time.time()*1000)}.jpg"
                if annotated_bytes:
                    (ANNOTATED_DIR / out_name).write_bytes(annotated_bytes)
                    ai_json["annotated_filename"] = out_name
                    result = ai_json
    except Exception:
        result = None

    if result is None:
        result = analyze_image_bytes(raw_bytes, file.filename or "upload.jpg", ANNOTATED_DIR)
    else:
        result = enrich_with_organic_care(result["detected_issue"], result)

    annotated_url = f"/static/annotated/{result['annotated_filename']}"
    ts = now_iso()
    conn = get_conn()
    conn.execute(
        """
        INSERT INTO detections (
            created_at, zone_id, filename, detected_issue, category, stage, severity,
            confidence, needs_manual_scouting, harvest_ready, unripe,
            annotated_image_url, recommendation_en, recommendation_mr, recommendation_hi,
            organic_json, model_source
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        """,
        (
            ts,
            zone_id,
            file.filename or "upload.jpg",
            result["detected_issue"],
            result["category"],
            result.get("stage", "early_care"),
            result["severity"],
            result["confidence"],
            1 if result["needs_manual_scouting"] else 0,
            result["fruit_counts"]["harvest_ready"],
            result["fruit_counts"]["unripe"],
            annotated_url,
            result["recommendation_en"],
            result["recommendation_mr"],
            result["recommendation_hi"],
            json.dumps(result.get("organic_treatments", [])),
            result["model_source"],
        ),
    )

    new_status = "healthy"
    new_health = 90
    if result["severity"] == "high":
        new_status = "critical"
        new_health = 39
    elif result["severity"] == "medium":
        new_status = "watch"
        new_health = 66

    conn.execute(
        """
        UPDATE zones
        SET status = ?, health_score = ?, dominant_issue = ?, confidence = ?,
            recommended_action_en = ?, recommended_action_mr = ?, recommended_action_hi = ?,
            last_inspected = ?
        WHERE zone_id = ?
        """,
        (
            new_status,
            new_health,
            result["detected_issue"],
            result["confidence"],
            result["recommendation_en"],
            result["recommendation_mr"],
            result["recommendation_hi"],
            ts,
            zone_id,
        ),
    )

    if new_status != "healthy":
        conn.execute(
            """
            INSERT INTO alerts (created_at, zone_id, severity, category, title, message_en, message_mr, message_hi, confidence, status)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'open')
            """,
            (
                ts,
                zone_id,
                "critical" if new_status == "critical" else "warning",
                result["category"],
                f"AI detected {result['detected_issue']} in {zone_id}",
                result["recommendation_en"],
                result["recommendation_mr"],
                result["recommendation_hi"],
                result["confidence"],
            ),
        )

    conn.commit()
    conn.close()

    elapsed_ms = round((time.perf_counter() - started) * 1000)
    return {
        "zone_id": zone_id,
        "detected_issue": result["detected_issue"],
        "category": result["category"],
        "stage": result.get("stage", "early_care"),
        "severity": result["severity"],
        "confidence": result["confidence"],
        "needs_manual_scouting": result["needs_manual_scouting"],
        "fruit_counts": result["fruit_counts"],
        "annotated_image_url": annotated_url,
        "recommendation_en": result["recommendation_en"],
        "recommendation_mr": result["recommendation_mr"],
        "recommendation_hi": result["recommendation_hi"],
        "early_care_en": result.get("early_care_en", ""),
        "early_care_mr": result.get("early_care_mr", ""),
        "early_care_hi": result.get("early_care_hi", ""),
        "organic_treatments": result.get("organic_treatments", []),
        "safety_disclaimer_en": result.get("safety_disclaimer_en", SAFETY_DISCLAIMER_EN),
        "safety_disclaimer_mr": result.get("safety_disclaimer_mr", SAFETY_DISCLAIMER_MR),
        "safety_disclaimer_hi": result.get("safety_disclaimer_hi", SAFETY_DISCLAIMER_HI),
        "model_source": result["model_source"],
        "response_time_ms": elapsed_ms,
    }


@app.get("/api/missions")
def list_missions():
    conn = get_conn()
    rows = conn.execute("SELECT * FROM missions ORDER BY created_at DESC").fetchall()
    conn.close()
    return {"missions": [_row_to_mission(r) for r in rows]}


@app.post("/api/missions/generate")
def generate_mission(payload: GenerateMissionRequest):
    conn = get_conn()
    all_rows = conn.execute("SELECT * FROM zones ORDER BY zone_id").fetchall()
    all_zones = [_row_to_zone(r) for r in all_rows]
    total_acres = sum(z["area_acres"] for z in all_zones)

    if payload.target_zone_ids:
        targets = [z for z in all_zones if z["zone_id"] in payload.target_zone_ids]
    else:
        targets = [z for z in all_zones if z["status"] == "critical"]
        if not targets:
            targets = [z for z in all_zones if z["status"] == "watch" and z["confidence"] >= 0.70]

    if not targets:
        conn.close()
        raise HTTPException(
            status_code=400,
            detail="No critical/high-confidence zones currently require targeted spraying.",
        )

    wind_kmh = _latest_wind_kmh(conn)
    plan = build_precision_mission(targets, total_acres, wind_kmh)

    count = conn.execute("SELECT COUNT(*) FROM missions").fetchone()[0] + 1
    mission_id = f"MSN-2026-{count:03d}"
    ts = now_iso()

    conn.execute(
        """
        INSERT INTO missions (
            mission_id, created_at, status, target_zones_json,
            total_orchard_acres, targeted_spray_acres, chemical_saved_pct,
            water_saved_liters, cost_saved_inr, estimated_flight_min,
            wind_speed_kmh, safety_check, spray_polygons_json, waypoints_json
        ) VALUES (?, ?, 'pending_approval', ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        """,
        (
            mission_id,
            ts,
            json.dumps(plan["target_zones"]),
            plan["total_orchard_acres"],
            plan["targeted_spray_acres"],
            plan["chemical_saved_pct"],
            plan["water_saved_liters"],
            plan["cost_saved_inr"],
            plan["estimated_flight_min"],
            plan["wind_speed_kmh"],
            plan["safety_check"],
            json.dumps(plan["spray_polygons"]),
            json.dumps(plan["waypoints"]),
        ),
    )
    conn.commit()
    row = conn.execute("SELECT * FROM missions WHERE mission_id = ?", (mission_id,)).fetchone()
    conn.close()
    return _row_to_mission(row)


@app.post("/api/missions/{mission_id}/approve")
def approve_mission(mission_id: str, payload: ApproveMissionRequest):
    conn = get_conn()
    row = conn.execute("SELECT * FROM missions WHERE mission_id = ?", (mission_id,)).fetchone()
    if not row:
        conn.close()
        raise HTTPException(status_code=404, detail="Mission not found.")

    wind_kmh = _latest_wind_kmh(conn)
    if payload.decision == "approve" and wind_kmh > WIND_SAFETY_LIMIT_KMH:
        conn.close()
        raise HTTPException(
            status_code=409,
            detail=f"Safety Lock: Wind speed is {wind_kmh} km/h (limit {WIND_SAFETY_LIMIT_KMH} km/h). Reschedule spray to avoid chemical drift.",
        )

    status_map = {
        "approve": "approved_dispatched",
        "reject": "rejected",
        "rescout": "manual_scouting_requested",
    }
    new_status = status_map[payload.decision]
    ts = now_iso()
    conn.execute(
        """
        UPDATE missions
        SET status = ?, approved_by = ?, decision_note = ?, decided_at = ?,
            wind_speed_kmh = ?, safety_check = ?
        WHERE mission_id = ?
        """,
        (
            new_status,
            payload.approved_by,
            payload.note or f"Operator chose: {payload.decision}",
            ts,
            wind_kmh,
            "PASS" if wind_kmh <= WIND_SAFETY_LIMIT_KMH else "BLOCKED_HIGH_WIND",
            mission_id,
        ),
    )
    conn.commit()
    updated = conn.execute("SELECT * FROM missions WHERE mission_id = ?", (mission_id,)).fetchone()
    conn.close()
    return _row_to_mission(updated)


@app.get("/api/alerts")
def get_alerts(limit: int = 12):
    conn = get_conn()
    rows = conn.execute("SELECT * FROM alerts ORDER BY id DESC LIMIT ?", (limit,)).fetchall()
    conn.close()
    return {"alerts": [dict(r) for r in rows]}


@app.get("/api/metrics/summary")
def get_metrics_summary():
    conn = get_conn()
    zones = conn.execute("SELECT * FROM zones").fetchall()
    trees = conn.execute("SELECT ripe_count, unripe_count, status FROM trees").fetchall()
    open_alerts = conn.execute("SELECT COUNT(*) FROM alerts WHERE status = 'open'").fetchone()[0]
    pending_missions = conn.execute("SELECT COUNT(*) FROM missions WHERE status = 'pending_approval'").fetchone()[0]
    last_mission = conn.execute("SELECT * FROM missions ORDER BY created_at DESC LIMIT 1").fetchone()
    wind = _latest_wind_kmh(conn)
    conn.close()

    total_acres = sum(float(z["area_acres"]) for z in zones)
    critical_zones = sum(1 for z in zones if z["status"] == "critical")
    watch_zones = sum(1 for z in zones if z["status"] == "watch")
    avg_health = round(sum(int(z["health_score"]) for z in zones) / max(len(zones), 1), 1)
    total_ripe = sum(int(t["ripe_count"]) for t in trees)
    total_unripe = sum(int(t["unripe_count"]) for t in trees)
    ripe_ratio = round(total_ripe / max(total_ripe + total_unripe, 1) * 100, 1)

    return {
        "total_acres": total_acres,
        "total_zones": len(zones),
        "critical_zones": critical_zones,
        "watch_zones": watch_zones,
        "avg_health_score": avg_health,
        "open_alerts": open_alerts,
        "pending_missions": pending_missions,
        "sample_ripe_fruits": total_ripe,
        "sample_unripe_fruits": total_unripe,
        "harvest_ready_pct": ripe_ratio,
        "current_wind_kmh": wind,
        "wind_safe_to_spray": wind <= WIND_SAFETY_LIMIT_KMH,
        "projected_chemical_saved_pct": float(last_mission["chemical_saved_pct"]) if last_mission else 78.0,
        "projected_water_saved_l": int(last_mission["water_saved_liters"]) if last_mission else 3559,
        "projected_cost_saved_inr": int(last_mission["cost_saved_inr"]) if last_mission else 15770,
        "scouting_time_reduction_pct": 85.0,
        "area_coverage_acres_per_hr": 18.0,
    }


@app.get("/api/organic/guide")
def get_organic_guide():
    items = []
    for name, info in ORGANIC_CATALOG.items():
        items.append(
            {
                "issue": name,
                "category": info["category"],
                "stage": info["stage"],
                "severity": info["severity"],
                "rec_en": info["rec_en"],
                "rec_mr": info["rec_mr"],
                "rec_hi": info["rec_hi"],
                "early_care_en": info["early_care_en"],
                "early_care_mr": info["early_care_mr"],
                "early_care_hi": info["early_care_hi"],
                "organic_treatments": info["organic_treatments"],
            }
        )
    return {
        "disclaimer_en": SAFETY_DISCLAIMER_EN,
        "disclaimer_mr": SAFETY_DISCLAIMER_MR,
        "disclaimer_hi": SAFETY_DISCLAIMER_HI,
        "items": items,
    }


@app.get("/api/monitoring/daily")
def get_daily_checks(zone_id: str | None = None, limit: int = 30):
    conn = get_conn()
    if zone_id:
        rows = conn.execute(
            "SELECT * FROM daily_checks WHERE zone_id = ? ORDER BY id DESC LIMIT ?",
            (zone_id, max(1, min(limit, 90))),
        ).fetchall()
    else:
        rows = conn.execute(
            "SELECT * FROM daily_checks ORDER BY id DESC LIMIT ?",
            (max(1, min(limit, 90)),),
        ).fetchall()
    conn.close()
    checks = [dict(r) for r in rows]
    today_str = datetime.now(IST).strftime("%Y-%m-%d")
    today_count = sum(1 for c in checks if c["check_date"] == today_str)
    distinct_days = len({c["check_date"] for c in checks})
    return {
        "today_checks": today_count,
        "streak_days": distinct_days,
        "checks": checks,
    }


@app.post("/api/monitoring/daily")
def create_daily_check(payload: DailyCheckRequest):
    score = 92
    if payload.leaf_condition == "yellow":
        score -= 22
    elif payload.leaf_condition == "spotted":
        score -= 36
    if payload.fruit_drop == "low":
        score -= 6
    elif payload.fruit_drop == "medium":
        score -= 14
    elif payload.fruit_drop == "high":
        score -= 24
    if payload.soil_feel == "dry":
        score -= 14
    elif payload.soil_feel == "normal":
        score -= 3
    score = max(25, min(98, score))

    if score >= 78:
        status = "healthy"
        issue = "Healthy Citrus Canopy"
    elif score >= 52:
        status = "watch"
        issue = (
            "Citrus Canker (Early)"
            if payload.leaf_condition == "spotted"
            else "Nutrient Chlorosis / Early Stress"
        )
    else:
        status = "critical"
        issue = "Citrus Canker" if payload.leaf_condition == "spotted" else "Phytophthora Gummosis / Root Rot Risk"

    profile = ORGANIC_CATALOG[issue]
    first_tx = profile["organic_treatments"][0]
    tip_en = f"{first_tx['name']} ({first_tx['dosage']}). {first_tx['steps_en']}"
    tip_mr = f"{first_tx['name']} ({first_tx['dosage']}). {first_tx['steps_mr']}"
    tip_hi = f"{first_tx['name']} ({first_tx['dosage']}). {first_tx['steps_hi']}"

    dt = datetime.now(IST)
    check_date = dt.strftime("%Y-%m-%d")
    rec_time = dt.strftime("%H:%M:%S")
    conn = get_conn()
    cur = conn.execute(
        """
        INSERT INTO daily_checks (
            check_date, recorded_at, zone_id, leaf_condition, fruit_drop, soil_feel,
            health_score, status, suggested_issue, organic_tip_en, organic_tip_mr, organic_tip_hi, note
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        """,
        (
            check_date,
            rec_time,
            payload.zone_id,
            payload.leaf_condition,
            payload.fruit_drop,
            payload.soil_feel,
            score,
            status,
            issue,
            tip_en,
            tip_mr,
            tip_hi,
            payload.note.strip(),
        ),
    )
    new_id = cur.lastrowid

    conn.execute(
        "UPDATE zones SET status = ?, health_score = ?, dominant_issue = ?, last_inspected = ? WHERE zone_id = ?",
        (status, score, issue, dt.strftime("%Y-%m-%d %H:%M:%S"), payload.zone_id),
    )

    if status in ("watch", "critical"):
        conn.execute(
            """
            INSERT INTO alerts (created_at, zone_id, severity, category, title, message_en, message_mr, message_hi, confidence, status)
            VALUES (?, ?, ?, 'daily_check', ?, ?, ?, ?, 0.85, 'open')
            """,
            (
                dt.strftime("%Y-%m-%d %H:%M:%S"),
                payload.zone_id,
                "critical" if status == "critical" else "warning",
                f"Daily check flagged {issue} in {payload.zone_id}",
                tip_en,
                tip_mr,
                tip_hi,
            ),
        )

    conn.commit()
    row = conn.execute("SELECT * FROM daily_checks WHERE id = ?", (new_id,)).fetchone()
    conn.close()
    return {
        "check": dict(row),
        "organic_treatments": profile["organic_treatments"],
        "early_care_en": profile["early_care_en"],
        "early_care_mr": profile["early_care_mr"],
        "early_care_hi": profile["early_care_hi"],
    }


@app.get("/api/monitoring/realtime")
def get_realtime_status():
    conn = get_conn()
    sensor_row = conn.execute("SELECT * FROM sensor_readings ORDER BY id DESC LIMIT 1").fetchone()
    today_str = datetime.now(IST).strftime("%Y-%m-%d")
    today_checks = conn.execute(
        "SELECT COUNT(*) FROM daily_checks WHERE check_date = ?", (today_str,)
    ).fetchone()[0]
    streak_days = conn.execute("SELECT COUNT(DISTINCT check_date) FROM daily_checks").fetchone()[0]
    open_alerts = conn.execute("SELECT COUNT(*) FROM alerts WHERE status = 'open'").fetchone()[0]
    critical_zones = conn.execute("SELECT COUNT(*) FROM zones WHERE status = 'critical'").fetchone()[0]
    recent_scans = conn.execute("SELECT COUNT(*) FROM detections").fetchone()[0]
    devices_on = conn.execute("SELECT COUNT(*) FROM orchard_devices WHERE status = 'ON'").fetchone()[0]
    workers_count = conn.execute("SELECT COUNT(*) FROM authorized_workers WHERE active = 1").fetchone()[0]
    unknown_events = conn.execute("SELECT COUNT(*) FROM camera_events WHERE person_status = 'unknown'").fetchone()[0]
    conn.close()

    wind = float(sensor_row["wind_speed_kmh"]) if sensor_row else 8.8
    return {
        "updated_at": now_iso(),
        "sensor": dict(sensor_row) if sensor_row else generate_reading("normal"),
        "wind_safe_to_spray": wind <= WIND_SAFETY_LIMIT_KMH,
        "wind_safety_limit_kmh": WIND_SAFETY_LIMIT_KMH,
        "today_checks": int(today_checks),
        "streak_days": int(streak_days),
        "open_alerts": int(open_alerts),
        "critical_zones": int(critical_zones),
        "total_ai_scans": int(recent_scans),
        "active_devices_on": int(devices_on),
        "authorized_workers_count": int(workers_count),
        "unknown_person_events": int(unknown_events),
    }


def _row_to_worker(row) -> dict:
    return {
        "worker_id": row["worker_id"],
        "name": row["name"],
        "role": row["role"],
        "zone_access": row["zone_access"],
        "phone": row["phone"],
        "photo_url": row["photo_url"],
        "active": bool(row["active"]),
        "added_at": row["added_at"],
    }


@app.get("/api/devices/status")
def get_devices_status():
    conn = get_conn()
    devices = [dict(r) for r in conn.execute("SELECT * FROM orchard_devices ORDER BY device_id").fetchall()]
    logs = [dict(r) for r in conn.execute("SELECT * FROM voice_command_logs ORDER BY id DESC LIMIT 12").fetchall()]
    conn.close()
    return {"devices": devices, "logs": logs}


@app.post("/api/devices/{device_id}/toggle")
def toggle_device(device_id: str, payload: ToggleDeviceRequest):
    conn = get_conn()
    row = conn.execute("SELECT * FROM orchard_devices WHERE device_id = ?", (device_id,)).fetchone()
    if not row:
        conn.close()
        raise HTTPException(status_code=404, detail="Device not found.")
    new_state = payload.status if payload.status else ("OFF" if row["status"] == "ON" else "ON")
    ts = now_iso()
    conn.execute(
        "UPDATE orchard_devices SET status = ?, last_updated = ?, updated_by = ? WHERE device_id = ?",
        (new_state, ts, payload.updated_by, device_id),
    )
    conn.commit()
    updated = dict(conn.execute("SELECT * FROM orchard_devices WHERE device_id = ?", (device_id,)).fetchone())
    conn.close()
    return {"device": updated}


@app.post("/api/voice/command")
def execute_voice_command(payload: VoiceCommandRequest):
    conn = get_conn()
    devices = [dict(r) for r in conn.execute("SELECT * FROM orchard_devices ORDER BY device_id").fetchall()]
    sensor_row = conn.execute("SELECT wind_speed_kmh, moisture_pct FROM sensor_readings ORDER BY id DESC LIMIT 1").fetchone()
    wind_kmh = float(sensor_row["wind_speed_kmh"]) if sensor_row else 8.8
    moisture_pct = float(sensor_row["moisture_pct"]) if sensor_row else 44.5

    parsed = parse_voice_command(
        payload.transcript,
        payload.lang,
        wind_kmh=wind_kmh,
        wind_limit_kmh=WIND_SAFETY_LIMIT_KMH,
        moisture_pct=moisture_pct,
        devices=devices,
    )

    ts = now_iso()
    if parsed["action"] == "STOP_ALL":
        conn.execute(
            "UPDATE orchard_devices SET status = 'OFF', last_updated = ?, updated_by = 'voice_emergency'",
            (ts,),
        )
    elif parsed["device_id"] and parsed["new_state"] in ("ON", "OFF"):
        conn.execute(
            "UPDATE orchard_devices SET status = ?, last_updated = ?, updated_by = ? WHERE device_id = ?",
            (parsed["new_state"], ts, f"voice_{payload.lang}", parsed["device_id"]),
        )

    conn.execute(
        """
        INSERT INTO voice_command_logs (
            created_at, language, transcript, intent, device_id, new_state,
            response_en, response_mr, response_hi, confidence
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        """,
        (
            ts,
            payload.lang,
            payload.transcript.strip(),
            parsed["intent"],
            parsed["device_id"],
            parsed["new_state"],
            parsed["response_en"],
            parsed["response_mr"],
            parsed["response_hi"],
            parsed["confidence"],
        ),
    )
    conn.commit()
    updated_devices = [dict(r) for r in conn.execute("SELECT * FROM orchard_devices ORDER BY device_id").fetchall()]
    latest_log = dict(conn.execute("SELECT * FROM voice_command_logs ORDER BY id DESC LIMIT 1").fetchone())
    conn.close()

    return {
        "result": parsed,
        "log": latest_log,
        "devices": updated_devices,
    }


@app.get("/api/security/workers")
def list_authorized_workers():
    conn = get_conn()
    workers = [
        _row_to_worker(r)
        for r in conn.execute("SELECT * FROM authorized_workers ORDER BY added_at DESC, worker_id ASC").fetchall()
    ]
    events = [dict(r) for r in conn.execute("SELECT * FROM camera_events ORDER BY id DESC LIMIT 15").fetchall()]
    conn.close()
    return {"workers": workers, "events": events}


@app.post("/api/security/workers")
async def add_authorized_worker(
    name: str = Form(...),
    role: str = Form("Farm Worker"),
    zone_access: str = Form("ALL"),
    phone: str = Form(""),
    file: UploadFile = File(...),
):
    raw_bytes = await file.read()
    if not raw_bytes:
        raise HTTPException(status_code=400, detail="Worker photo is required.")
    clean_name = name.strip()
    if not clean_name:
        raise HTTPException(status_code=400, detail="Worker name is required.")

    try:
        sig = compute_image_signature(raw_bytes)
    except Exception:
        raise HTTPException(status_code=400, detail="Could not read uploaded image file.")

    conn = get_conn()
    count = conn.execute("SELECT COUNT(*) FROM authorized_workers").fetchone()[0] + 1
    worker_id = f"WRK-{count:03d}"
    while conn.execute("SELECT 1 FROM authorized_workers WHERE worker_id = ?", (worker_id,)).fetchone():
        count += 1
        worker_id = f"WRK-{count:03d}"

    photo_filename = save_worker_photo(raw_bytes, WORKERS_DIR, worker_id)
    photo_url = f"/static/workers/{photo_filename}"
    ts = now_iso()

    conn.execute(
        """
        INSERT INTO authorized_workers (
            worker_id, name, role, zone_access, phone, photo_url, signature_json, active, added_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, 1, ?)
        """,
        (worker_id, clean_name, role.strip() or "Farm Worker", zone_access.strip() or "ALL", phone.strip(), photo_url, json.dumps(sig), ts),
    )
    conn.commit()
    row = conn.execute("SELECT * FROM authorized_workers WHERE worker_id = ?", (worker_id,)).fetchone()
    conn.close()
    return {"worker": _row_to_worker(row), "engine": sig.get("engine", "pillow-signature")}


@app.patch("/api/security/workers/{worker_id}/toggle")
def toggle_worker_active(worker_id: str):
    conn = get_conn()
    row = conn.execute("SELECT * FROM authorized_workers WHERE worker_id = ?", (worker_id,)).fetchone()
    if not row:
        conn.close()
        raise HTTPException(status_code=404, detail="Worker not found.")
    new_active = 0 if row["active"] else 1
    conn.execute("UPDATE authorized_workers SET active = ? WHERE worker_id = ?", (new_active, worker_id))
    conn.commit()
    updated = conn.execute("SELECT * FROM authorized_workers WHERE worker_id = ?", (worker_id,)).fetchone()
    conn.close()
    return {"worker": _row_to_worker(updated)}


@app.delete("/api/security/workers/{worker_id}")
def delete_authorized_worker(worker_id: str):
    conn = get_conn()
    cur = conn.execute("DELETE FROM authorized_workers WHERE worker_id = ?", (worker_id,))
    conn.commit()
    conn.close()
    if cur.rowcount == 0:
        raise HTTPException(status_code=404, detail="Worker not found.")
    return {"status": "deleted", "worker_id": worker_id}


@app.post("/api/security/camera/analyze")
async def analyze_security_camera(zone_id: str = Form("Z-A1"), file: UploadFile = File(...)):
    raw_bytes = await file.read()
    if not raw_bytes:
        raise HTTPException(status_code=400, detail="Camera image file is empty.")

    conn = get_conn()
    workers = [dict(r) for r in conn.execute("SELECT * FROM authorized_workers").fetchall()]
    try:
        analysis = analyze_camera_frame(raw_bytes, file.filename or "camera.jpg", workers, SECURITY_DIR)
    except Exception:
        conn.close()
        raise HTTPException(status_code=400, detail="Could not analyze uploaded camera image.")

    snapshot_url = f"/static/security/{analysis['snapshot_filename']}"
    ts = now_iso()
    if analysis["person_status"] == "authorized":
        note = f"Authorized worker {analysis['matched_worker_name']} detected — alert suppressed."
    else:
        note = f"Unknown person detected in {zone_id} — intrusion notification sent."

    cur = conn.execute(
        """
        INSERT INTO camera_events (
            created_at, zone_id, filename, snapshot_url, person_status,
            matched_worker_id, matched_worker_name, confidence, notification_sent, note
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        """,
        (
            ts,
            zone_id,
            file.filename or "camera.jpg",
            snapshot_url,
            analysis["person_status"],
            analysis["matched_worker_id"],
            analysis["matched_worker_name"],
            analysis["confidence"],
            1 if analysis["notification_sent"] else 0,
            note,
        ),
    )
    event_id = cur.lastrowid

    # Smart Notification Rule: ONLY create an alert for unknown persons!
    if analysis["notification_sent"]:
        conn.execute(
            """
            INSERT INTO alerts (created_at, zone_id, severity, category, title, message_en, message_mr, message_hi, confidence, status)
            VALUES (?, ?, 'warning', 'security', ?, ?, ?, ?, ?, 'open')
            """,
            (
                ts,
                zone_id,
                f"Unknown person detected in {zone_id}",
                f"Camera detected an unrecognized person in {zone_id}. Please verify orchard perimeter.",
                f"कॅमेऱ्याला झोन {zone_id} मध्ये अनोळखी व्यक्ती दिसली आहे. कृपया बागेची पाहणी करा.",
                f"कैमरे में ज़ोन {zone_id} में एक अज्ञात व्यक्ति दिखा है। कृपया बाग की जांच करें।",
                analysis["confidence"],
            ),
        )

    conn.commit()
    event_row = dict(conn.execute("SELECT * FROM camera_events WHERE id = ?", (event_id,)).fetchone())
    conn.close()
    return {
        "event": event_row,
        "engine": analysis["engine"],
        "notification_suppressed": not analysis["notification_sent"],
    }
