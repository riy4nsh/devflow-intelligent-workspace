# DevFlow Development, MongoDB Atlas & Production Setup

## Prerequisites

- Node.js 20+
- npm 10+
- MongoDB Atlas cluster (recommended — replica-set transactions are supported natively) or a local MongoDB 7+ replica set (`rs0`)

## 1. Install Dependencies

From the repository root (`Frigga/`):

```bash
npm install
```

## 2. Centralized Root Environment File (`.env`)

DevFlow uses **one single Git-ignored root environment file** at the repository root:

```text
.env
```

- The backend (`server/src/config/env.ts`) loads variables exclusively from the repository root `.env` (existing deployment platform environment variables take precedence via `override: false`).
- The frontend (`client/vite.config.ts`) disables automatic `VITE_*` exposure (`envPrefix: []`) and injects **only** explicitly approved public configuration (`API_BASE_URL`) from the root `.env` / platform environment.
- Secrets (`MONGODB_URI`, `JWT_ACCESS_SECRET`, `JWT_REFRESH_SECRET`) are never exposed to browser code.

### Root `.env` Variables

| Section | Variable | Description |
| --- | --- | --- |
| Application | `NODE_ENV` | `development`, `test`, or `production` |
| Application | `PORT` | Backend HTTP port (default `5000`) |
| Application | `APP_URL` | Public backend base URL (HTTPS required in production) |
| Database | `MONGODB_URI` | MongoDB Atlas `mongodb+srv://...` URI (or replica-set `mongodb://...` URI) |
| Database | `MONGODB_DB_NAME` | Target database name (e.g., `devflow_dev` or `devflow_prod`) |
| Authentication | `JWT_ACCESS_SECRET` | Cryptographically random 32+ char secret (distinct from refresh secret) |
| Authentication | `JWT_REFRESH_SECRET` | Cryptographically random 32+ char secret (distinct from access secret) |
| Authentication | `ACCESS_TOKEN_TTL` | Access token lifetime (e.g., `15m`) |
| Authentication | `REFRESH_TOKEN_TTL` | Refresh session lifetime (e.g., `7d`) |
| Security | `COOKIE_SECURE` | `false` for local HTTP, **must be `true` in production** |
| Security | `COOKIE_SAME_SITE` | `lax`, `strict`, or `none` (`none` requires `COOKIE_SECURE=true`) |
| Security | `CORS_ORIGIN` | Comma-separated allowed frontend origins (HTTPS only, non-localhost in production) |
| Security | `RATE_LIMIT_WINDOW_MS` | Rate-limit window in ms (default `900000`) |
| Security | `RATE_LIMIT_MAX` | Max global API requests per window (default `300`) |
| Security | `AUTH_RATE_LIMIT_MAX` | Max auth requests per window (default `30`) |
| Security | `LOG_LEVEL` | `debug`, `info`, `warn`, `error`, or `silent` |
| Frontend | `CLIENT_URL` | Frontend application URL (HTTPS required in production) |
| Frontend | `API_BASE_URL` | Public API base URL consumed by the client (e.g., `http://localhost:5000/api/v1`) |

## 3. MongoDB Atlas Configuration

1. Create a MongoDB Atlas cluster (Atlas clusters run as replica sets by default, supporting DevFlow's multi-document ACID transactions).
2. Create a database user with read/write access to your target database (`MONGODB_DB_NAME`).
3. Configure Network Access in Atlas to allow your development IP or production host egress IPs.
4. Copy the Node.js SRV connection string (`mongodb+srv://...`) into `MONGODB_URI` in the root `.env` and set `MONGODB_DB_NAME` (e.g., `devflow_dev`).
5. On startup, the backend connects using explicit timeouts (`serverSelectionTimeoutMS: 10000`, `connectTimeoutMS: 10000`, `socketTimeoutMS: 45000`), `retryWrites: true`, `retryReads: true`, verifies connectivity with `admin().command({ ping: 1 })`, and refuses to start if the database is unreachable (it never falls back silently to local MongoDB).
6. Readiness health check `GET /api/v1/ready` actively pings MongoDB and returns `200` (`connected`) or `503` (`disconnected`).

### Optional Local Replica-Set Fallback (Development Only)

If developing offline without Atlas:
- **Docker Compose**: `docker compose up -d` (starts `mongo:7` replica set `rs0` on `127.0.0.1:27017`).
- **Built-in helper**: `npm run dev:mongo` (stores local dev data in `.mongo-data/`).

## 4. Seeding Local Sample Workspace Data (Non-Production Only)

```bash
npm run seed
```

- Refuses execution if `NODE_ENV=production` or if `MONGODB_URI`/`MONGODB_DB_NAME` references a production database.
- Safe to execute repeatedly (idempotent; creates zero duplicates).
- Never prints credentials to console logs; passwords are stored solely as `bcryptjs` hashes in MongoDB.

### Local Assessment / Development Account Credentials

Use these accounts strictly in local development environments (never enable seeded accounts in production):

| Email | Name | Global Role | Local Password | Project Access |
| --- | --- | --- | --- | --- |
| `superadmin@devflow.app` | Chandrama Yadav | Super Admin (`admin`) | `Chandrama@12345` | Owner of `CORE` & `BILL`, Manager of `WEB` |
| `anish@devflow.app` | Anish | Member (`user`) | `Anish@12345` | Manager of `CORE` & `BILL` |
| `anshu@devflow.app` | Anshu | Member (`user`) | `Anshu@12345` | Owner of `WEB` |
| `suraj@devflow.app` | Suraj | Member (`user`) | `Suraj@12345` | Developer in `CORE` & `WEB` |
| `riyansh@devflow.app` | Riyansh | Member (`user`) | `Riyansh@12345` | Developer in `CORE` |

## 5. Development & Production Commands

```bash
# Local development (API + Vite client)
npm run dev

# Production build and start from repository root
npm run build
npm start
```

In production hosting platforms, configure all environment variables directly in the platform's secret manager (do not upload `.env`). Startup validation enforces HTTPS URLs, `COOKIE_SECURE=true`, distinct non-placeholder 32+ character JWT secrets, and a valid non-placeholder `MONGODB_URI`.

## 6. Verification Commands

```bash
npm run lint
npm run typecheck
npm run test
npm run test:coverage
npm run test:integration
npm run test:e2e
npm run openapi:validate
npm run seed:verify
npm run build
npm audit --omit=dev
```

Automated tests (`test:integration`, `seed:verify`, `test:e2e`) automatically run against isolated `MongoMemoryReplSet` instances so your Atlas or development database is never modified.
