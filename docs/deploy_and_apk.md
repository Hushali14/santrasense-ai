# 24/7 Cloud Deployment & Android APK Guide

## 1. Why `localhost:5173` Closes
`http://localhost:5173` only runs while your laptop stays on and the dev servers keep running. Deploying **Backend → Render** and **Frontend → Vercel** gives you a permanent public `https://` URL that works 24/7 on phones and judge laptops.

## 2. Deploy Backend 24/7 (Free — Render, ~3 min)
1. Sign in at [render.com](https://render.com) with GitHub.
2. Click **New → Blueprint** (or **New → Web Service**).
3. Select `Hushali14/santrasense-ai` — Render auto-detects `render.yaml` (`rootDir: backend`, `startCommand: uvicorn main:app --host 0.0.0.0 --port $PORT`).
4. Wait ~2 minutes and copy your live backend URL (e.g. `https://santrasense-backend.onrender.com`).
5. *(Note: Render's free tier sleeps after ~15 min idle and wakes in ~30 seconds on first visit. Open `/api/health` 1 minute before pitching!)*

## 3. Deploy Frontend 24/7 (Free — Vercel, ~2 min)
1. Sign in at [vercel.com](https://vercel.com) with GitHub.
2. Click **Add New → Project** and import `Hushali14/santrasense-ai`.
3. Set **Root Directory** to `frontend`.
4. Add Environment Variable:
   - Name: `VITE_API_URL`
   - Value: `https://santrasense-backend.onrender.com` *(your Render URL, no trailing slash)*
5. Click **Deploy** — you immediately get a permanent `https://santrasense-ai.vercel.app` URL!

## 4. Install on Android Phones in 10 Seconds (PWA)
Open your live Vercel URL in **Chrome on Android** → tap menu (`⋮`) → **Add to Home screen / Install app**. It installs full-screen with the SantraSense icon!

## 5. Get Your Real Downloadable `.apk` (No Android Studio Needed!)
Because building an APK locally requires Android SDK + Gradle (~2–4 GB), this repo includes an automated **GitHub Actions cloud build**:
1. On GitHub, open **Settings → Secrets and variables → Actions → Variables** and add:
   - `VITE_API_URL` = your live Render backend URL (so the APK connects to your live 24/7 backend!).
2. Go to the **Actions** tab → **Build Android APK** → click **Run workflow** (it also runs automatically on pushes to `frontend/`).
3. Wait ~3 minutes for the green checkmark ✅.
4. Click the workflow run → scroll to **Artifacts** → download **`santrasense-farmer-apk`** (unzip it to get `app-debug.apk` and install on any Android phone!).

### Optional: Build APK Locally (If you install Android Studio later)
```bash
cd frontend
npm install @capacitor/core@^6.2.0 @capacitor/cli@^6.2.0 @capacitor/android@^6.2.0
npm run build
npx cap add android
npx cap sync android
cd android && ./gradlew assembleDebug
# APK output: frontend/android/app/build/outputs/apk/debug/app-debug.apk
```
