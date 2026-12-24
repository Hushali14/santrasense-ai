# Frozen API Contract (Hour 1 Lock)

Base URL: `http://localhost:8000` (proxied automatically by Vite in `frontend/`).

| Method | Endpoint | Purpose | Owner |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/health` | Service heartbeat | M3 |
| `POST` | `/api/demo/reset` | Restore deterministic Katol 20-acre demo state | M3 |
| `GET` | `/api/orchard/zones` | Orchard metadata + zone polygons, health scores & EN/MR/HI recommendations | M3 → M4/M5 |
| `GET` | `/api/orchard/trees?zone_id=` | Individual tree pins with ripe/unripe counts & confidence | M3 → M4 |
| `GET` | `/api/sensors/latest?limit=16` | Latest reading, wind safety limit (`15 km/h`), and sparkline history | M3 → M4 |
| `POST` | `/api/sensors/simulate` | Trigger scenario: `normal`, `drought`, `high_wind`, `pest_risk` | M3 → M4 |
| `POST` | `/api/ai/analyze` | Multipart upload (`zone_id`, `file`) → forwards to `:8001/predict` or uses fallback CV | M2 + M3 → M4 |
| `GET` | `/api/missions` | List spray missions | M3 → M4/M5 |
| `POST` | `/api/missions/generate` | Build targeted spray polygons, lawnmower waypoints & chemical/water savings | M3 → M4 |
| `POST` | `/api/missions/{mission_id}/approve` | Human-in-the-loop decision (`approve` / `reject` / `rescout`). Returns `409 Conflict` if wind > 15 km/h | M3 → M4/M5 |
| `GET` | `/api/alerts` | Open EN/MR/HI alerts feed | M3 → M4/M5 |
| `GET` | `/api/metrics/summary` | Live KPI rollups for the top strip | M3 → M4 |
| `GET` | `/api/devices/status` | List smart orchard devices (`water_pump`, `irrigation_motor`, `drip_z_a2`, `orchard_lights`) & recent voice command logs | M3 → M4/M5 |
| `POST` | `/api/devices/{id}/toggle` | Toggle or explicitly set device state (`ON` / `OFF`) | M3 → M4/M5 |
| `POST` | `/api/voice/command` | Parse natural EN / HI / MR voice or text command, update target device state (or answer wind/moisture/status query), and return multilingual confirmation | M3 → M4/M5 |
| `GET` | `/api/security/workers` | List registered authorized workers and recent field camera events | M3 → M4/M5 |
| `POST` | `/api/security/workers` | Multipart upload (`name`, `role`, `zone_access`, `phone`, `file`) to enroll an authorized worker with a lightweight image signature | M3 → M4/M5 |
| `PATCH` | `/api/security/workers/{worker_id}/toggle` | Activate or pause an authorized worker's alert-suppression status | M3 → M4/M5 |
| `DELETE` | `/api/security/workers/{worker_id}` | Remove an authorized worker from the registry | M3 → M4/M5 |
| `POST` | `/api/security/camera/analyze` | Multipart upload (`zone_id`, `file`) → recognizes authorized worker (`notification_sent = 0`, alert suppressed) or flags unknown person (`notification_sent = 1`, alert created) | M3 → M4/M5 |
