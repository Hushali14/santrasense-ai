"""SantraSense AI — Standalone Computer Vision Microservice (Member 2)."""

from __future__ import annotations

import base64
import sys
from pathlib import Path

from fastapi import FastAPI, File, UploadFile
from fastapi.middleware.cors import CORSMiddleware

from model_adapter import predict_with_yolo, try_load_yolo

# Reuse the shared lightweight fallback from backend/
BACKEND_DIR = Path(__file__).resolve().parent.parent / "backend"
if str(BACKEND_DIR) not in sys.path:
    sys.path.append(str(BACKEND_DIR))
from cv_analyzer import analyze_image_bytes  # noqa: E402

TMP_DIR = Path(__file__).parent / "tmp_out"
TMP_DIR.mkdir(parents=True, exist_ok=True)

app = FastAPI(title="SantraSense AI Vision Service", version="1.0.0")
app.add_middleware(CORSMiddleware, allow_origins=["*"], allow_methods=["*"], allow_headers=["*"])

YOLO_MODEL = try_load_yolo()


@app.get("/health")
def health():
    return {"status": "ok", "yolo_loaded": YOLO_MODEL is not None}


@app.post("/predict")
async def predict(file: UploadFile = File(...)):
    raw = await file.read()
    if YOLO_MODEL is not None:
        out = predict_with_yolo(YOLO_MODEL, raw)
        b64 = base64.b64encode(out.pop("annotated_bytes")).decode("ascii")
        out["annotated_image_b64"] = b64
        return out

    out = analyze_image_bytes(raw, file.filename or "upload.jpg", TMP_DIR)
    img_path = TMP_DIR / out["annotated_filename"]
    b64 = base64.b64encode(img_path.read_bytes()).decode("ascii")
    out["annotated_image_b64"] = b64
    return out
