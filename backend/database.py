import sqlite3
from pathlib import Path

DB_PATH = Path(__file__).parent / "santrasense.db"


def get_conn() -> sqlite3.Connection:
    conn = sqlite3.connect(DB_PATH, check_same_thread=False)
    conn.row_factory = sqlite3.Row
    return conn


def init_db() -> None:
    conn = get_conn()
    cur = conn.cursor()

    cur.executescript(
        """
        CREATE TABLE IF NOT EXISTS zones (
            zone_id TEXT PRIMARY KEY,
            name TEXT NOT NULL,
            block_label TEXT NOT NULL,
            area_acres REAL NOT NULL,
            tree_count INTEGER NOT NULL,
            status TEXT NOT NULL,
            health_score INTEGER NOT NULL,
            dominant_issue TEXT NOT NULL,
            confidence REAL NOT NULL,
            moisture_pct REAL NOT NULL,
            ripe_fruit_pct INTEGER NOT NULL,
            unripe_fruit_pct INTEGER NOT NULL,
            polygon_json TEXT NOT NULL,
            center_lat REAL NOT NULL,
            center_lng REAL NOT NULL,
            recommended_action_en TEXT NOT NULL,
            recommended_action_mr TEXT NOT NULL,
            recommended_action_hi TEXT NOT NULL,
            last_inspected TEXT NOT NULL
        );

        CREATE TABLE IF NOT EXISTS trees (
            tree_id TEXT PRIMARY KEY,
            zone_id TEXT NOT NULL,
            lat REAL NOT NULL,
            lng REAL NOT NULL,
            status TEXT NOT NULL,
            health_score INTEGER NOT NULL,
            issue TEXT NOT NULL,
            confidence REAL NOT NULL,
            ripe_count INTEGER NOT NULL,
            unripe_count INTEGER NOT NULL,
            FOREIGN KEY (zone_id) REFERENCES zones (zone_id)
        );

        CREATE TABLE IF NOT EXISTS sensor_readings (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            recorded_at TEXT NOT NULL,
            zone_id TEXT NOT NULL,
            moisture_pct REAL NOT NULL,
            canopy_temp_c REAL NOT NULL,
            humidity_pct REAL NOT NULL,
            wind_speed_kmh REAL NOT NULL,
            scenario TEXT NOT NULL
        );

        CREATE TABLE IF NOT EXISTS alerts (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            created_at TEXT NOT NULL,
            zone_id TEXT NOT NULL,
            severity TEXT NOT NULL,
            category TEXT NOT NULL,
            title TEXT NOT NULL,
            message_en TEXT NOT NULL,
            message_mr TEXT NOT NULL,
            message_hi TEXT NOT NULL,
            confidence REAL NOT NULL,
            status TEXT NOT NULL DEFAULT 'open'
        );

        CREATE TABLE IF NOT EXISTS detections (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            created_at TEXT NOT NULL,
            zone_id TEXT NOT NULL,
            filename TEXT NOT NULL,
            detected_issue TEXT NOT NULL,
            category TEXT NOT NULL,
            stage TEXT NOT NULL DEFAULT 'early_care',
            severity TEXT NOT NULL,
            confidence REAL NOT NULL,
            needs_manual_scouting INTEGER NOT NULL,
            harvest_ready INTEGER NOT NULL,
            unripe INTEGER NOT NULL,
            annotated_image_url TEXT NOT NULL,
            recommendation_en TEXT NOT NULL,
            recommendation_mr TEXT NOT NULL,
            recommendation_hi TEXT NOT NULL,
            organic_json TEXT NOT NULL DEFAULT '[]',
            model_source TEXT NOT NULL
        );

        CREATE TABLE IF NOT EXISTS daily_checks (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            check_date TEXT NOT NULL,
            recorded_at TEXT NOT NULL,
            zone_id TEXT NOT NULL,
            leaf_condition TEXT NOT NULL,
            fruit_drop TEXT NOT NULL,
            soil_feel TEXT NOT NULL,
            health_score INTEGER NOT NULL,
            status TEXT NOT NULL,
            suggested_issue TEXT NOT NULL,
            organic_tip_en TEXT NOT NULL,
            organic_tip_mr TEXT NOT NULL,
            organic_tip_hi TEXT NOT NULL,
            note TEXT DEFAULT ''
        );

        CREATE TABLE IF NOT EXISTS missions (
            mission_id TEXT PRIMARY KEY,
            created_at TEXT NOT NULL,
            status TEXT NOT NULL,
            target_zones_json TEXT NOT NULL,
            total_orchard_acres REAL NOT NULL,
            targeted_spray_acres REAL NOT NULL,
            chemical_saved_pct REAL NOT NULL,
            water_saved_liters REAL NOT NULL,
            cost_saved_inr INTEGER NOT NULL,
            estimated_flight_min INTEGER NOT NULL,
            wind_speed_kmh REAL NOT NULL,
            safety_check TEXT NOT NULL,
            spray_polygons_json TEXT NOT NULL,
            waypoints_json TEXT NOT NULL,
            approved_by TEXT,
            decision_note TEXT,
            decided_at TEXT
        );

        CREATE TABLE IF NOT EXISTS orchard_devices (
            device_id TEXT PRIMARY KEY,
            name_en TEXT NOT NULL,
            name_mr TEXT NOT NULL,
            name_hi TEXT NOT NULL,
            device_type TEXT NOT NULL,
            zone_id TEXT NOT NULL,
            status TEXT NOT NULL DEFAULT 'OFF',
            last_updated TEXT NOT NULL,
            updated_by TEXT NOT NULL DEFAULT 'system'
        );

        CREATE TABLE IF NOT EXISTS voice_command_logs (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            created_at TEXT NOT NULL,
            language TEXT NOT NULL,
            transcript TEXT NOT NULL,
            intent TEXT NOT NULL,
            device_id TEXT,
            new_state TEXT,
            response_en TEXT NOT NULL,
            response_mr TEXT NOT NULL,
            response_hi TEXT NOT NULL,
            confidence REAL NOT NULL
        );

        CREATE TABLE IF NOT EXISTS authorized_workers (
            worker_id TEXT PRIMARY KEY,
            name TEXT NOT NULL,
            role TEXT NOT NULL,
            zone_access TEXT NOT NULL DEFAULT 'ALL',
            phone TEXT DEFAULT '',
            photo_url TEXT NOT NULL,
            signature_json TEXT NOT NULL,
            active INTEGER NOT NULL DEFAULT 1,
            added_at TEXT NOT NULL
        );

        CREATE TABLE IF NOT EXISTS camera_events (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            created_at TEXT NOT NULL,
            zone_id TEXT NOT NULL,
            filename TEXT NOT NULL,
            snapshot_url TEXT NOT NULL,
            person_status TEXT NOT NULL,
            matched_worker_id TEXT,
            matched_worker_name TEXT,
            confidence REAL NOT NULL,
            notification_sent INTEGER NOT NULL DEFAULT 0,
            note TEXT DEFAULT ''
        );
        """
    )
    # Safe additive migrations for older local SQLite files
    existing_cols = {
        row["name"] for row in cur.execute("PRAGMA table_info(detections)").fetchall()
    }
    if "stage" not in existing_cols:
        cur.execute("ALTER TABLE detections ADD COLUMN stage TEXT NOT NULL DEFAULT 'early_care'")
    if "organic_json" not in existing_cols:
        cur.execute("ALTER TABLE detections ADD COLUMN organic_json TEXT NOT NULL DEFAULT '[]'")

    conn.commit()
    conn.close()
