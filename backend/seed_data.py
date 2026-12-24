import json
from datetime import datetime, timedelta, timezone
from pathlib import Path

from database import get_conn
from security_engine import compute_image_signature, make_demo_worker_avatar


ORCHARD_NAME = "Katol Demo Block A — Nagpur Mandarin (20 Acres)"
ORCHARD_CENTER = [21.2725, 78.5872]
IST = timezone(timedelta(hours=5, minutes=30))
WORKERS_DIR = Path(__file__).parent / "static" / "workers"


def now_iso() -> str:
    return datetime.now(IST).strftime("%Y-%m-%d %H:%M:%S")


def _zone_polygon(lat0: float, lng0: float, dlat: float, dlng: float) -> list[list[float]]:
    return [
        [round(lat0, 6), round(lng0, 6)],
        [round(lat0, 6), round(lng0 + dlng, 6)],
        [round(lat0 - dlat, 6), round(lng0 + dlng, 6)],
        [round(lat0 - dlat, 6), round(lng0, 6)],
    ]


INITIAL_ZONES = [
    {
        "zone_id": "Z-A1",
        "name": "Zone A1 — North West",
        "block_label": "Ambia Bahar",
        "area_acres": 4.0,
        "tree_count": 600,
        "status": "healthy",
        "health_score": 91,
        "dominant_issue": "Healthy Canopy",
        "confidence": 0.94,
        "moisture_pct": 58.2,
        "ripe_fruit_pct": 72,
        "unripe_fruit_pct": 28,
        "polygon": _zone_polygon(21.2738, 78.5852, 0.0012, 0.0018),
        "center_lat": 21.2732,
        "center_lng": 78.5861,
        "recommended_action_en": "No spray required. Monitor fruit maturity for harvest window in 10–14 days.",
        "recommended_action_mr": "फवारणीची गरज नाही. पुढील १०-१४ दिवसांत फळे काढणीसाठी तयार होतील.",
        "recommended_action_hi": "छिड़काव की आवश्यकता नहीं है। 10–14 दिनों में तुड़ाई की तैयारी देखें।",
    },
    {
        "zone_id": "Z-A2",
        "name": "Zone A2 — North East",
        "block_label": "Ambia Bahar",
        "area_acres": 4.0,
        "tree_count": 600,
        "status": "watch",
        "health_score": 68,
        "dominant_issue": "Water Stress (Early)",
        "confidence": 0.84,
        "moisture_pct": 33.6,
        "ripe_fruit_pct": 55,
        "unripe_fruit_pct": 45,
        "polygon": _zone_polygon(21.2738, 78.5872, 0.0012, 0.0018),
        "center_lat": 21.2732,
        "center_lng": 78.5881,
        "recommended_action_en": "Increase drip irrigation cycle by 35% in A2. Re-check moisture after 6 hours.",
        "recommended_action_mr": "झोन A2 मध्ये ठिबक सिंचन ३५% वाढवा. ६ तासांनी ओलावा पुन्हा तपासा.",
        "recommended_action_hi": "ज़ोन A2 में ड्रिप सिंचाई 35% बढ़ाएं। 6 घंटे बाद नमी फिर जांचें।",
    },
    {
        "zone_id": "Z-B1",
        "name": "Zone B1 — Central West",
        "block_label": "Mrig Bahar",
        "area_acres": 4.0,
        "tree_count": 600,
        "status": "healthy",
        "health_score": 88,
        "dominant_issue": "Healthy Canopy",
        "confidence": 0.92,
        "moisture_pct": 54.0,
        "ripe_fruit_pct": 38,
        "unripe_fruit_pct": 62,
        "polygon": _zone_polygon(21.2724, 78.5852, 0.0012, 0.0018),
        "center_lat": 21.2718,
        "center_lng": 78.5861,
        "recommended_action_en": "Healthy vegetative growth. Keep routine drone scouting every 5 days.",
        "recommended_action_mr": "झाडांची वाढ उत्तम आहे. दर ५ दिवसांनी नियमित ड्रोन तपासणी सुरू ठेवा.",
        "recommended_action_hi": "पौधों की वृद्धि अच्छी है। हर 5 दिन में नियमित ड्रोन निगरानी रखें।",
    },
    {
        "zone_id": "Z-B2",
        "name": "Zone B2 — Central East",
        "block_label": "Ambia Bahar",
        "area_acres": 4.0,
        "tree_count": 600,
        "status": "critical",
        "health_score": 41,
        "dominant_issue": "Citrus Canker",
        "confidence": 0.91,
        "moisture_pct": 44.5,
        "ripe_fruit_pct": 64,
        "unripe_fruit_pct": 36,
        "polygon": _zone_polygon(21.2724, 78.5872, 0.0012, 0.0018),
        "center_lat": 21.2718,
        "center_lng": 78.5881,
        "recommended_action_en": "Targeted spot-spray advisory for Zone B2 when wind < 15 km/h. Operator review required.",
        "recommended_action_mr": "वारा १५ किमी/तासापेक्षा कमी असताना झोन B2 मध्येच औषध फवारणी करा. तपासून मंजुरी द्या.",
        "recommended_action_hi": "हवा 15 किमी/घंटा से कम होने पर ज़ोन B2 में ही लक्षित छिड़काव करें। समीक्षा के बाद मंजूरी दें।",
    },
    {
        "zone_id": "Z-C1",
        "name": "Zone C1 — South Block",
        "block_label": "Mrig Bahar",
        "area_acres": 4.0,
        "tree_count": 600,
        "status": "watch",
        "health_score": 71,
        "dominant_issue": "Leaf Miner / Nutrient Chlorosis",
        "confidence": 0.66,
        "moisture_pct": 49.1,
        "ripe_fruit_pct": 32,
        "unripe_fruit_pct": 68,
        "polygon": _zone_polygon(21.2710, 78.5852, 0.0011, 0.0038),
        "center_lat": 21.27045,
        "center_lng": 78.5871,
        "recommended_action_en": "Confidence below 70% — send manual scout before approving any chemical spray.",
        "recommended_action_mr": "अचूकता ७०% पेक्षा कमी आहे — फवारणीपूर्वी प्रत्यक्ष पाहणी करा.",
        "recommended_action_hi": "विश्वसनीयता 70% से कम है — किसी भी छिड़काव से पहले खेत में जांच करें।",
    },
]


