# HireTrack Production Deployment Guide

This guide covers deploying **HireTrack** safely in production without modifying existing data or leaking credentials.

---

## 1. Project Structure & Package Scripts

```text
hiretrack/
├── client/                  # React + Vite + Tailwind + @fontsource frontend
├── server/                  # Express + Mongoose + Multer + Nodemailer API
├── e2e/                     # Playwright full-stack browser E2E suite
├── Dockerfile               # Portable multi-stage production container image
├── .dockerignore
├── package.json             # Root scripts
└── DEPLOYMENT.md
```

Verified package scripts:
- **Root** (`package.json`):
  - `npm run build` — builds `client/dist/` (`npm --prefix client run build`)
  - `npm start` — starts the API/unified server (`npm --prefix server start`)
  - `npm test` — runs backend integration tests (`npm --prefix server test`)
  - `npm run test:client` — runs frontend Vitest component tests (`npm --prefix client test`)
  - `npm run test:e2e` — runs Playwright browser E2E tests (`playwright test`)
- **Server** (`server/package.json`):
  - `npm --prefix server start` — runs `node src/index.js`
  - `npm --prefix server run db:audit` — runs non-destructive legacy data inspection (`node src/utils/migrationAudit.js`)
  - `npm --prefix server test` — runs `node --test tests/*.test.js`
- **Client** (`client/package.json`):
  - `npm --prefix client run build` — runs `vite build` into `client/dist/`
  - `npm --prefix client test` — runs `vitest run`

> **Note on Production Seeding**: `server/src/index.js` only runs `seedDatabaseIfEmpty()` when `NODE_ENV !== 'production'`. Production databases must bootstrap their initial admin account intentionally and must not rely on demo seed credentials.

---

## 2. MongoDB Atlas Connection Setup

1. Create a **MongoDB Atlas** cluster (M0+ for staging or M10+ dedicated for production backups).
2. Under **Database Access**, create a dedicated database user with **`readWrite` permissions scoped to the `hiretrack` database** (avoid `atlasAdmin`).
3. Under **Network Access**, allow only the static egress IP(s) of your backend host / VPC peering / Private Endpoint (avoid `0.0.0.0/0` in production if your host provides fixed outbound IPs).
4. Copy the SRV connection string (`mongodb+srv://...`) and include the target database name and retry writes:
   ```text
   MONGODB_URI=mongodb+srv://<db_user>:<url_encoded_password>@<cluster-host>/hiretrack?retryWrites=true&w=majority&appName=HireTrack
   ```
5. Startup validation in `server/src/config/env.js` & `server/src/config/db.js`:
   - In `NODE_ENV=production`, startup **fails immediately** if `MONGODB_URI` is missing or invalid (`mongodb://` or `mongodb+srv://`), and in-memory fallback is forbidden.
   - Connection credentials are redacted in logs via `redactMongoUri()`.

---

## 3. Production Environment Variables

### Backend (`server/.env` or Host Secret Store)

| Variable | Required | Production Value / Notes |
| :--- | :--- | :--- |
| `NODE_ENV` | **Yes** | `production` (enables strict `JWT_SECRET` & `MONGODB_URI` checks, `trust proxy`, static `client/dist` serving, and disables token demo fields & auto-seeding). |
| `PORT` | Recommended | `5000` (or platform-injected `PORT`). |
| `MONGODB_URI` | **Yes** | MongoDB Atlas `mongodb+srv://...` connection string. |
| `JWT_SECRET` | **Yes** | Cryptographically random string **>= 32 characters** (`node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"`). Weak/placeholder secrets cause immediate startup failure. |
| `JWT_EXPIRES_IN` | Optional | Defaults to `1d`. |
| `CLIENT_URL` | **Yes** | Comma-separated allowed browser origin(s), e.g. `https://hiretrack.example.com` or `https://app.example.com,https://www.example.com`. |
| `UPLOADS_DIR` | **Yes (PaaS/Docker)** | Absolute path on persistent disk volume, e.g. `/data/uploads`. Defaults to `server/uploads` when omitted. |
| `AUDIT_LOG_RETENTION_DAYS` | Optional | `0` disables TTL auto-expiration (preserves logs indefinitely). Set a positive integer (e.g. `365`) only if TTL expiration is desired. |
| `EMAIL_FROM` | **Yes** | Verified sender address, e.g. `HireTrack <no-reply@hiretrack.example.com>`. |
| `EMAIL_API_URL` & `EMAIL_API_KEY` | Either API or SMTP | Transactional HTTP email endpoint + Bearer key (10s request timeout configured). |
| `SMTP_HOST`, `SMTP_PORT`, `SMTP_SECURE`, `SMTP_USER`, `SMTP_PASS` | Either API or SMTP | Standard SMTP relay credentials used by `nodemailer` (`SMTP_PORT=465` -> `SMTP_SECURE=true`; `587` -> `false`). |

### Frontend Build-Time Variables (`client/.env.example`)

| Variable | Required | Value / Notes |
| :--- | :--- | :--- |
| `VITE_API_URL` | Split-origin only | Leave empty for unified deployments (Express serves `client/dist` on same origin). For split frontend/backend hosts, set to the backend origin without trailing slash (e.g. `https://api.hiretrack.example.com`). Both API calls and `/uploads/...` asset URLs resolve through `resolveAssetUrl()` / `apiRequest()`. |
| `VITE_ENABLE_DEMO_LOGIN` | Optional | Keep `false` or unset in production so 1-click demo login buttons remain hidden. |

---

