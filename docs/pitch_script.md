# 5-Minute Judge Pitch Script & Q&A Guide

## Slide / Demo Flow

1. **0:00–0:45 | Hook & Vidarbha Context**
   - Nagpur/Vidarbha orange orchards are huge, labour-intensive to inspect, and still rely heavily on uniform blanket pesticide spraying.
   - ICAR and ICAR-CCRI Nagpur already proved drones and AI fruit detection work — **the missing piece is an affordable, farmer-safe system tying monitoring → decision → targeted spraying together.**

2. **0:45–1:30 | Orchard Digital Twin (Command Dashboard)**
   - Show the **20-acre Katol satellite GIS map** with color-coded health zones, clickable tree pins, harvest-ready vs. unripe fruit ratios, and live IoT sparklines.

3. **1:30–2:30 | Live AI Upload & Low-Confidence Safety**
   - Upload a citrus image (e.g., `canker_demo.jpg`) → show bounding boxes, confidence score, sub-second response time, and instant zone update on the map.
   - Point out **Zone C1 (66% confidence)** automatically advising **Manual Scouting** instead of blind spraying.

4. **2:30–3:45 | Targeted Spray Mission + Wind Safety Lock + Marathi Farmer View**
   - Click **+ Generate Mission** → show lawnmower drone path targeting **only Zone B2 (4 acres out of 20)**, saving chemical & water vs. blanket spray.
   - Click **High Wind Lock** → show **HTTP 409 Safety Lock** blocking launch when wind > 15 km/h.
   - Switch to **Normal Wind**, open **Farmer Mobile View**, toggle **मराठी (Marathi)**, tap **Listen**, and tap **Approve Spot Spray**.
   - Return to map to watch the drone fly **only** the targeted zone!

5. **3:45–4:30 | Multilingual Voice Control, Authorized Worker Camera & ROI**
   - Open **Voice & Security** (or the **Voice** tab in the Farmer Mobile View) → speak or tap a command in English, Hindi, or Marathi (e.g., *"Turn on the water pump."*, *"पानी का पंप चालू करो।"*, *"पाण्याचा पंप सुरू करा."*, *"Stop the irrigation motor."*, or ask wind/moisture status) to control orchard devices live.
   - Under **Authorized Worker Camera**, upload a worker's photo → test recognizing an authorized worker (**alert suppressed**) vs. an unknown person (**security alert triggered**).
   - Open **Economics & ROI** tab → toggle **FPO / Rental CHC** vs. Own Drone Rig to show how smallholders avoid capex.

6. **4:30–5:00 | Honest Scope & Next Steps**
   - Clearly label what ran live today vs. what is simulated vs. what will be validated with ICAR-CCRI Nagpur in field trials.

## Likely Judge Q&A
- **Q: Is your AI model trained on Vidarbha field data?**
  - *A:* Today's MVP runs a working end-to-end inference pipeline with a drop-in YOLOv8 adapter (`ai-service/model_adapter.py`). For field rollout, our Phase 1–2 roadmap fine-tunes it on ICAR-CCRI Nagpur Ambia & Mrig bahar imagery.
- **Q: How can a small farmer afford a spraying drone?**
  - *A:* They don't buy one! Our Economics tab models **FPO / Custom Hiring Centre drone-as-a-service** so growers pay per targeted acre instead of capex.
- **Q: What if the AI makes a mistake and sprays healthy trees or wrong chemicals?**
  - *A:* Three guardrails: (1) human-in-the-loop approval mandatory, (2) `<70%` confidence forces manual scouting, (3) wind-speed lock blocks spraying above 15 km/h to prevent drift.
- **Q: How does the Authorized Worker Camera avoid spamming farmers with false alerts?**
  - *A:* Farmers upload photos of authorized staff (supervisors, spray operators). Today's MVP uses a lightweight image-signature matcher (dHash + RGB/luma descriptor) so it runs fast and safely on Render's free tier without heavy GPU dependencies. Matched active workers are logged with **notifications suppressed**, while unknown persons raise an alert. On dedicated edge/GPU hardware, it upgrades cleanly to full neural face embeddings.
