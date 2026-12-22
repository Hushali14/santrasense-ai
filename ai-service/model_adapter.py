"""Member 2 workspace: drop-in Ultralytics YOLOv8 adapter.

Place your trained citrus weights at `ai-service/models/citrus_best.pt`.
If the file is absent, the service falls back gracefully to the lightweight
heuristic CV analyzer so the hackathon pipeline stays 100% live.
"""

from __future__ import annotations

import io
from pathlib import Path

from PIL import Image, ImageDraw

MODEL_PATH = Path(__file__).parent / "models" / "citrus_best.pt"


def try_load_yolo():
    if not MODEL_PATH.exists():
        return None
    try:
        from ultralytics import YOLO  # type: ignore

        return YOLO(str(MODEL_PATH))
    except Exception:
        return None


def predict_with_yolo(model, raw_bytes: bytes) -> dict:
    img = Image.open(io.BytesIO(raw_bytes)).convert("RGB")
    results = model.predict(img, conf=0.25, verbose=False)[0]
    draw = ImageDraw.Draw(img)

    ripe = 0
    unripe = 0
    issue = "Healthy Citrus Canopy"
    max_conf = 0.88
    severity = "low"
    category = "healthy"

    for box in results.boxes:
        cls_id = int(box.cls[0])
        label = model.names.get(cls_id, f"class_{cls_id}")
        conf = float(box.conf[0])
        x1, y1, x2, y2 = [int(v) for v in box.xyxy[0].tolist()]

        low_lbl = label.lower()
        if "ripe" in low_lbl and "unripe" not in low_lbl:
            ripe += 1
            color = (249, 115, 22)
        elif "unripe" in low_lbl or "green" in low_lbl:
            unripe += 1
            color = (34, 197, 94)
        else:
            issue = label
            max_conf = max(max_conf, conf)
            severity = "high" if conf >= 0.7 else "medium"
            category = "disease"
            color = (239, 68, 68)

        draw.rectangle((x1, y1, x2, y2), outline=color, width=3)
        draw.text((x1 + 4, max(0, y1 - 16)), f"{label} {int(conf*100)}%", fill=color)

    buf = io.BytesIO()
    img.save(buf, format="JPEG", quality=88)
    return {
        "detected_issue": issue,
        "category": category,
        "severity": severity,
        "confidence": round(max_conf, 2),
        "needs_manual_scouting": max_conf < 0.70,
        "fruit_counts": {"harvest_ready": ripe, "unripe": unripe},
        "annotated_bytes": buf.getvalue(),
        "recommendation_en": "Review YOLOv8 detection before approving targeted spray.",
        "recommendation_mr": "लक्षित फवारणी मंजूर करण्यापूर्वी YOLOv8 निष्कर्ष तपासा.",
        "recommendation_hi": "लक्षित छिड़काव से पहले YOLOv8 परिणाम की समीक्षा करें।",
        "model_source": f"yolov8:{MODEL_PATH.name}",
    }
