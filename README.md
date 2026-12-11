# HireTrack — Smart Internship & Job Recruitment Portal (MERN Stack)

Full-stack MERN (**MongoDB + Express + React + Node.js**) recruitment and internship portal featuring Public Discovery, Student Panel, Recruiter/ATS Panel, Admin Moderation Panel, Advisory AI Career Tools, Notifications, RBAC Security, and Reports/CSV/PDF Export.

## Quick Start

1. **Install dependencies** (already installed if built in this workspace):
   ```bash
   npm run install:all
   ```
2. **Run in Development** (starts Express API on `:5000` + Vite React on `:5173`):
   ```bash
   npm run dev
   ```
   - **Zero-config Database**: If `MONGODB_URI` in `server/.env` is empty and no local MongoDB is running on `127.0.0.1:27017`, the server automatically boots an in-memory MongoDB instance via `mongodb-memory-server` and seeds demo data.
   - To connect to MongoDB Atlas or local MongoDB, set `MONGODB_URI` in `server/.env`.

3. **Run Backend API Tests**:
   ```bash
   npm test
   ```

4. **Build Production Frontend**:
   ```bash
   npm run build
   ```

## Demo Credentials (Seeded Automatically)
| Role | Email | Password |
| :--- | :--- | :--- |
| **Student** | `student@hiretrack.io` | `Password123!` |
| **Recruiter** | `recruiter@novatech.io` | `Password123!` |
| **Admin** | `admin@hiretrack.io` | `Password123!` |

> **AI Ethics Guarantee**: AI features (Resume Analyzer, Skill Extraction, Match Score, Skill Gap Detection, Interview Question Generator, and Career Assistant) are strictly advisory. Final hiring decisions always remain with human recruiters.

## Authentication & Session Security
- **JWT Expiry**: Tokens default to `JWT_EXPIRES_IN=1d`. In production (`NODE_ENV=production`), `JWT_SECRET` is mandatory and must be a strong, high-entropy secret of at least 32 characters (server startup fails immediately if missing or weak).
- **Logout Semantics (`POST /api/auth/logout`)**: Uses stateless JWT `User.tokenVersion` invalidation, meaning logging out **invalidates all active sessions for that user across all devices and browsers** (logout-all), not just the current device. Password resets, password changes, and admin account blocks also increment `tokenVersion` to revoke prior tokens.
