# SpeakFlow

SpeakFlow is a multilingual speech-to-text workspace for live microphone transcription and searchable transcript history. It combines a React/Vite dashboard, an Express API, PostgreSQL persistence through Sequelize, and Google's Gemini Live transcription API.

> Live speech recognition requires a valid Gemini API key on the backend. The frontend never receives or stores that key. A configured key alone does not guarantee provider access; Google may require billing to be enabled for the key's project.

## Current verification status

- **Verified:** The browser microphone connected through the backend relay and sent audio in the expected mono 16 kHz PCM16 format. The backend-to-Gemini live connection and setup also completed.
- **Not yet verified end to end:** Gemini has not returned actual transcription text, and transcript saving/history has not been verified from a live recording. Google closed the live session because billing is not enabled or the project is not eligible for the free tier. Enable billing for the Google Cloud project associated with the backend key, then repeat the live transcription and persistence checks.

## Features

- Stream microphone audio for incremental transcription (interim and finalized text).
- English and Hindi transcription with automatic language detection and Hindi-English code-switching.
- Pause, resume, stop, and save recordings with duration and timestamps.
- Create, search, filter, paginate, view, edit, and delete saved transcripts.
- UUID-based records, request validation, centralized safe API errors, and health/status endpoints.
- Responsive dashboard with loading, empty, and error states.

## Technology

- **Frontend:** React, Vite, JavaScript, React Router, Lucide icons, CSS
- **Backend:** Node.js, Express, Sequelize, PostgreSQL, Zod, WebSocket (`ws`)
- **Speech:** Google GenAI SDK and `gemini-3.5-transcribe-live`
- **Tests:** Jest, Supertest, mocked Gemini Live service, dedicated PostgreSQL test database

## Architecture

```text
Browser microphone
  └─ 16 kHz PCM16 over WebSocket ─> Express WebSocket relay
                                      └─ Gemini Live API (backend API key)
  <─ interim/final transcript events ─┘

React dashboard ── REST /api ──> Express controllers ── Sequelize ──> PostgreSQL
```

The backend relays audio and text events; audio is not saved by SpeakFlow. A completed transcript is persisted only when the user saves it. Live sessions are capped at nine minutes by the relay. The application does not currently authenticate individual users; deploy it only in an appropriately trusted environment until authentication and authorization are added.

## Repository layout

```text
backend/
  migrations/       Sequelize database migrations
  src/
    config/         Environment and database configuration
    controllers/    REST endpoint handlers
    middleware/     Validation and centralized errors
    models/         Sequelize models
    routes/         Health and transcription routes
    services/       Gemini Live client and WebSocket relay
  tests/            Jest/Supertest tests
frontend/
  src/
    components/     Shared shell and transcript list
    hooks/          Live microphone/transcription lifecycle
    lib/            REST and WebSocket client, formatters
    pages/          Overview, recording, history, transcript detail
    services/       Audio conversion utilities
```

## Requirements

- Node.js 20.19+ or 22.12+ (Vite 8 requirement)
- npm
- PostgreSQL (local or hosted)
- A Google Gemini API key for actual live recognition

## Local setup

### 1. Configure the backend

```powershell
Copy-Item backend\.env.example backend\.env
```

Set the connection strings and secret in `backend\.env` (do not commit that file):

```dotenv
NODE_ENV=development
PORT=3000
FRONTEND_ORIGIN=http://localhost:5173
DATABASE_URL=postgresql://<user>:<password>@localhost:5432/speakflow_db
TEST_DATABASE_URL=postgresql://<user>:<password>@localhost:5432/speakflow_test_db
GEMINI_API_KEY=<your-server-side-Gemini-key>
```

Create separate `speakflow_db` and `speakflow_test_db` databases. Never point `TEST_DATABASE_URL` at a production or development database.

### 2. Install and migrate

```powershell
Set-Location backend
npm ci
npm run db:migrate
```

Migrations are explicit; the application does not use destructive model synchronization. Run database tests only after the test database is created and configured.

### 3. Start the API and frontend

In one terminal:

```powershell
Set-Location backend
npm run dev
```

In a second terminal:

```powershell
Set-Location frontend
Copy-Item .env.example .env
npm ci
npm run dev
```

Open the Vite URL (default `http://localhost:5173`). The Vite development proxy forwards `/api` and WebSocket upgrades to `http://localhost:3000`. To use another local API port, set `VITE_API_TARGET` in `frontend\.env`.

The dashboard and CRUD API work without a Gemini key, but live recording stays unavailable until `GEMINI_API_KEY` is configured and the backend is restarted.

## Environment variables

