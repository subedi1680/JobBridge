# JobBridge

A React and Express job portal connecting job seekers and employers. Includes searchable jobs, saved opportunities, CV applications, hiring status tracking, messaging, moderation, and explainable matching.

## Run locally

Use Node 22.12 or newer (see `.nvmrc`). From the repository root:

```sh
docker compose up -d
cd backend
npm ci
```

Copy `backend/.env.example` to `backend/.env` and `frontend/.env.example` to `frontend/.env` without overwriting existing configuration. Generate separate random values for `JWT_SECRET` and `MESSAGE_ENCRYPTION_KEY` using the commands in the example. Configure SMTP if testing registration/reset emails. Never commit these files.

The local Compose services provide a single-node MongoDB replica set, Redis, and ClamAV, bound to loopback. Mongo transactions require the replica set. ClamAV can take several minutes to load its signatures; uploads deliberately fail when scanning is unavailable. This Compose setup is not a production deployment.

```sh
# Terminal 1, backend/
npm run dev
# Terminal 2, frontend/
npm ci
npm run dev
```

Frontend: `http://localhost:5173`. API readiness: `http://localhost:5000/api/health`.

## Synthetic demo

Set `ALLOW_DEMO_SEED=true`, a `DEMO_PASSWORD` of at least 16 characters (at most 72 UTF-8 bytes), and `DEMO_MONGODB_URI=mongodb://127.0.0.1:27017/jobbridge_demo_local`, then run `npm run seed:demo` from `backend/`. The seeder refuses remote or nonempty databases. Point `MONGODB_URI` at that same local database to view it.

Demo accounts: `employer@example.com` and `candidate@example.com`, using the password you supplied. Six fictional vacancies are clearly labelled. Do not use real applicant data for a portfolio demo.

Walkthrough: sign in as employer, post a role, sign in as candidate, filter/save/apply with a synthetic PDF, sign in as employer to review it, then view the updated status as the candidate. The application dialog supports session-scoped drafts and reuse of your own previously submitted CV. Capture screenshots/video only after this flow works in your configured environment; no public demo URL is claimed here.

## Verification

```sh
# backend/
npm test
npm run test:integration
node scripts/evaluateMatching.js
npm audit
# frontend/
npm run lint
npm test
npm run build
npm audit
```

Integration tests create and destroy their own temporary MongoDB replica set; they never connect to the configured application database. They exercise real HTTP routes, JWT verification, Mongoose, indexes, and transactions. SMTP, ClamAV responses, and expensive AI inference are isolated test doubles. Production scanner availability and real email delivery need separate operational checks. First run may download a MongoDB test binary.

GitHub Actions runs both packages' checks on pushes and pull requests. Local results do not imply hosted CI or deployed performance has already been verified.

## Architecture

```mermaid
flowchart LR
  Browser[React + React Router] --> API[Express API]
  API --> Auth[JWT + database session version]
  API --> Mongo[(MongoDB replica set)]
  API --> Redis[(Redis messaging quotas)]
  API --> Scanner[ClamAV]
  API --> SMTP[SMTP]
  API --> Matching[CV parser + skill aliases + local embeddings]
  Mongo --> Files[GridFS message attachments]
```

Public job discovery uses URL-backed filters and cancellable requests. Protected routes enforce both role and record ownership on the server. A unique partial index prevents duplicate live applications while permitting reapplication after withdrawal. Candidate profiles are visible only to employers with a non-withdrawn application relationship. Application lists exclude CV bytes; downloads have separate ownership and scanning checks.

Security and operational details: [security and deployment](docs/security-and-deployment.md). Matching limits and engineering case study: [engineering notes](docs/engineering-notes.md).
