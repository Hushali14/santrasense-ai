# Team Kickoff Emails & GitHub Issue Checklists

Replace `[Name]` / `[RepoURL]` and paste directly into email/WhatsApp/GitHub Issues!

---

## Kickoff Email Template (Send to All 5 Members)

**Subject:** SantraSense AI Hackathon Kickoff — Repo, Roles & Hour 0–4 Checklist

Hi Team,

We are building **SantraSense AI**, an AI-enabled monitoring and precision spraying platform for Nagpur/Vidarbha orange orchards.

- **Repo:** `[RepoURL]`
- **API Contract (FROZEN — do not break):** `docs/api_contract.md`
- **Quickstart:** See `README.md` (run `backend/` on `:8000`, optional `ai-service/` on `:8001`, `frontend/` on `:5173`)

**Role Split & Branches:**
- **M1 — [Name] (`docs/pitch`):** Team lead, integration, slides, demo script, Q&A prep.
- **M2 — [Name] (`feat/ai-vision`):** `ai-service/` — plug in trained YOLOv8 citrus weights (`citrus_best.pt`) & curate 15–20 reliable test images.
- **M3 — [Name] (`feat/backend-spray`):** `backend/` — verify API endpoints, add optional Telegram alert webhook, refine spray polygon math & metrics.
- **M4 — [Name] (`feat/web-gis`):** `frontend/src/components/map` & `dashboard` — polish satellite GIS visuals, tree inspection UX, drone flight animation.
- **M5 — [Name] (`feat/farmer-mobile`):** `frontend/src/components/farmer`, `i18n`, `docs/field_validation.md` — refine EN/MR/HI farmer UX, ROI assumptions, record 2-min backup demo video.

**Checkpoints:**
- **Hr 7:** Checkpoint 1 — Full vertical slice demo (upload image → zone turns red → approve mission → drone flies).
- **Hr 16:** Feature freeze & merge to `main`.
- **Hr 20:** 3 timed pitch rehearsals.

Let's ship!

---

## GitHub Issue Checklists

### M1 — Integration & Pitch
- [ ] Push starter monorepo to GitHub & invite all 5 members
- [ ] Confirm `docs/api_contract.md` matches everyone's expectations
- [ ] Build 6–8 slide deck using `docs/pitch_script.md` & live app screenshots
- [ ] Run 3 timed rehearsals with the team

### M2 — AI / Computer Vision (`ai-service/`)
- [ ] Gather 15–20 crisp citrus images (ripe, unripe, canker, leaf miner, healthy) in `ai-service/sample_images/`
- [ ] Fine-tune or download YOLOv8 citrus weights → place at `ai-service/models/citrus_best.pt`
- [ ] Document actual test-set Precision/Recall/F1 for the pitch slides
- [ ] Verify `/predict` returns annotated image + ripe/unripe counts in `<2s`

### M3 — Backend & Spray Engine (`backend/`)
- [ ] Verify `GET /api/orchard/zones`, `/api/missions/generate`, and `409` wind-speed lock
- [ ] (Stretch) Add Telegram Bot webhook alert dispatch when a critical alert triggers
- [ ] Add CSV/GeoJSON mission export endpoint for judges asking about drone controller integration
- [ ] Keep `POST /api/demo/reset` spotless before judge demos

### M4 — Web GIS & Dashboard (`frontend/src/components/map`, `dashboard`)
- [ ] Test satellite tiles + zone click selection + tree pin popups
- [ ] Polish drone animation path & visual spray zone pulsing effect
- [ ] Verify KPI strip updates cleanly after image upload & sensor anomaly triggers
- [ ] Test cleanly on the primary projector resolution (1366×768 and 1920×1080)

### M5 — Farmer Mobile UX, i18n & Validation (`frontend/src/components/farmer`, `docs/`)
- [ ] Proofread Marathi (`mr`) and Hindi (`hi`) strings in `frontend/src/i18n/translations.ts`
- [ ] Verify browser voice readout (`Listen` button) works on demo laptop
- [ ] Double-check Vidarbha ROI numbers in `RoiCalculator.tsx` and `docs/field_validation.md`
- [ ] Record a 2-minute backup screen-capture video after Feature Freeze (Hr 17)
