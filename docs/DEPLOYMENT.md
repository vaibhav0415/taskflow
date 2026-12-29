# Deployment (free tiers)

Order: MongoDB Atlas, then Render (API), then Vercel (web app). Button names on these sites change now and then, and free plan limits do too.

## 1. MongoDB Atlas (database)
1. Sign up at https://www.mongodb.com/cloud/atlas/register.
2. Create a cluster and pick the **Free** plan. Choose a region near you, for example Mumbai.
3. **Database Access:** add a database user with a password. Use only letters and numbers, so it needs no escaping in the connection string.
4. **Network Access:** add IP address `0.0.0.0/0` (allow from anywhere). The free hosting tier has no dedicated IP, so the password is your protection; make it long.
5. **Connect > Drivers:** copy the connection string. Replace `<db_password>` with the password and add the database name before the `?`:
   ```
   mongodb+srv://USER:PASSWORD@cluster0.xxxxx.mongodb.net/taskflow?retryWrites=true&w=majority
   ```

Never commit this string.

## 2. Render (API)
1. Sign up at https://render.com with your GitHub account.
2. **New > Blueprint**, then connect the `taskflow` repository. Render reads `render.yaml`.
3. Enter the two values it asks for:
   - `MONGODB_URI`: the string from step 1
   - `FRONTEND_URL`: `http://localhost:5173` for now
4. Apply and wait for the service to show **Live**. Copy its URL, such as `https://taskflow-api-xxxx.onrender.com`.
5. Open `<url>/api/health`. It should return `{"status":"ok"}`.

The free service sleeps when idle, so the first request after a break can take about a minute.

## 3. Point the web app at the API
In `frontend/vercel.json`, replace the host in the `/api/:path*` destination (it points at the original author's API) with your Render URL, keeping `/api/:path*` at the end. Commit and push.

## 4. Vercel (web app)
1. Sign up at https://vercel.com with your GitHub account. The Hobby plan is for non-commercial use.
2. **Add New > Project**, then import `taskflow`.
3. Set **Root Directory** to `frontend`. The framework is detected as Vite. No environment variables are needed.
4. **Deploy**, then copy the URL, such as `https://taskflow-xxxx.vercel.app`.

## 5. Finish
1. In Render, open the service's **Environment** tab and set `FRONTEND_URL` to the Vercel URL, without a trailing slash.
2. Open the Vercel URL, sign up and create a task.

## Email verification (optional, free)
Without this, the live site signs people up without checking their email. Codes are sent from your own Gmail through Google Apps Script (consumer accounts: about 100 recipients a day).

1. Open https://script.google.com > **New project** and paste `docs/mail-script.gs`.
2. Replace `CHANGE_ME` with a long random text and save.
3. Select the `authorize` function, press **Run** and allow access. Google warns that the app is unverified because you wrote it yourself: **Advanced > Go to project**.
4. **Deploy > New deployment > Web app**. Execute as **Me**, access **Anyone**. Copy the URL ending in `/exec`.
5. In Render > Environment add `MAIL_WEBHOOK_URL` and `MAIL_WEBHOOK_SECRET`, then save.

After changing the script, use **Deploy > Manage deployments > edit > New version**, or the old code keeps running.

## Troubleshooting
| Symptom | Check |
|---|---|
| Render deploy fails or API returns 500 | Render **Logs**; usually a wrong `MONGODB_URI` or password, or Network Access not set |
| Sign up fails on Vercel | The URL in `frontend/vercel.json` |
| First load is very slow | Normal for a sleeping free service |

## Data from version 1
Back up the database first, then run once from `backend` with `MONGODB_URI` set: `npm run migrate`.
