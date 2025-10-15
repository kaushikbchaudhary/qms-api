# QMS API

A **Node.js + TypeScript service** for the **Quality Management System (QMS)**.  
It provides API endpoints, handles data processing, and stores data in **MongoDB**.

---

## 🚀 Features

- 📡 Provides RESTful APIs via Express  
- 🗄️ Stores and retrieves data from **MongoDB**  
- ⚡ Uses Redis for caching or pub/sub (if applicable)  
- 🔐 Manages secrets securely with **Google Secret Manager**  
- 🛠️ Built with TypeScript and modern Node.js tooling  
- 🎯 Tracks device/material issue requests alongside complaints, with PDF export and FIFO handover controls  

---

## 📦 Tech Stack

- **Node.js** (v22+ recommended)  
- **TypeScript**  
- **Express**  
- **MongoDB** (`mongoose` or native driver)  
- **Redis** (`redis`)  
- **Google Secret Manager** (`@google-cloud/secret-manager`)  
- **dotenv** (for environment configuration)

---

## 🛠️ Setup

```bash
# 1. Install dependencies
npm install

# 2. Build the TypeScript code
npm run build

# 3. Start in development mode (hot reload via nodemon)
npm run dev

# 4. Start in production mode
npm start
```

---

## 🧭 DevOps Runbook

The following checklist is aimed at the DevOps team when provisioning or redeploying the **QMS API**. It assumes familiarity with Linux fundamentals and access to the required cloud services.

### 1. Prerequisites

| Dependency | Required Version | Notes |
|------------|-----------------|-------|
| Node.js    | **22.14.0**      | Enforced via `package.json#engines`. Install with `nvm` or your preferred package manager. |
| npm        | 10.x             | Bundled with Node 22. |
| MongoDB    | 6.x or compatible Atlas instance | Accessible from the deployment environment; ensure network allowlist is configured. |
| Redis      | 6.x/7.x          | Used for caching / sessions. Support for password-protected instances is built in. |
| SendGrid   | API Key          | Required if email OTP delivery is enabled. |
| Twilio     | SID/Auth Token   | Required if SMS OTP delivery is enabled. |
| Google Cloud Secret Manager | Optional | Populate only when secrets are stored in GCP. |

> 📝 **Recommendation:** run the service under a process manager such as `pm2` or systemd when deploying to production. Ensure the host has the necessary build toolchain for native dependencies (Python, build-essential) before running `npm install`.

### 2. Environment Configuration

1. Copy the sample file and adjust for the target environment:
   ```bash
   cp .env.example .env
   ```
2. Populate the mandatory fields. The table below highlights the most important keys (see `.env.example` for the full list).

| Variable | Description |
|----------|-------------|
| `NODE_ENV` | `production`, `staging`, or `development`. Influences cookie security flags. |
| `PORT` | Listening port (default `8001`). |
| `API_PREFIX` | Base path for the API (default `/api/v1`). |
| `MONGO_URI` | MongoDB connection string, including credentials and replica set params. |
| `REDIS_URL` / (`REDIS_HOST`, `REDIS_PORT`, `REDIS_PASSWORD`, `REDIS_DB`) | Provide either a URL or discrete host/port credentials. |
| `JWT_SECRET` | Must be at least 32 characters; used to sign access tokens. |
| `COOKIE_DOMAIN` | Optional. Set the production domain to scope cookies. Leave blank for local development. |
| `ENCRYPTION_KEY`, `IV_STRING` | Secrets used for encrypting persisted data (32-char and 16-char minimum respectively). |
| `OTP_*`, `TWILIO_*`, `SENDGRID_*` | Required if OTP/email delivery is active. |
| `ALLOW_ORING` | Comma-separated list of allowed origins. Defaults to `http://localhost:3000` if omitted. |

> ⚠️ **Secrets management:** if using Google Secret Manager, ensure `GOOGLE_PROJECT_ID`, `GOOGLE_SECRET_MANAGER_NAME`, and `GOOGLE_SECRET_MANAGER_VERSION` are set; otherwise omit them.

### 3. Install & Build

```bash
npm install        # installs runtime + dev dependencies
npm run build      # emits compiled JS to ./dist
```

### 4. Seed Mandatory Data

Run these once per environment after MongoDB is reachable:

```bash
# Seed lookup/master data
npm run seed:master

# Create the default Super Admin account
npm run seed:superadmin
```

Both scripts execute directly via `ts-node`; ensure the `.env` values for database connectivity are valid before running them. Re-running the master seeder is idempotent for existing records, but verify before executing in production.

### Device Material Issue Module Overview

- **Base path:** `/api/v1/device-issue`
- **Core resources:** create/list/update endpoints, PDF export, attachment streaming, Teams/notification hooks
- **Statuses:** `DRAFT → SUBMITTED → UNDER_REVIEW → APPROVED → IN_PRODUCTION → READY_FOR_PICKUP → ISSUED → CLOSED/REJECTED`
- **FIFO guard:** issuance honours queue order; super-admins can override with justification
- **Docs:** OpenAPI (`docs/openapi.yaml`) and Postman (`docs/postman_collection.json`) include the latest contract

### 5. Start the Service

**Development:**
```bash
npm run dev
```

**Production:**
```bash
npm run build
npm start
# or managed by pm2/systemd
```

Expose the chosen `PORT` through your reverse proxy (e.g., Nginx) and forward traffic to `API_PREFIX`.

### 6. Optional Tooling

- **Generate Postman collection:** `npm run postman:generate` (outputs to `docs/postman_collection.json`).
- **Clean build artifacts:** `npm run clean`.

### 7. Health & Troubleshooting

- Verify MongoDB and Redis connectivity before starting the service (`mongosh`, `redis-cli`).
- Logs are written to stdout; capture them through your container/runtime or configure a log forwarder.
- If authentication cookies are not being set, confirm `NODE_ENV`, `COOKIE_DOMAIN`, and TLS termination settings.
- OTP/email/SMS delivery issues typically stem from missing SendGrid/Twilio credentials.

---

## 📄 License

This project is **proprietary and intended for internal use only**.
