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

## Deploy the frontend to Vercel or Cloudflare Pages
The Vercel configuration in the repository root builds the frontend and serves `frontend/dist`. Keep Vercel's Root Directory set to the repository root to use it. If you instead set the Root Directory to `frontend`, use Vite's defaults: `npm run build` and `dist`.

For Cloudflare Pages, set the Root directory to `frontend`, the build command to `npm run build`, and the build output directory to `dist`. Do not deploy the source folder directly.

Set this build environment variable on each hosting platform:

- `VITE_API_URL` – the public URL of the deployed backend, ending in `/api` (for example, `https://api.example.com/api`). Do not use `localhost` for a deployed frontend.

On the backend deployment, set `FRONTEND_URL` to a comma-separated list of exact frontend origins, including the scheme and hostname but no path. For example:

```text
FRONTEND_URL=https://your-app.vercel.app,https://your-site.pages.dev
```

Add any custom domains you use to the same list. The local default (`http://localhost:5173`) is used only when `FRONTEND_URL` is unset. Redeploy the frontend and restart/redeploy the backend after changing environment variables. Keep the backend on a host that supports this Express/Node.js server; Vercel and Cloudflare Pages are configured here to host the frontend.

## Production note
This is a development starter, not a production-ready clinical system. Before handling real patient information, add a formal privacy/security review, audit logging, robust appointment slot locking, backups, and a compliant payment provider. Use dummy data during development.
