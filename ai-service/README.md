# AI / Computer Vision Service (Member 2)

Runs on `http://localhost:8001`.

## How to plug in a trained YOLOv8 model in 60 seconds
1. Train or export a citrus dataset from Roboflow / Kaggle (classes like `ripe_orange`, `unripe_orange`, `citrus_canker`, `healthy_leaf`, `leaf_miner`).
2. Install `ultralytics`: `pip install ultralytics`.
3. Copy your weights file to `ai-service/models/citrus_best.pt`.
4. Restart `uvicorn main:app --reload --port 8001`.

The backend (`:8000`) automatically detects port `8001` and uses your model. If `8001` is stopped or `citrus_best.pt` is absent, the demo falls back to the built-in heuristic analyzer cleanly.
