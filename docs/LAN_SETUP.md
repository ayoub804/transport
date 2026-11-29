# Opt-in LAN setup

This mode starts the Frontend and Backend on this Windows machine and keeps
using the existing local PostgreSQL container. It does not edit `.env`,
`web/.env.local`, Docker Compose, container settings, database contents, or
volumes. The ordinary local startup commands remain unchanged.

At inspection time, the ignored root `.env` points the ordinary API startup at
a hosted Neon database, while the existing Docker PostgreSQL container is a
separate database. The baseline API checks were read-only. LAN mode explicitly
overrides the database URL only for its API process to use the local Docker
container; it does not change or write to the hosted database configuration.

## Inspected baseline

- Original startup: `docker compose up -d` from the repository root, then
  `npm run start:dev` from `api` and `npm run dev` from `web`, each in its own
  PowerShell terminal.
- The Backend uses port 3001 by default and originally called `app.listen`
  without a hostname (the Node listener's wildcard behavior). The Frontend
  uses port 3000; Next.js reported the host's network URL as well as localhost.
- The browser uses same-origin `/api/backend` routes. Those server-side proxy
  and session routes use `API_BASE_URL` (default
  `http://localhost:3001`); the Backend-to-database URL is independently
  selected by the root `.env`.
- Compose services are `transport-postgres-1` (`postgres:16`, host port 5432,
  volume `transport_postgres_data`) and `transport-redis-1` (`redis:7`, host
  port 6379, volume `transport_redis_data`). Both ports are already published
  on all host interfaces by the existing Compose setup; this LAN change does
  not alter that mapping. No database or Redis container was recreated.
- The application host is Windows with Docker Desktop's Linux container
  runtime. The container is Linux; the host is not Linux.

## Address and services

`LAN_HOST_IP` must be the actual IPv4 assigned to this application-host
machine, in `192.168.1.1` through `192.168.1.254`. The launcher rejects blank
values, placeholders such as `192.168.1.X`, other subnets, network/broadcast
addresses, and addresses not assigned to this machine. Do not start LAN mode
until the host has an address in that range (a DHCP reservation is preferable
to an address that may change).

| Component | Host and port | Connection/configuration |
|---|---|---|
| Frontend | Windows application host, TCP 3000 | Clients open `http://<LAN_HOST_IP>:3000`; Next.js listens on all interfaces. |
| Backend | Same Windows host, TCP 3001 | `API_HOST=0.0.0.0`; `API_PORT` remains the configured port (3001 by default). |
| Frontend to Backend | Same application host, over its assigned LAN IP | Server-side session/proxy routes use `API_BASE_URL=http://<LAN_HOST_IP>:3001`. Browser API access remains same-origin through the Frontend proxy; auth cookies are unchanged. |
| Backend to PostgreSQL | Same Windows host to Docker Desktop's published port | LAN mode builds `DATABASE_URL` and `DATABASE_URL_UNPOOLED` for `127.0.0.1:<POSTGRES_PORT>` from the existing root `.env` Compose credentials. This is a same-host connection, not a client destination. |
| Backend to Redis | Same Windows host, TCP 6379 by default | The existing `REDIS_URL` is used; LAN mode does not change it. |

PostgreSQL remains the existing `postgres:16` container and
`transport_postgres_data` volume. The Frontend never connects to PostgreSQL.
No WebSocket endpoint or WebSocket client URL is configured in the current
application.

The database process is in a Linux container under Docker Desktop, but its
host is this Windows machine. This setup does **not** provide a separate Linux
host; if an assignment separately requires a Linux host, that requirement is
not met by a Linux container alone.

## Start LAN mode

Keep the current root `.env` with its existing Docker settings. Start Docker
Desktop, then from the repository root start the existing database container
without recreating it:

```powershell
docker compose start postgres redis
docker compose ps
```

Wait until PostgreSQL and Redis are healthy before starting the API.
`docker compose start` starts existing containers only; it does not create
replacements. If Docker Compose reports that a container does not exist, stop
and ask before using `docker compose up` because that can create a container.

In two PowerShell terminals opened at the repository root:

```powershell
.\scripts\start-lan.ps1 -Service api
```

In the second terminal:

```powershell
.\scripts\start-lan.ps1 -Service web
```

The launcher automatically discovers the address if exactly one valid
`192.168.1.X` address is assigned. It prints the Frontend login URL and
Backend health URL before starting. If multiple matching addresses are
assigned, pass the desired one with `-LanIp`.

The API launcher checks that the existing PostgreSQL port is reachable before
starting. If it is not, it reports the safe `docker compose start postgres redis`
command. It overrides database URLs only in the API process, targeting the
existing local Docker database; it never changes the ignored `.env` or
connects to a configured hosted database. Starting the Frontend does not
require PostgreSQL to be running; its data requests need the Backend. The
Frontend launcher supplies the LAN API URL only to its process. Both launchers restore their process
environment overrides when stopped. Press `Ctrl+C` in each terminal to stop
only the service started there.

The launcher adds `http://<LAN_HOST_IP>:3000` to the configured API CORS
origins and retains existing origins. Browser requests continue to use the
same-origin Frontend routes and preserve the existing HttpOnly, SameSite=Lax
cookie behavior. No CORS or authentication behavior is changed in the app.

## Verify from a second machine

After both services start, open the Frontend on a second device on the same
LAN at the login page, sign in with an existing account, then open the trips
page:

```text
http://<LAN_HOST_IP>:3000/login
http://<LAN_HOST_IP>:3000/trips
```

Replace `<LAN_HOST_IP>` with the actual address entered at startup. The
scheduled trips page should load its results through the Frontend's
server-side Backend proxy. The proxy intentionally returns HTTP 401 without
the normal session cookie. Do not use a database URL from the client.

The LAN URL uses HTTP. Most mobile browsers therefore block camera access on
the ticket-scanner page. Camera scanning from another device requires HTTPS
with a certificate trusted by that device. Until HTTPS is configured, use the
ticket-image upload or token-entry alternatives. Opening `localhost` on a
phone refers to the phone itself, not this application host.

From PowerShell on that second machine, the following read-only checks should
return a healthy database status and a trips JSON array:

```powershell
$LanIp = Read-Host 'Enter the application host assigned 192.168.1.X address'
Invoke-RestMethod "http://${LanIp}:3001/health"
$Trips = Invoke-RestMethod "http://${LanIp}:3001/trips"
"Trips returned: $(@($Trips).Count)"
```

If these connections time out, allow inbound TCP 3000 and 3001 on the Windows
Private profile, restricted to the local subnet. Do not open PostgreSQL port
5432 to client devices. If required, an administrator can add a narrowly
scoped Windows firewall rule:

```powershell
New-NetFirewallRule -DisplayName 'Transport LAN Dev' -Direction Inbound -Action Allow -Protocol TCP -LocalPort 3000,3001 -Profile Private -RemoteAddress LocalSubnet
```

Remove that optional rule with
`Remove-NetFirewallRule -DisplayName 'Transport LAN Dev'`. No firewall rule
was created by this task. The Compose file already publishes the database
port on all host interfaces; LAN mode does not change that mapping or the
database container, so keep PostgreSQL access blocked from client devices in
the host firewall.

## Return to local mode

Press `Ctrl+C` in both LAN terminals. Then use the original local commands:

```powershell
Set-Location C:\Users\ayoub\Desktop\transport
docker compose up -d
Set-Location api
npm run start:dev
```

In a second terminal:

```powershell
Set-Location C:\Users\ayoub\Desktop\transport
Set-Location web
npm run dev
```

The LAN launcher's database/API overrides are process-scoped and are not
written to the local configuration. Local mode therefore resumes using its
existing `.env` and `web/.env.local` settings.