def _generate_trees() -> list[dict]:
    trees: list[dict] = []
    for z in INITIAL_ZONES:
        lat_top = z["polygon"][0][0]
        lng_left = z["polygon"][0][1]
        lat_bot = z["polygon"][2][0]
        lng_right = z["polygon"][1][1]
        rows = 3
        cols = 4 if z["zone_id"] != "Z-C1" else 6
        idx = 1
        for r in range(rows):
            for c in range(cols):
                lat = lat_top - ((r + 0.5) / rows) * (lat_top - lat_bot)
                lng = lng_left + ((c + 0.5) / cols) * (lng_right - lng_left)
                is_hotspot = (
                    (z["zone_id"] == "Z-B2" and (r, c) in {(0, 1), (1, 1), (1, 2), (2, 2)})
                    or (z["zone_id"] == "Z-A2" and (r, c) in {(0, 2), (1, 2)})
                    or (z["zone_id"] == "Z-C1" and (r, c) in {(1, 3), (2, 4)})
                )
                if z["zone_id"] == "Z-B2" and is_hotspot:
                    status = "critical"
                    health = 34 + (idx % 12)
                    issue = "Citrus Canker"
                    conf = 0.89 + (idx % 7) * 0.01
                elif is_hotspot:
                    status = "watch"
                    health = 62 + (idx % 10)
                    issue = z["dominant_issue"]
                    conf = 0.65 if z["zone_id"] == "Z-C1" else 0.82
                else:
                    status = "healthy"
                    health = 84 + (idx % 11)
                    issue = "Healthy Canopy"
                    conf = 0.91 + (idx % 6) * 0.01

                ripe = 12 + (idx * 3) % 19
                unripe = 6 + (idx * 5) % 14
                trees.append(
                    {
                        "tree_id": f"{z['zone_id']}-T{idx:02d}",
                        "zone_id": z["zone_id"],
                        "lat": round(lat, 6),
                        "lng": round(lng, 6),
                        "status": status,
                        "health_score": health,
                        "issue": issue,
                        "confidence": round(conf, 2),
                        "ripe_count": ripe,
                        "unripe_count": unripe,
                    }
                )
                idx += 1
    return trees


