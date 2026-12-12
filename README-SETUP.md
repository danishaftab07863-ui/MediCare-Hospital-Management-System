# MediCare – Hospital Management System

## Project structure
- `frontend/` – React + Vite application
- `backend/` – Express + MongoDB API

## Before running
1. Install Node.js (LTS recommended).
2. In `backend/`, copy `.env.example` to `.env` and fill in your own MongoDB Atlas URI, a newly generated JWT secret, and admin seed details.
3. Keep `.env` private. Never upload it or share it.
4. The example MongoDB URI uses a dedicated database named `medicare_hms`; retain that database name so MediCare does not reuse another project's database.

## Install and run backend
```powershell
cd backend
npm install
npm run dev
```

## Create the first admin
After configuring `backend/.env`:
```powershell
cd backend
npm run seed:admin
```
The seed script creates an admin only if the configured email does not already exist. Use a unique password of at least 12 characters. Do not paste secrets into chat or source control.

## Install and run frontend
Open a second terminal:
```powershell
cd frontend
npm install
npm run dev
```
Open the Vite URL shown in the terminal (normally `http://localhost:5173`).

## Deploy the frontend to Vercel and the backend to Render

The repository includes a Vercel frontend configuration (`vercel.json`) and a Render backend blueprint (`render.yaml`). Deploy both from the repository root; do not set a subdirectory as the Vercel project root.

1. Create a MongoDB Atlas database and a database user. Configure Atlas Network Access to allow connections from Render. Use the URI for the dedicated `medicare_hms` database.
2. Import this repository into Vercel. Vercel builds `frontend/` and serves `frontend/dist`. Once it assigns your site a URL, note its origin (scheme and hostname only, such as `https://medicare-example.vercel.app`).
3. In Render, create a Blueprint from this repository and provide the requested `MONGO_URI` and `FRONTEND_URL` values. Set `FRONTEND_URL` to the Vercel origin. The blueprint uses Render's free web-service plan and generates a `JWT_SECRET`. Free Render storage is ephemeral: uploaded medical-record files can be lost when the service restarts, redeploys, or suspends. Use dummy data only; do not rely on this deployment to store patient documents.
4. After the Render service is deployed, copy its public URL. In Vercel Project Settings → Environment Variables, set `VITE_API_URL` to that URL followed by `/api` (for example, `https://medicare-api.onrender.com/api`) for Production, Preview, and Development as needed. Redeploy Vercel after setting it.
5. To create the first administrator, temporarily add `ADMIN_NAME`, `ADMIN_EMAIL`, and a unique `ADMIN_PASSWORD` (at least 12 characters) to the Render service environment, then run `npm run seed:admin` from the backend service shell. Remove the temporary password variable after the account is created.
6. Confirm the API responds at the Render service root URL and sign in through the Vercel site. Add any custom frontend domains to `FRONTEND_URL` as comma-separated origins, then restart/redeploy the backend.

Keep all secrets in the hosting providers' environment settings; never commit them. Render hosts the Node.js backend and Vercel hosts the frontend. Do not set `VITE_API_URL` to `localhost` in a deployed frontend.

For Cloudflare Pages instead, set the Root directory to `frontend`, the build command to `npm run build`, and the build output directory to `dist`.

## Production note
This is a development starter, not a production-ready clinical system. Before handling real patient information, add a formal privacy/security review, audit logging, robust appointment slot locking, backups, and a compliant payment provider. Use dummy data during development.
