# Deployment (free tiers)

Free plan limits change; check them when you sign up. Vercel's Hobby plan is for non-commercial use.

1. **Database:** create a free MongoDB Atlas cluster, a database user and a connection string. Allow network access from `0.0.0.0/0`, because the free hosting tier does not give you a dedicated IP, and use a strong password.
2. **Backend (Render):** create a new Blueprint from the repo; `render.yaml` sets up the service. Enter `MONGODB_URI` and `FRONTEND_URL` when asked. The free service sleeps when idle, so the first request after a break is slow.
3. **Frontend (Vercel):** put the Render URL in `frontend/vercel.json`, push, then import the repo with root directory `frontend`.
4. Open `https://<your-render-url>/api/health`; it should return `{"status":"ok"}`.

## Data from version 1
Back up the database first, then run once from `backend` with `MONGODB_URI` set: `npm run migrate`.