## 4. Persistent File Storage (`UPLOADS_DIR`)

Uploaded resumes (`.pdf`, `.doc`, `.docx`), company logos, and student avatars are stored under `UPLOADS_ROOT` (`UPLOADS_DIR` if set, otherwise `server/uploads/`), partitioned into:
- `<UPLOADS_ROOT>/resumes` (served only via authenticated & authorized `/api/student/resumes/:studentUserId/:resumeId/download`)
- `<UPLOADS_ROOT>/logos` (served via `/uploads/logos` with `X-Content-Type-Options: nosniff`)
- `<UPLOADS_ROOT>/avatars` (served via `/uploads/avatars` with `X-Content-Type-Options: nosniff`)

**Production Requirement**:
- Single-instance VPS / PaaS / Docker host: Attach a persistent block volume (e.g. `/data/uploads`) owned by the runtime user (`node` in Docker) and set `UPLOADS_DIR=/data/uploads`.
- Never deploy onto an ephemeral container filesystem without a persistent volume mount, or uploads will be lost on redeploy/restart.
- If migrating existing files from `server/uploads/` into a new persistent mount, back up both MongoDB and `server/uploads/` first; note that existing `StudentProfile.resumes[].storagePath` records storing absolute legacy paths should only be migrated with an approved script + backup.

---

## 5. Deployment Topologies (Provider-Agnostic)

### Option A: Unified Single-Origin Container (`Dockerfile` — Recommended)
Express serves both `/api/*`, `/uploads/*`, and the Vite-built SPA (`client/dist/`). Avoids cross-origin cookies/CORS complexity while keeping `CORS` enforced via `CLIENT_URL`.

```bash
# Build container locally to verify (do not publish without approval)
docker build -t hiretrack:prod .

# Run with persistent volume + production environment file
docker run -d --name hiretrack \
  -p 5000:5000 \
  --env-file server/.env \
  -v hiretrack_uploads:/data/uploads \
  hiretrack:prod
```

Compatible with any Docker/Node PaaS supporting persistent disks (Render Web Service + Persistent Disk, Railway Service + Volume, Fly.io Machines + Volume, DigitalOcean App Platform / Droplet, AWS ECS + EFS, or self-managed Linux VM + Nginx TLS).

### Option B: Split Static Frontend + Node API Backend
1. Build and host `client/dist/` on a static CDN/host with `VITE_API_URL=https://api.hiretrack.example.com` and `VITE_ENABLE_DEMO_LOGIN=false`, and configure SPA rewrite rules (`/* -> /index.html`).
2. Deploy `server/` behind HTTPS TLS with `CLIENT_URL=https://app.hiretrack.example.com` and persistent disk at `UPLOADS_DIR`.
3. `server/src/app.js` enables `app.set('trust proxy', 1)` in `NODE_ENV=production` so Express rate limiters (`apiLimiter`, `authLimiter`, `passwordResetLimiter`, `contactLimiter`) evaluate real client IPs from `X-Forwarded-For`.

### Option C: Direct Linux VM (Node + PM2 + Nginx Reverse Proxy)
```bash
npm --prefix server ci --omit=dev
npm --prefix client ci
npm --prefix client run build
NODE_ENV=production node server/src/index.js
```
Configure Nginx to terminate HTTPS TLS, enforce `client_max_body_size 10m;`, and pass `X-Forwarded-For` + `X-Forwarded-Proto` to `127.0.0.1:5000`.

---

## 6. Health Check & Post-Deployment Verification

1. **Pre-cutover audit on existing DB**:
   ```bash
   node server/src/utils/migrationAudit.js
   ```
2. **Health endpoint check**:
   ```bash
   curl -fsS https://<your-domain>/api/health
   # Expected: {"ok":true,"service":"hiretrack-api","timestamp":"..."}
   ```
3. **Functional smoke checks**:
   - Confirm `/login` shows standard Sign In form **without** `"1-Click Demo Accounts"`.
   - Confirm unverified/missing secrets are never exposed: register a disposable QA user, confirm `demoVerificationToken` is absent in the API response, and verify email delivery arrives via your configured SMTP/HTTP email provider.
   - Confirm public home stats, job search/filtering, and `/uploads/...` assets return `200`.
   - Confirm `/api/admin/dashboard` rejects unauthenticated/student requests (`401`/`403`).
   - Confirm `maintenanceMode` can be toggled in Admin Platform Settings without locking out admin routes.

---

## 7. Database & Uploaded Files Backup / Restore

### MongoDB Backup & Restore (`mongodump` / `mongorestore`)
> Always back up before schema migrations, bulk updates, or disk maintenance.

**Backup**:
```bash
mongodump --uri="$MONGODB_URI" --archive="hiretrack-db-$(date +%F).gz" --gzip
```
*(On MongoDB Atlas M10+, also enable Continuous Cloud Backups / automated daily snapshots.)*

**Restore (to a staging or recovery cluster)**:
```bash
mongorestore --uri="$TARGET_MONGODB_URI" --archive="hiretrack-db-YYYY-MM-DD.gz" --gzip --nsInclude="hiretrack.*"
```

### Uploaded Files Backup & Restore (`UPLOADS_DIR`)
**Backup**:
```bash
tar -czf "hiretrack-uploads-$(date +%F).tar.gz" -C "$UPLOADS_DIR" .
```
**Restore**:
```bash
mkdir -p "$UPLOADS_DIR"
tar -xzf "hiretrack-uploads-YYYY-MM-DD.tar.gz" -C "$UPLOADS_DIR"
```
