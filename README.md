# AI Career Copilot

AI-powered career planning, resume analysis, job matching, mock interviews, and mentor app.

## Local development

1. Copy `.env.example` to `.env` and fill in your values.
2. Use Node.js 22.13 or later in the 22.x line and install locked dependencies with `npm ci`.
3. Start backend: `npm run server` (port 5000)
4. Start frontend: `npx vite --port 5180 --strictPort`

Local development uses a temporary MongoDB instance if the configured database is unavailable. An empty development database gets a demo account (`demo@example.com / Demo@1234`). Run `npm run seed` to add that account to an existing local database. Repeated runs preserve existing records.

## Verification

Run `npm run check` to run lint, API integration tests, and a production build. GitHub Actions runs the same command on pushes and pull requests. The tests start their own MongoDB and HTTP server on local ports. The first run may download the MongoDB binary.

## Production operation

Set `NODE_ENV=production`, `MONGODB_URI`, `JWT_SECRET` and `CLIENT_URL` for a standalone server. Use a generated secret and the exact public frontend origin. Set `GEMINI_API_KEY` to enable Gemini-backed features. Start the API using `npm run server`. Production and Vercel deployments require persistent storage and disable demo seeding.

- `GET /api/health` reports that the API process is responding.
- `GET /api/ready` pings MongoDB and returns HTTP 200 when ready or HTTP 503 when unavailable.
- A standalone server drains active HTTP requests on SIGTERM or SIGINT with a ten-second shutdown deadline.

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
