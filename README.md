# SantraSense AI

**AI-Enabled Autonomous Monitoring & Precision Spraying System for Nagpur / Vidarbha Orange Orchards**

Built for a 24-hour, 5-member hackathon around ICAR & ICAR-CCRI Nagpur precision-citrus priorities.

## Quick Architecture

- **`backend/` (Member 3):** FastAPI + SQLite API, Katol (Nagpur) 20-acre digital twin seed data, targeted spray polygon & waypoint engine, wind-speed safety lock (`>15 km/h`), IoT sensor simulator, and fallback CV analyzer.
- **`ai-service/` (Member 2):** Standalone FastAPI computer vision service for ripe/unripe mandarin detection and citrus pest/disease analysis, with a drop-in adapter for Ultralytics `YOLOv8` `.pt` weights.
- **`frontend/` (Members 4 & 5):** React + Vite + Tailwind CSS + Leaflet satellite GIS dashboard, animated precision drone flight simulation, live IoT sparklines, human-in-the-loop approval queue, **English / Marathi / Hindi** Farmer Mobile View, and interactive Vidarbha Cost-per-Acre ROI calculator.
- **`docs/` (Members 1 & 5):** Frozen API contract, Vidarbha field validation & hardware BOM, 5-minute pitch script, and copy-paste team kickoff emails & GitHub issue checklists.

## Fast Local Run (Windows / Mac / Linux)

### 1. Start the Backend (`:8000`)
```bash
cd backend
python -m venv .venv
# Windows: .venv\Scripts\activate  |  Mac/Linux: source .venv/bin/activate
pip install -r requirements.txt
uvicorn main:app --reload --port 8000
```

### 2. (Optional) Start the Standalone AI Service (`:8001`)
```bash
cd ai-service
pip install -r requirements.txt
uvicorn main:app --reload --port 8001
```
> If port `8001` is not running, `backend` automatically falls back to its built-in deterministic citrus CV analyzer so demos never crash.

### 3. Start the Frontend (`:5173`)
```bash
cd frontend
npm install
npm run dev
```
Open `http://localhost:5173` in your browser.

### One-Command PowerShell Launcher (Windows)
```powershell
.\start_demo.ps1
```

## Team Ownership Map

| Member | Role | Folder | Branch |
| :--- | :--- | :--- | :--- |
| M1 | Team Lead, Integration & Pitch | `docs/`, root | `docs/pitch` |
| M2 | AI / Computer Vision | `ai-service/` | `feat/ai-vision` |
| M3 | Backend, Spray Engine & IoT Sim | `backend/` | `feat/backend-spray` |
| M4 | Web GIS Dashboard & Map | `frontend/src/components/map`, `dashboard` | `feat/web-gis` |
| M5 | Farmer Mobile UX, i18n & ROI | `frontend/src/components/farmer`, `i18n`, `docs/` | `feat/farmer-mobile` |

## Important Honesty Note for Judges
- **Live in this MVP:** Satellite GIS orchard zoning, image upload & bounding-box annotation pipeline, targeted spray polygon & lawnmower waypoint generation, chemical/water savings math, wind-speed drift safety lock, human-in-the-loop approval queue, EN/MR/HI farmer view, and interactive ROI calculator.
- **Simulated in this MVP:** IoT sensor telemetry stream (soil moisture, canopy temp, humidity, wind) and drone flight execution animation.
- **Roadmap:** Custom multispectral NDVI training on ICAR-CCRI drone imagery, physical MAVLink/PWM nozzle actuation, LoRaWAN nodes, and seasonal Ambia/Mrig bahar field trials.
