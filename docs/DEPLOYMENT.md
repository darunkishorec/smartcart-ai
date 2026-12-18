# SmartCart AI Deployment Notes

## Local development

### Backend

```bash
cd services/backend
python -m venv .venv
.venv/Scripts/activate  # Windows
pip install -r requirements.txt
copy .env.example .env
alembic upgrade head
python scripts/seed_dev.py
uvicorn app.main:app --reload --port 8000
```

API docs: `http://localhost:8000/docs`

### Frontend

```bash
npm install
$env:VITE_API_URL="http://localhost:8000/api/v1"   # PowerShell
npm run dev:customer
```

Customer app: `http://localhost:5173`

## Required environment variables

Backend `.env`:

- `DATABASE_URL` — PostgreSQL connection string.
- `JWT_SECRET` — long random secret, minimum 32 bytes.
- `JWT_ACCESS_TOKEN_EXPIRE_MINUTES`, `JWT_REFRESH_TOKEN_EXPIRE_DAYS`.
- `CORS_ALLOWED_ORIGINS` — comma-separated frontend origins.
- `AI_API_KEY` — optional; required only for the shopping assistant.
- `AI_BASE_URL`, `AI_MODEL` — optional OpenAI-compatible provider settings.

Frontend:

- `VITE_API_URL` — backend API base URL including `/api/v1`.

## Docker

Backend image is defined in `services/backend/Dockerfile`. Build from the repo root context used by the Dockerfile, or from `services/backend` depending on its `COPY` paths. The frontend can be served by any static host or container after `npm run build`.

## Production checklist

- Use a managed PostgreSQL instance and run `alembic upgrade head` during deploy.
- Set a real `JWT_SECRET`; never commit `.env`.
- Serve the API over HTTPS and restrict `CORS_ALLOWED_ORIGINS` to the real frontend origin.
- Keep `AI_API_KEY` in a secrets manager; omit it to disable the assistant safely.
- The current auth rate limit is in-memory per process; use a shared limiter (e.g., Redis/nginx) when running multiple replicas.
- WebSocket connections are in-memory; add Redis/pub-sub before horizontal scaling.
- Run `pytest app/tests -q` and `npm run typecheck:customer` before release.
