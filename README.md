# AI Career Copilot

AI-powered career planning, resume analysis, job matching, mock interviews, and mentor app.

## Local development

1. Copy `.env.example` to `.env` and fill in your values.
2. Install dependencies: `npm install`
3. Start backend: `npm run server` (port 5000)
4. Start frontend: `npx vite --port 5180 --strictPort`

The backend falls back to an embedded in-memory MongoDB when no local MongoDB is available, and seeds the demo account `demo@example.com / Demo@1234`.

## Google Sign-In

Google OAuth uses the authorization-code flow in the backend (`/api/auth/google` → Google → `/auth/google/callback`).

Local setup:
- `CLIENT_URL=http://localhost:5180`
- Add `http://localhost:5180/auth/google/callback` to **Google Cloud Console → Clients → Authorized redirect URIs**.
- Set `GOOGLE_CLIENT_ID` and `GOOGLE_CLIENT_SECRET` in `.env`.

## Deploying to Vercel (with working API & Google Sign-In)

The repository includes a Vercel serverless API (`api/server.js`) and SPA rewrites (`vercel.json`), so the frontend and Express API are served from the same domain.

In **Vercel → Project → Settings → Environment Variables**, add (for Production):

| Variable | Value |
| --- | --- |
| `MONGODB_URI` | Your MongoDB Atlas connection string, e.g. `mongodb+srv://user:pass@cluster0.xxxxx.mongodb.net/ai-career-copilot?retryWrites=true&w=majority` |
| `JWT_SECRET` | A long random string |
| `GOOGLE_CLIENT_ID` | Your Google OAuth Client ID |
| `GOOGLE_CLIENT_SECRET` | Your Google OAuth Client Secret |
| `CLIENT_URL` | `https://ai-creater-copilot.vercel.app` (your production domain) |

Then:
1. In **Google Cloud Console → APIs & Services → Credentials → your OAuth 2.0 Client → Authorized redirect URIs**, add `https://ai-creater-copilot.vercel.app/auth/google/callback`.
2. Redeploy (push a commit or use Vercel → Deployments → Redeploy).
3. Verify `https://ai-creater-copilot.vercel.app/api/health` shows `"databaseConfigured": true` and `"googleConfigured": true`.

> The database must be a hosted/persistent database such as MongoDB Atlas; local `127.0.0.1` MongoDB cannot be reached from Vercel.
