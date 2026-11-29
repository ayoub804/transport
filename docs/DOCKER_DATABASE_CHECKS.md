# Docker, Linux, and Database Connection Checks

This guide verifies the local Docker-based setup on Windows. The PostgreSQL
container runs in Docker Desktop's Linux environment; it is not a separate
Ubuntu server, and the `postgres:16` image is not necessarily Ubuntu.

## Prerequisites

- Docker Desktop is installed and running.
- The project root `.env` exists and has valid local database settings.
- API dependencies have been installed with `npm install` from `api`.

If you have not created the root `.env` yet, from the project root run:

```powershell
Copy-Item .env.example .env
```

Open `.env` and replace placeholder values. The database URL credentials must
match `POSTGRES_USER`, `POSTGRES_PASSWORD`, and `POSTGRES_DB` in that file.
Never commit or share the real `.env`.

## 1. Start Docker services

Run in PowerShell from the project root:

```powershell
Set-Location C:\Users\ayoub\Desktop\transport
docker compose up -d
docker compose ps
```

Confirm that the `postgres` and `redis` services are running. PostgreSQL is
published to Windows on port `5432`; Redis is published on port `6379`.

To inspect service startup logs:

```powershell
docker compose logs --tail 50 postgres
docker compose logs --tail 50 redis
```

## 2. Verify Linux container and PostgreSQL installation

Run these commands from the project root:

```powershell
docker compose exec postgres sh -c 'cat /etc/os-release'
docker compose exec postgres postgres --version
```

The first command identifies the Linux distribution in the container; the
second confirms the PostgreSQL version. The official PostgreSQL container
typically uses Debian-based Linux. This demonstrates PostgreSQL running in a
Linux container, not PostgreSQL installed directly on Windows or on a separate
Ubuntu server.

## 3. Check database readiness and configuration

Run from the project root:

```powershell
docker compose exec postgres sh -c 'pg_isready -U "$POSTGRES_USER" -d "$POSTGRES_DB"'
docker compose exec postgres sh -c 'psql -U "$POSTGRES_USER" -d "$POSTGRES_DB" -c "SELECT version(); SHOW port; SHOW listen_addresses; SHOW hba_file;"'
```

`pg_isready` should report that PostgreSQL is accepting connections. The SQL
command prints the server version, configured port, listen addresses, and
active `pg_hba.conf` file path.

## 4. Test network connectivity from Windows

Run from the API directory:

```powershell
Set-Location C:\Users\ayoub\Desktop\transport\api
npm run test:network
```

Expect TCP `PASS` for `localhost:5432` and `localhost:6379`. Ping results may
depend on Windows and network settings. An SSH check skipped because `SSH_HOST`
is not configured is expected for this local Docker setup.

## 5. Test Node.js to PostgreSQL

Run from the API directory:

```powershell
Set-Location C:\Users\ayoub\Desktop\transport\api
npm run test:db
```

This test uses the project's Prisma client and `DATABASE_URL` to run database
queries, create/write/read/delete a temporary table inside a transaction that
is rolled back, and list tables in the public schema. A successful result
verifies the Node.js-to-PostgreSQL connection without leaving test data behind.

If this is a fresh database and the application tables do not exist yet,
initialize it from the API directory:

```powershell
npm run prisma:generate
npm run prisma:migrate
npm run prisma:seed
```

The seed command inserts local development accounts and related sample data.

## 6. Run the full connection suite

To include the API endpoint check, keep the Docker services running and start
the API in a separate PowerShell terminal:

```powershell
Set-Location C:\Users\ayoub\Desktop\transport\api
npm run start:dev
```

In another terminal, run:

```powershell
Set-Location C:\Users\ayoub\Desktop\transport\api
npm run test:connections
```

The suite checks network, database, Redis, and then the API. It stops at the
first critical failure. The API test expects `/health` and checks Swagger at
`/api/docs` if it is available.

## 7. Optional: inspect tables with psql

From the project root:

```powershell
Set-Location C:\Users\ayoub\Desktop\transport
docker compose exec postgres sh -c 'psql -U "$POSTGRES_USER" -d "$POSTGRES_DB"'
```

At the `transport=#` prompt, type one command at a time:

```text
\dt
```

```sql
SELECT * FROM "User";
```

```sql
SELECT * FROM "Trip";
```

```sql
SELECT * FROM "Reservation";
```

Exit `psql` with:

```text
\q
```

## Troubleshooting

- **Container is stopped:** Start Docker Desktop, then run `docker compose up -d`.
- **Port check fails:** Run `docker compose ps` and inspect the logs. Check
  whether another local service is already using port 5432 or 6379.
- **Database connection fails:** Confirm the root `.env` `DATABASE_URL`
  matches the PostgreSQL user, password, and database configured for Compose.
- **Tables are missing:** Run the Prisma generate, migrate, and seed commands
  above from the `api` directory.
- **API check fails:** Start `npm run start:dev` in another terminal and verify
  the API is using the configured port (default 3001).

Stop the containers from the project root without deleting their stored data:

```powershell
docker compose down
```

Do not use `docker compose down -v` unless you intentionally want to delete
the database and Redis volumes.