| Variable | Location | Purpose |
|---|---|---|
| `NODE_ENV` | Backend | `development`, `test`, or `production` |
| `PORT` | Backend | HTTP/WebSocket server port; hosting providers may supply this |
| `FRONTEND_ORIGIN` | Backend | Exact browser origin allowed by CORS and the WebSocket origin check |
| `DATABASE_URL` | Backend | PostgreSQL URL for development/production |
| `TEST_DATABASE_URL` | Backend | Separate PostgreSQL URL used by automated tests |
| `GEMINI_API_KEY` | Backend only | Secret used by the Google GenAI SDK |
| `VITE_API_BASE_URL` | Frontend | API base including `/api`; use `/api` locally or the deployed API URL in production |
| `VITE_API_TARGET` | Frontend dev server | Vite proxy target, default `http://localhost:3000`; not a credential |

Both backend and frontend `.env` files are ignored by Git. Keep real credentials only in local environment files or hosting-provider secret settings.

## REST and live API

All REST endpoints use the `/api` prefix and JSON responses.

| Method | Path | Behavior |
|---|---|---|
| `GET` | `/api/health` | API health status |
| `GET` | `/api/live/status` | Whether Gemini Live is configured and the model name |
| `POST` | `/api/transcriptions` | Create a transcript; requires `title` and `transcriptText`; accepts optional `language` and non-negative integer `duration` |
| `GET` | `/api/transcriptions` | List transcripts with `page` (1-based), `limit` (1–100), `search`, and `language` filters |
| `GET` | `/api/transcriptions/:id` | Fetch one transcript by UUID |
| `PUT` | `/api/transcriptions/:id` | Update one or more of `title`, `transcriptText`, `language`, `duration` |
| `DELETE` | `/api/transcriptions/:id` | Delete a transcript; returns `204` |
| WebSocket | `/api/live` | Stream binary mono PCM16 audio at 16 kHz; JSON control messages: `pause`, `resume`, `stop` |

Create request example:

```json
{
  "title": "Project discussion",
  "transcriptText": "Recognized speech goes here.",
  "language": "English",
  "duration": 42
}
```

List responses contain `data` and `pagination` (`page`, `limit`, `totalItems`, `totalPages`). Invalid inputs and UUIDs return validation errors; missing records return `404`. Internal database or provider details are not included in client-facing errors.

## Tests and checks

Backend tests use `TEST_DATABASE_URL` exclusively:

```powershell
Set-Location backend
npm test
```

Frontend checks:

```powershell
Set-Location frontend
npm run lint
npm run build
```

The Gemini service is mocked in automated tests. A real speech-to-text session additionally requires a valid API key, an eligible Google project/billing tier, browser microphone permission, and a secure context in deployed environments. `/api/live/status` reports key configuration, not billing eligibility.

## Screenshots

Screenshots can be added here after a locally configured run. No deployment screenshots are included yet.

## Deployment preparation

### Render backend

The root `render.yaml` describes the backend web service. Its build installs development dependencies as well because the migration CLI is currently a development dependency. Connect a hosted PostgreSQL instance and configure the service environment:

- `NODE_ENV=production`
- `DATABASE_URL` from the hosted PostgreSQL provider
- `FRONTEND_ORIGIN` set to the exact deployed Vercel origin
- `GEMINI_API_KEY` stored as a Render secret
- Use the provider-supplied `PORT`

Set the Render health check to `/api/health`. Run `npm run db:migrate` from the backend service context against the production database before routing traffic. Do not run destructive schema synchronization.

### Vercel frontend

Create a Vercel project with the frontend directory as its root. Use `npm ci` for install and `npm run build` for build; output is `dist`. Set:

- `VITE_API_BASE_URL=https://<your-render-service>/api`

The API base must include `/api`. This URL is public configuration, not a secret. Set `FRONTEND_ORIGIN` on Render to the final Vercel domain so REST CORS and WebSocket origin validation both allow the app. Vercel and Render URLs must be replaced with actual provider-assigned values; none are assumed here.

Deployment, hosted database creation, provider account authorization, and an end-to-end live Gemini session have not been performed from this workspace.

## Limitations

- Authentication, per-user transcript access controls, and account management are not implemented.
- End-to-end Gemini transcription and live transcript persistence remain unverified while the associated Google project has a billing/free-tier restriction.
- The transcript language field is a user-selected label; the Live API performs automatic recognition but does not currently populate a detected-language code in this application.
- WebSocket sessions are limited to nine minutes; start a new session to continue.
- Browser microphone access requires permission and HTTPS outside localhost.
## Project Features

- Real-time microphone audio capture.
- WebSocket-based audio communication.
- Gemini Live API integration.
- PostgreSQL database integration.
- Transcription history dashboard.
- Backend API built using Node.js and Express.

## Testing

- Backend tests using Jest and Supertest.
- Frontend lint checks.
- Production build verification.
