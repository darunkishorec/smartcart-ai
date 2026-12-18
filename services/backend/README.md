# SmartCart AI backend

Python/FastAPI backend for SmartCart AI. The legacy Spring Boot backend is recoverable from the `backup/python-fastapi-pre-migration` Git branch and is not present in the active working tree.

## Stack

- Python 3.13
- FastAPI + Uvicorn
- Pydantic v2
- PostgreSQL + SQLAlchemy 2.x + Alembic + Psycopg

## Local setup

1. Create the virtual environment and install dependencies:

   ```bash
   python -m venv .venv
   ./.venv/Scripts/python.exe -m pip install -r requirements.txt
   ```

2. Configure environment variables. Copy `.env.example` to `.env` and set `DATABASE_URL` for your PostgreSQL instance.

   For the local development cluster used during migration, `DATABASE_URL` is:

   ```text
   postgresql+psycopg://smartcart:smartcart@localhost:5433/smartcart
   ```

3. Run migrations:

   ```bash
   ./.venv/Scripts/python.exe -m alembic upgrade head
   ```

4. Seed development data:

   ```bash
   ./.venv/Scripts/python.exe scripts/seed_dev.py
   ```

5. Start the API:

   ```bash
   ./.venv/Scripts/python.exe run.py
   ```

The API listens on `http://localhost:8000`. Interactive docs are available at `/docs`, and the versioned API is mounted under `/api/v1`.

## Useful endpoints

- `GET /api/v1/health`
- `POST /api/v1/auth/register`
- `POST /api/v1/auth/login`
- `POST /api/v1/auth/refresh`
- `POST /api/v1/auth/logout`
- `GET /api/v1/users/me` (Bearer token)
- `GET /api/v1/products`
- `GET /api/v1/products/search?q=milk`
- `GET /api/v1/products/barcode/{barcode}`
- `GET /api/v1/products/{id}`
- `GET /api/v1/categories`
- `GET /api/v1/categories/{id}`
- `GET /api/v1/stores`
- `GET /api/v1/stores/{id}`
- `GET /api/v1/stores/{store_id}/inventory`
- `GET|POST /api/v1/admin/products`, `PUT|DELETE /api/v1/admin/products/{id}` (ADMIN/STAFF)
- `GET|POST /api/v1/admin/categories`, `PUT|DELETE /api/v1/admin/categories/{id}` (ADMIN/STAFF)
- `GET|POST /api/v1/admin/inventory`, `PUT /api/v1/admin/inventory/{id}`, `POST /api/v1/admin/inventory/{id}/adjust` (ADMIN/STAFF)
- `GET /api/v1/admin/users`, `PUT /api/v1/admin/users/{id}/status` (ADMIN/STAFF)

Demo credentials after `scripts/seed_dev.py`:

- Admin: `admin@smartcart.demo` / `demo1234`
- Customer: `customer@smartcart.demo` / `demo1234`

## Tests

```bash
./.venv/Scripts/python.exe -m pytest app/tests -q
```

Tests use `TEST_DATABASE_URL` (default `smartcart_test`) and create the schema via SQLAlchemy metadata for isolation.
