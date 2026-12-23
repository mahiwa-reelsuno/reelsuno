# ReelSuno — Firebase Hosting & Firestore Deployment (`reelsuno-e37d8`)

This project is linked exclusively to the standalone **ReelSuno** Firebase project:

- **Project Name**: ReelSuno
- **Project ID**: `reelsuno-e37d8`
- **Project Number**: `1009004648950`
- **Web App ID**: `1:1009004648950:web:bd6c2e7174ad45bccc8fd7`
- **Auth Domain**: `reelsuno-e37d8.firebaseapp.com`
- **Storage Bucket**: `reelsuno-e37d8.firebasestorage.app`
- **Messaging Sender ID**: `1009004648950`
- **Hosting Site**: `reelsuno-e37d8` (`https://reelsuno-e37d8.web.app`)

It is **not** connected to Sainiwalaa Deals or any other existing Firebase project.

## 1. Enable Auth & Cloud Firestore in Firebase Console
Open [Firebase Console — reelsuno-e37d8](https://console.firebase.google.com/project/reelsuno-e37d8/overview):
1. **Authentication → Sign-in method**: Enable **Google** sign-in.
2. **Firestore Database**: Create a database in **Production mode** (recommended region: `asia-south1`).
3. **Project settings → Your apps → ReelSuno**: Copy the **Web API Key** (`apiKey`).

## 2. Configure Local Build Environment (`.env.local`)
Copy `.env.example` to `.env.local` and set your Web App `apiKey`:
```bash
cp .env.example .env.local
```
Edit `.env.local`:
```env
VITE_FIREBASE_API_KEY=<paste_your_reelsuno_web_api_key>
VITE_FIREBASE_AUTH_DOMAIN=reelsuno-e37d8.firebaseapp.com
VITE_FIREBASE_PROJECT_ID=reelsuno-e37d8
VITE_FIREBASE_STORAGE_BUCKET=reelsuno-e37d8.firebasestorage.app
VITE_FIREBASE_MESSAGING_SENDER_ID=1009004648950
VITE_FIREBASE_APP_ID=1:1009004648950:web:bd6c2e7174ad45bccc8fd7
```
> Keep `GEMINI_API_KEY`, `PEXELS_API_KEY`, and `CHATGPT_WEBHOOK_SECRET` strictly on the backend server — never prefix them with `VITE_` and never put them in `.env.local` for frontend builds.

## 3. Deploy from Google Cloud Shell (GitHub: `mahiwa-reelsuno/reelsuno`, branch `main`)
1. Open [Google Cloud Shell](https://shell.cloud.google.com/) signed in as the owner of `reelsuno-e37d8`.
2. Clone (or pull) the synchronized GitHub repository:
   ```bash
   git clone https://github.com/mahiwa-reelsuno/reelsuno.git
   cd reelsuno
   git checkout main
   git pull origin main
   ```
3. Install dependencies:
   ```bash
   npm install
   ```
4. Create `.env.local` in Cloud Shell (do **not** commit this file; `.gitignore` already excludes `.env*`):
   ```bash
   cat <<'EOF' > .env.local
   VITE_FIREBASE_API_KEY=<paste_your_reelsuno_web_api_key>
   VITE_FIREBASE_AUTH_DOMAIN=reelsuno-e37d8.firebaseapp.com
   VITE_FIREBASE_PROJECT_ID=reelsuno-e37d8
   VITE_FIREBASE_STORAGE_BUCKET=reelsuno-e37d8.firebasestorage.app
   VITE_FIREBASE_MESSAGING_SENDER_ID=1009004648950
   VITE_FIREBASE_APP_ID=1:1009004648950:web:bd6c2e7174ad45bccc8fd7
   EOF
   ```
5. Build the production bundle and verify `dist/` is non-empty:
   ```bash
   npm run build
   ls -lh dist/ dist/ffmpeg/
   ```
6. Select the existing Firebase project and deploy Hosting, Firestore rules, and indexes:
   ```bash
   npx firebase-tools login --no-localhost
   npx firebase-tools use reelsuno-e37d8
   npx firebase-tools deploy --project reelsuno-e37d8 --only hosting,firestore:rules,firestore:indexes
   ```
7. Verify the live site loads ReelSuno:
   - `https://reelsuno-e37d8.web.app`
   - `https://reelsuno-e37d8.firebaseapp.com`

## 4. Optional Server-Side AI / TTS / Stock Search Backend
Static Firebase Hosting serves the full frontend studio, local IndexedDB projects, royalty-free synthesized music, and real browser-based MP4 export (`WebCodecs` + local `FFmpeg.wasm`).

To enable server-side AI features in production (`POST /api/ai/shayari`, `POST /api/ai/voiceover`, `GET /api/images/search`, `POST /api/integrations/chatgpt/import`):
1. Deploy `server.ts` to **Google Cloud Run** inside project `reelsuno-e37d8` with `GEMINI_API_KEY` (and optional `PEXELS_API_KEY`, `CHATGPT_WEBHOOK_SECRET`) configured as server environment variables / secrets.
2. Add this rewrite rule **above** the `**` SPA fallback in `firebase.json`:
```json
{
  "source": "/api/**",
  "run": {
    "serviceId": "reelsuno-api",
    "region": "asia-south1"
  }
}
```
3. Redeploy Hosting:
```bash
firebase deploy --project reelsuno-e37d8 --only hosting
```
