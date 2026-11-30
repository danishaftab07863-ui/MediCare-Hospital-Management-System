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

## Production note
This is a development starter, not a production-ready clinical system. Before handling real patient information, add a formal privacy/security review, audit logging, robust appointment slot locking, backups, and a compliant payment provider. Use dummy data during development.