def seed_database(force: bool = False) -> None:
    conn = get_conn()
    cur = conn.cursor()

    existing = cur.execute("SELECT COUNT(*) FROM zones").fetchone()[0]
    if existing > 0 and not force:
        conn.close()
        return

    if force:
        for table in (
            "trees",
            "zones",
            "sensor_readings",
            "alerts",
            "detections",
            "daily_checks",
            "missions",
            "orchard_devices",
            "voice_command_logs",
            "authorized_workers",
            "camera_events",
        ):
            cur.execute(f"DELETE FROM {table}")

    ts = now_iso()
    for z in INITIAL_ZONES:
        cur.execute(
            """
            INSERT INTO zones (
                zone_id, name, block_label, area_acres, tree_count, status,
                health_score, dominant_issue, confidence, moisture_pct,
                ripe_fruit_pct, unripe_fruit_pct, polygon_json, center_lat, center_lng,
                recommended_action_en, recommended_action_mr, recommended_action_hi, last_inspected
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
            """,
            (
                z["zone_id"],
                z["name"],
                z["block_label"],
                z["area_acres"],
                z["tree_count"],
                z["status"],
                z["health_score"],
                z["dominant_issue"],
                z["confidence"],
                z["moisture_pct"],
                z["ripe_fruit_pct"],
                z["unripe_fruit_pct"],
                json.dumps(z["polygon"]),
                z["center_lat"],
                z["center_lng"],
                z["recommended_action_en"],
                z["recommended_action_mr"],
                z["recommended_action_hi"],
                ts,
            ),
        )

    for t in _generate_trees():
        cur.execute(
            """
            INSERT INTO trees (
                tree_id, zone_id, lat, lng, status, health_score,
                issue, confidence, ripe_count, unripe_count
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
            """,
            (
                t["tree_id"],
                t["zone_id"],
                t["lat"],
                t["lng"],
                t["status"],
                t["health_score"],
                t["issue"],
                t["confidence"],
                t["ripe_count"],
                t["unripe_count"],
            ),
        )

    base_dt = datetime.now(IST)
    for i in range(10, -1, -1):
        rec_ts = (base_dt - timedelta(minutes=i * 3)).strftime("%H:%M:%S")
        cur.execute(
            """
            INSERT INTO sensor_readings (
                recorded_at, zone_id, moisture_pct, canopy_temp_c,
                humidity_pct, wind_speed_kmh, scenario
            ) VALUES (?, ?, ?, ?, ?, ?, ?)
            """,
            (
                rec_ts,
                "Z-B2",
                round(45.2 - (10 - i) * 0.15, 1),
                round(29.1 + (i % 3) * 0.4, 1),
                round(66.0 + (i % 4) * 1.1, 1),
                round(8.2 + (i % 3) * 0.5, 1),
                "normal",
            ),
        )

    starter_alerts = [
        (
            ts,
            "Z-B2",
            "critical",
            "disease",
            "Citrus Canker hotspot detected in Zone B2",
            "4 clustered trees show visible canker lesions (91% confidence). Targeted spot-spray awaiting farmer approval.",
            "झोन B2 मध्ये ४ झाडांवर सिट्रस कॅन्कर आढळला (९१% अचूकता). फवारणीसाठी तुमच्या मंजुरीची प्रतीक्षा आहे.",
            "ज़ोन B2 में 4 पेड़ों पर सिट्रस कैंकर मिला (91% विश्वसनीयता)। लक्षित छिड़काव आपकी मंजूरी का इंतजार कर रहा है।",
            0.91,
            "open",
        ),
        (
            ts,
            "Z-C1",
            "warning",
            "pest",
            "Low-confidence Leaf Miner signal — manual scouting advised",
            "Confidence is 66% (<70% threshold). Safety policy blocks auto-spray recommendation until scout confirms.",
            "अचूकता ६६% आहे (<७०%). फवारणीपूर्वी प्रत्यक्ष शेत पाहणी करण्याची सूचना.",
            "विश्वसनीयता 66% है (<70%)। ऑटो-छिड़काव से पहले खेत में जांच आवश्यक है।",
            0.66,
            "open",
        ),
        (
            ts,
            "Z-A2",
            "warning",
            "water_stress",
            "Soil moisture trending low in Zone A2",
            "Moisture dropped to 33.6%. Increase drip irrigation rather than spraying.",
            "झोन A2 मध्ये जमिनीतील ओलावा ३३.६% वर आला आहे. ठिबक सिंचन वाढवा.",
            "ज़ोन A2 में मिट्टी की नमी 33.6% रह गई है। ड्रिप सिंचाई बढ़ाएं।",
            0.84,
            "open",
        ),
    ]
    cur.executemany(
        """
        INSERT INTO alerts (
            created_at, zone_id, severity, category, title,
            message_en, message_mr, message_hi, confidence, status
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        """,
        starter_alerts,
    )

    # Seed 7 days of daily plant monitoring history for trend chart & farmer streak
    daily_seed = [
        (6, "Z-A1", "green", "none", "moist", 91, "healthy", "Healthy Citrus Canopy",
         "Maintain neem oil preventive mist every 15–20 days.",
         "दर १५-२० दिवसांनी निंबोळी तेलाची प्रतिबंधक फवारणी सुरू ठेवा.",
         "हर 15-20 दिन में नीम तेल का निवारक छिड़काव जारी रखें।", "Morning dew looks normal"),
        (5, "Z-B1", "green", "none", "normal", 88, "healthy", "Healthy Citrus Canopy",
         "Keep dry grass mulching around basin to retain moisture.",
         "ओलावा टिकवण्यासाठी आळ्यात कोरड्या गवताचे आच्छादन ठेवा.",
         "नमी बनाए रखने के लिए सूखी घास की मल्चिंग रखें।", "New flush appearing"),
        (4, "Z-A2", "yellow", "low", "dry", 69, "watch", "Nutrient Chlorosis / Early Stress",
         "Increase drip cycle & apply Jeevamrut / Vermiwash organic tonic.",
         "ठिबक सिंचन वाढवा व जीवामृत / व्हर्मीवॉश द्या.",
         "ड्रिप सिंचाई बढ़ाएं और जीवामृत / वर्मीवॉश दें।", "Top leaves slightly pale"),
        (3, "Z-C1", "spotted", "low", "normal", 71, "watch", "Citrus Leaf Miner (Suspected)",
         "Check underside of curled leaves and apply 4 ml/L neem oil in evening.",
         "गुंडाळलेल्या पानांची खालची बाजू तपासून निंबोळी तेल फवारा.",
         "मुड़ी हुई पत्तियों की जांच कर शाम को नीम तेल छिड़कें।", "2 young shoots curled"),
        (2, "Z-B2", "spotted", "medium", "normal", 56, "watch", "Citrus Canker (Early)",
         "Prune spotted twigs & start NSKE 5% + Pseudomonas fluorescens bio-spray.",
         "डागाळलेल्या फांद्या छाटून NSKE ५% व जैविक फवारणी सुरू करा.",
         "धब्बेदार टहनियां काटकर NSKE 5% व जैविक स्प्रे शुरू करें।", "Brown corky spots noticed"),
        (1, "Z-B2", "spotted", "high", "moist", 43, "critical", "Citrus Canker",
         "Avoid working in wet canopy; approve low-drift targeted spray in Zone B2.",
         "ओल्या झाडांमध्ये काम टाळा; झोन B2 मध्येच लक्षित फवारणी मंजूर करा.",
         "गीले पौधों में काम न करें; ज़ोन B2 में लक्षित स्प्रे मंजूर करें।", "Spots increased after humidity"),
        (0, "Z-A1", "green", "none", "moist", 92, "healthy", "Healthy Citrus Canopy",
         "Good harvest maturity! Keep yellow sticky traps active.",
         "काढणीची स्थिती चांगली! पिवळे चिकट सापळे सुरू ठेवा.",
         "फसल की स्थिति अच्छी! पीले चिपचिपे ट्रैप लगे रहने दें।", "Today's morning walk check"),
    ]
    for days_ago, zid, leaf, drop, soil, score, status, issue, tip_en, tip_mr, tip_hi, note in daily_seed:
        dt = base_dt - timedelta(days=days_ago)
        cur.execute(
            """
            INSERT INTO daily_checks (
                check_date, recorded_at, zone_id, leaf_condition, fruit_drop, soil_feel,
                health_score, status, suggested_issue, organic_tip_en, organic_tip_mr, organic_tip_hi, note
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
            """,
            (
                dt.strftime("%Y-%m-%d"),
                dt.strftime("%H:%M:%S"),
                zid,
                leaf,
                drop,
                soil,
                score,
                status,
                issue,
                tip_en,
                tip_mr,
                tip_hi,
                note,
            ),
        )

    # Seed smart orchard devices controlled by multilingual voice commands
    starter_devices = [
        ("water_pump", "Water Pump (Main Borewell)", "पाण्याचा पंप (मुख्य बोरवेल)", "पानी का पंप (मुख्य बोरवेल)", "pump", "Z-A1", "OFF", ts, "system"),
        ("irrigation_motor", "Irrigation Motor (Drip Header)", "सिंचन मोटर (ठिबक मुख्य)", "सिंचाई मोटर (ड्रिप हेडर)", "motor", "Z-A2", "OFF", ts, "system"),
        ("drip_z_a2", "Zone A2 Drip Valve", "झोन A2 ठिबक व्हॉल्व्ह", "ज़ोन A2 ड्रिप वाल्व", "valve", "Z-A2", "OFF", ts, "system"),
        ("orchard_lights", "Orchard Perimeter Lights", "बाग सुरक्षा दिवे", "बाग की सुरक्षा लाइट्स", "light", "ALL", "OFF", ts, "system"),
    ]
    cur.executemany(
        """
        INSERT INTO orchard_devices (
            device_id, name_en, name_mr, name_hi, device_type, zone_id, status, last_updated, updated_by
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
        """,
        starter_devices,
    )

    # Seed 2 authorized demo workers with lightweight visual signatures
    demo_workers = [
        ("WRK-001", "Ramesh Patil", "Field Supervisor", "ALL", "+91-98220-00101", (6, 95, 70)),
        ("WRK-002", "Sunita Deshmukh", "Spray Operator", "Z-B2", "+91-98220-00202", (15, 76, 129)),
    ]
    for wid, wname, wrole, wzone, wphone, color in demo_workers:
        avatar_name = f"{wid.lower()}_demo.jpg"
        avatar_path = WORKERS_DIR / avatar_name
        img_bytes = make_demo_worker_avatar(avatar_path, wname, wrole, color)
        sig = compute_image_signature(img_bytes)
        cur.execute(
            """
            INSERT INTO authorized_workers (
                worker_id, name, role, zone_access, phone, photo_url, signature_json, active, added_at
            ) VALUES (?, ?, ?, ?, ?, ?, ?, 1, ?)
            """,
            (wid, wname, wrole, wzone, wphone, f"/static/workers/{avatar_name}", json.dumps(sig), ts),
        )

    cur.execute(
        """
        INSERT INTO camera_events (
            created_at, zone_id, filename, snapshot_url, person_status,
            matched_worker_id, matched_worker_name, confidence, notification_sent, note
        ) VALUES (?, 'Z-A1', 'ramesh_morning_entry.jpg', '/static/workers/wrk-001_demo.jpg', 'authorized', 'WRK-001', 'Ramesh Patil', 0.94, 0, 'Authorized worker recognized — notification suppressed.')
        """,
        (ts,),
    )

    conn.commit()
    conn.close()
