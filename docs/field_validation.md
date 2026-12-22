# Nagpur / Vidarbha Field Validation, BOM & Safety Plan

## 1. Local Citrus Adaptability (ICAR-CCRI Nagpur Context)
- **Target Belts:** Katol, Kalmeshwar, Narkhed, Warud, and Morshi mandarin orange clusters.
- **Seasonal Calendar:**
  - **Ambia Bahar** (flowering Jan–Feb, harvest Oct–Dec): monitor water stress, citrus psylla, and fruit maturity ratio.
  - **Mrig Bahar** (flowering Jun–Jul, harvest Feb–Apr): monitor high-humidity fungal/bacterial flare-ups (*Citrus Canker*, *Phytophthora gummosis*), leaf miner, and spray drift windows.
- **Why FPO / Custom Hiring Centre (CHC) Sharing?**
  - Most Vidarbha growers cultivate 5–25 acres, making individual ownership of an ₹8–12L spraying drone uneconomical.
  - Operating SantraSense via **FPO / drone-as-a-service** eliminates farmer capex and converts scouting + spraying into a low per-acre fee offset by chemical and labour savings.

## 2. Pilot Hardware Bill of Materials (Indicative)
| Component | Role | Approx. INR Cost |
| :--- | :--- | :--- |
| Scouting UAV (RGB camera, 25–30 min flight) | Periodic orchard imagery | ₹65,000 – ₹1,40,000 |
| Agricultural Spraying Drone (10L–16L, DGCA type-certified) | Shared via FPO/CHC for targeted spraying | ₹7,50,000 – ₹12,00,000 (shared) |
| Soil Moisture + Temp/Humidity + Anemometer Node (LoRa/GSM) | Continuous stress & wind-lock telemetry (per 5 acres) | ₹6,500 – ₹11,000 / node |
| Solar Panel + Enclosure | Off-grid node power | ₹2,500 / node |
| Edge / Cloud Software | GIS, AI inference, alerts, EN/MR/HI farmer dashboard | Low recurring cloud cost |

## 3. Human-in-the-Loop & DGCA Safety Guardrails
1. **Operator Approval Mandatory:** No chemical spray mission launches without explicit farmer/operator approval.
2. **Wind Drift Safety Lock:** Missions are blocked server-side (`HTTP 409`) whenever wind speed exceeds `15 km/h`.
3. **Low-Confidence Fallback:** AI detections below `70%` confidence suppress automated spray recommendations and route to **manual scouting**.
4. **Chemical Advisory Disclaimer:** System suggests *where* and *when* to inspect/spray; final molecule & dosage always follow ICAR-CCRI / licensed agronomist guidelines.
5. **Pilot Compliance:** Field spraying uses DGCA type-certified drones, trained Remote Pilot Certificate (RPC) operators, and approved flight zones.

## 4. 3-Phase Validation Roadmap
- **Phase 1 (Weeks 1–2):** Baseline manual vs. UAV photo dataset collection across 1–2 Katol/Warud partner orchards with ICAR-CCRI guidance.
- **Phase 2 (Month 2):** Fine-tune YOLOv8/multispectral models for local pest/disease lighting; verify precision/recall on held-out Ambia & Mrig blocks.
- **Phase 3 (Season Trial):** Measure actual chemical/water savings, scouting time reduction, yield estimation accuracy, and farmer usability score (SUS) in Marathi.
