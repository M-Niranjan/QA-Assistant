# HardwareIQ AI — Deployment Guide

## 1. Netlify Frontend Deployment (Online Demo Mode)

The repository includes `frontend/netlify.toml` configured for the monorepo:
- **Base directory:** `frontend`
- **Build command:** `npm run build`
- **Publish directory:** `dist`
- **SPA Redirect:** `/* -> /index.html (200)`

### Steps
1. Push this repository to GitHub.
2. In Netlify, choose **Add new site -> Import an existing project** and connect the GitHub repository.
3. Netlify automatically picks up `frontend/netlify.toml`.
4. Set environment variables in Netlify Site Settings (optional if using Guest Mode):
   - `VITE_DEFAULT_MODE=demo`
   - `VITE_FIREBASE_API_KEY=...`
   - `VITE_FIREBASE_AUTH_DOMAIN=...`
   - `VITE_FIREBASE_PROJECT_ID=...`
   - `VITE_FIREBASE_STORAGE_BUCKET=...`
   - `VITE_FIREBASE_MESSAGING_SENDER_ID=...`
   - `VITE_FIREBASE_APP_ID=...`
5. Add your Netlify domain (`your-site.netlify.app`) to **Firebase Console -> Authentication -> Settings -> Authorized domains**.
6. Deploy. Visitors can explore the complete application immediately in **Online Demo Mode**.

## 2. Local Live Hardware Mode (Linux Laptop)

Because a cloud-hosted Netlify serverless function cannot inspect a visitor's physical laptop, **Live Hardware Mode** runs locally on the user's Linux machine:

1. Start the local NestJS backend on `http://127.0.0.1:3001`.
2. Run the frontend locally (`npm run dev:frontend`) at `http://127.0.0.1:5173`.
3. Note on browser security: modern browsers often block HTTPS websites (like Netlify) from calling plain HTTP `http://127.0.0.1:3001` APIs due to Mixed Content / Private Network Access rules. Running the frontend locally on `http://127.0.0.1:5173` avoids HTTPS-to-HTTP blocks cleanly.
