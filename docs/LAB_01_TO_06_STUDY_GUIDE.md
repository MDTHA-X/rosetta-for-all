# Rosetta For All — Complete Lab 01–06 Study Guide (CSE-362)

Plain-English walkthrough of **every task from Lab 01 to Lab 06**, showing **what it is**, **why we do it**, **where it lives in your codebase**, and **how to verify or explain it in a viva**.

> **Team & Project Snapshot**
> - **Project:** Rosetta For All (Swiss-system chess tournament manager)
> - **Team (2):** MD Tanjim Hossen Ahad (Roll `340`, `MDTHA-X`) & Khadiza Akter (Roll `367`, `KHADIZA-X`)
> - **Repo & Domain:** `github.com/MDTHA-X/rosetta-for-all` · Production domain `https://rosettacr.i-inaya.com` (VPS `40.83.100.54`)

---

## System Architecture at a Glance

```mermaid
flowchart LR
  User["Browser / Mobile App"] -->|HTTPS 443| Nginx["Nginx Reverse Proxy\n(TLS via Let's Encrypt)"]
  Nginx -->|"/"| Client["Web Client Container\n127.0.0.1:3000"]
  Nginx -->|"/api/*"| Sanitize["Express Middleware\nHelmet + CORS + Sanitize + verifyToken"]
  Sanitize --> Routes["MVC Routes & Controllers\nserver/routes & controllers"]
  Routes --> Models["Parameterized Models\nserver/models/*.js"]
  Models -->|Production| MySQL["MySQL 8.0 Container\n127.0.0.1:3306"]
  Models -->|NODE_ENV=test| SQLite["Local SQLite\nserver/database.sqlite"]
```

---

## Lab 01 — Git, GitHub, Linux Server & Docker CI/CD

### Task 1: Form the Development Team
- **How it's done:** Both team members (`MDTHA-X` and `KHADIZA-X`) are added under **GitHub → Settings → Collaborators**. Work happens on feature branches (`design-refresh`, `final_ver`) and merges into `main` via Pull Requests.
- **Why:** Prevents two developers from overwriting each other's code on `main`.

### Task 2: Install & Configure Git + GitHub SSH
- **How it's done:** Set your local/global Git author name and email, generate an Ed25519 SSH key pair (`ssh-keygen -t ed25519`), add `~/.ssh/id_ed25519.pub` to GitHub SSH Keys, and clone the repository:
  ```bash
  git config --global user.name "MDTHA-X"
  git config --global user.email "tanjimxyt@gmail.com"
  ```
- **Why:** Every commit records who authored it, and SSH keys authenticate pushes without passwords.

### Task 3: Basic Linux, Git & GitHub CLI Commands
- **Where documented:** [`docs/COMMANDS.md`](docs/COMMANDS.md)
- **What you should know easily:**
  - **Navigation & inspection:** `pwd`, `ls -la`, `cd`, `cat`, `head`, `tail -f`, `grep -rn "JWT_SECRET" server/`
  - **Permissions & services:** `chmod 600 .env` (only owner reads secrets), `ss -tlnp` (check ports `3000`, `5001`, `3306`), `ps aux | grep node`, `curl -i http://localhost:5001/api/health`
  - **Git flow:** `git status` → `git switch -c branch-name` → `git add -A` → `git commit -m "..."` → `git push -u origin branch-name` → `gh pr create --base main`

### Task 4: Set Up & Harden the Linux VPS (`40.83.100.54`)
- **Where documented:** [`docs/DEPLOYMENT.md`](docs/DEPLOYMENT.md)
- **How it's done step by step:**
  1. Create a non-root user (`adduser deploy && usermod -aG sudo deploy`).
  2. Enable UFW firewall allowing only SSH (`OpenSSH`), HTTP (`80/tcp`), and HTTPS (`443/tcp`).
  3. Copy SSH key (`ssh-copy-id deploy@SERVER_IP`) and disable root/password SSH logins in `/etc/ssh/sshd_config` (`PasswordAuthentication no`, `PermitRootLogin no`).
  4. Install Docker Engine + Compose plugin, Git, Nginx, and Certbot.

### Task 5: Dockerize & Automate CI/CD Pipeline
- **Files:** [`server/Dockerfile`](server/Dockerfile), [`client/Dockerfile`](client/Dockerfile), [`docker-compose.yml`](docker-compose.yml), [`.github/workflows/ci.yml`](.github/workflows/ci.yml)
- **How it works:**
  1. `server/Dockerfile` builds a lightweight `node:20-alpine` image exposing port `5001`; `docker-compose.yml` runs `mysql` (8.0), `server`, and `client` together.
  2. On every `push` or `pull_request` to `main`, GitHub Actions runs **`.github/workflows/ci.yml`**:
     - **Job 1 (`test-and-verify`):** Spins up a real `mysql:8.0` container with a health check, installs server deps (`npm ci`), and runs `npm run test:newman` (API tests + login rate-limit check).
     - **Job 2 (`docker-build-check`):** Runs only after tests pass (`needs: test-and-verify`) and builds both Docker images (`rosetta-server:latest`, `rosetta-client:latest`) to ensure nothing breaks packaging.

---

## Lab 02 — Postman, Newman CLI & Apache JMeter Load Testing

### Task 1: Install & Explore Postman
- **Files:** [`postman/rosetta_collection.json`](postman/rosetta_collection.json) & [`postman/rosetta_environment.json`](postman/rosetta_environment.json)
- **How it's done:** Import both JSON files into Postman. The environment stores `baseUrl` (`http://127.0.0.1:5001/api`), credentials, and runtime variables (`authToken`, `arbiterToken`, `tournamentId`, `roundId`, `pairingId`) passed automatically from one request to the next.

### Task 2: Write Postman Test Scripts
- **What's inside:** **48 requests across 8 folders** containing **88 JavaScript assertions** (`pm.test(...)`, `pm.expect(...)`):
  1. **Health and login** (4) — `/api/health`, valid/invalid login, `/api/auth/me`
  2. **Sign-up** (6) — register (`201`), duplicate email (`409`), bad input (`400`), email login (`200`)
  3. **Protected endpoints** (4) — missing/malformed/tampered JWT (`401`)
  4. **Tournaments CRUD** (5) — create, read all/one, update, reject invalid time control
  5. **Players CRUD** (10) — add 4 players, list, update, reject invalid rating (`0–3500`), delete 5th player
  6. **Rounds & standings** (7) — Dutch Swiss pairing, enter results, complete round, verify Buchholz/SB/TPR standings, block deleting a paired player (`400`)
  7. **Roles (RBAC)** (8) — super admin delegates tournament to arbiter; arbiter allowed on assigned event, blocked (`403`) on tournaments/admins/unassigned events
  8. **Clean up** (4) — deletes test arbiter, signed-up user, and test tournament, verifying `404`

### Task 3: Run Postman Tests via Newman CLI
- **File:** [`server/scripts/runNewman.js`](server/scripts/runNewman.js)
- **Command:** `cd server && npm run test:newman`
- **How it works:** Boots Express (`startServer()`), creates a temporary `newman_runner` super admin with a random password, runs all 48 requests/88 assertions exporting JUnit XML (`server/newman-results.xml`), then sends **12 rapid wrong logins** to confirm HTTP `429 Too Many Requests` triggers after attempt 10, and cleans up.

### Task 4: Integrate Newman into CI/CD
- **File:** [`.github/workflows/ci.yml`](.github/workflows/ci.yml)
- **How it works:** The `test-and-verify` job runs `cd server && npm run test:newman` against a live MySQL container on every push/PR to `main`.

### Task 5 & 6: JMeter Setup, Execution & Results
- **Files:** [`loadtest/rosetta_load_test.jmx`](loadtest/rosetta_load_test.jmx), [`loadtest/run.sh`](loadtest/run.sh), [`loadtest/summarize.js`](loadtest/summarize.js), [`docs/LOAD_TEST.md`](docs/LOAD_TEST.md)
- **How the test plan works (3 thread groups):**
  - **Spectators:** Concurrent public reads (`/health`, `/tournaments`, `/rounds?standings=true`, `/players`) with 300 ms Gaussian think time.
  - **Arbiters:** 5 logged-in users calling `/auth/me` and `/tournaments` with Bearer tokens.
  - **Rate limit under load:** Fires 12 bad logins alongside user traffic and checks tries 1–10 return `401` while tries 11–12 return `429`.
- **Recorded benchmark results (`docs/LOAD_TEST.md`):** Across 4 runs (**98,427 total requests**), error rate stayed **`0.0%`**, scaling up to **`1,109.1 req/s`** (100 stress users, `18 ms` 99th-percentile latency). Heavy endpoints are `/api/rounds?standings=true` (recomputes FIDE tiebreaks) and authed reads (fresh DB lookup per request).

---

## Lab 03 — Docker MySQL, MVC Architecture & Full CRUD API

### Task 1: MySQL Database as a Docker Service
- **File:** [`docker-compose.yml`](docker-compose.yml)
- **How it's done:** Runs `mysql:8.0` container `rosetta_mysql`, stores data in persistent Docker volume `mysql_data`, auto-loads `./server/schema.sql` on first boot (`/docker-entrypoint-initdb.d/init.sql`), and uses a `mysqladmin ping` health check so the Node `server` container waits until `condition: service_healthy`.
- **Dual-driver convenience:** [`server/config/db.js`](server/config/db.js) uses MySQL in Docker/production and switches to SQLite (`server/database.sqlite`) when `NODE_ENV=test` or if MySQL isn't running locally.

### Task 2: Database Schema Design
- **File:** [`server/schema.sql`](server/schema.sql) (and [`server/schema_sqlite.sql`](server/schema_sqlite.sql))
- **Core tables & keys:**
  - `admins` (`id`, `username`, `name`, `email`, `password_hash`, `is_super`, `created_at`)
  - `tournaments` (`id`, `slug` UNIQUE, `name`, `type`, `time_control`, `rounds_count`, `status`, `admin_id` FK `ON DELETE SET NULL`)
  - `tournament_admins` (links arbiters to specific tournaments via M:N join)
  - `players` (`tournament_id` FK `ON DELETE CASCADE`, `UNIQUE(tournament_id, name)`, `rating`, `active`)
  - `rounds` (`UNIQUE(tournament_id, number)`, `status`) & `pairings` (`UNIQUE(round_id, board)`, `white_id`, `black_id`, `result`, `is_bye`, `bye_for_id`)
  - `login_limits` & `settings`

### Task 3: MVC Architecture Separation
- **Model (`server/models/*.js`):** Raw parameterized SQL (`?` placeholders) inside `Tournament.js`, `Player.js`, `Round.js`, `Pairing.js`, `Admin.js`.
- **Controller (`server/controllers/*.js`) + Services (`server/services/`):** Input validation, HTTP status codes (`200`/`201`/`400`/`404`), plus Swiss pairing engine (`pairingEngine.js`) and FIDE tiebreak scoring engine (`scoringEngine.js` — Buchholz, Median Buchholz, Sonneborn-Berger, TPR).
- **Routes (`server/routes/*.js`):** Maps `/api/tournaments`, `/api/players`, `/api/rounds`, `/api/admins`, `/api/auth` to controllers with auth middleware.
- **View (`client/public/` & `client/src/`):** Browser web app (`views/main.js`, `standings.js`, `pairings.js`, etc.) and React Native mobile screens consuming the JSON API.

### Task 4–7: CRUD Operations
| Operation | Endpoints | Key Business Logic |
|---|---|---|
| **Create** | `POST /api/tournaments`, `POST /api/players`, `POST /api/rounds/generate`, `POST /api/admins` | Validates slug format, unique name/slug, rating `0–3500`, generates color-balanced Swiss pairings |
| **Read** | `GET /api/tournaments`, `GET /api/tournaments/:id`, `GET /api/players?tournament_id=`, `GET /api/rounds?tournament_id=&standings=true` | Public reads return rosters, boards, and live computed standings |
| **Update** | `PUT /api/tournaments/:id`, `PUT /api/players/:id`, `POST /api/rounds/pairings/result` | Prevents lowering `rounds_count` below existing rounds; validates results (`1-0`, `0-1`, `1/2`, `+`, `-`, `0-0`) |
| **Delete** | `DELETE /api/tournaments/:id`, `DELETE /api/players/:id`, `DELETE /api/rounds/:id` | Cascade-deletes children on tournament removal; **blocks deleting a player who already has pairings** (`400`) to protect opponent tiebreaks |

### Task 8–9: Postman CRUD Testing & API Docs
- Verified via Folders 4, 5, 6, 8 in Postman/Newman and documented with request/response JSON samples in [`docs/API.md`](docs/API.md).

---

## Lab 04 — Domain Name Configuration (`rosettacr.i-inaya.com`)

### Task 1: DNS `A` Record
- Pointed subdomain **`rosettacr.i-inaya.com`** to VPS IP **`40.83.100.54`** via DNS `A` record (`TTL 300s`).
- Verified propagation: `dig +short rosettacr.i-inaya.com` → `40.83.100.54`.

### Task 2: Loopback Container Isolation & Domain `.env`
- In `.env` + `docker-compose.yml`:
  - `PUBLISH_IP=127.0.0.1` binds ports `3306`, `5001`, and `3000` only to loopback so attackers cannot bypass Nginx to hit MySQL or Express directly.
  - `CLIENT_URL=https://rosettacr.i-inaya.com` sets CORS allowlist.
  - `API_URL=https://rosettacr.i-inaya.com/api` passes `REACT_APP_API_URL` to `client/server.js`, which serves `/api-config.js` dynamically without rebuilding the frontend.
  - `TRUST_PROXY=1` and `FORCE_HTTPS=1` tell Express there is 1 Nginx hop in front.

### Task 3: Nginx Reverse Proxy (`/etc/nginx/sites-available/rosetta`)
- Routes `https://rosettacr.i-inaya.com/api/*` → `http://127.0.0.1:5001` (forwarding real `Host`, `X-Forwarded-For $remote_addr`, and `X-Forwarded-Proto $scheme`) and `/` → `http://127.0.0.1:3000`.
- Validated with `sudo nginx -t && sudo systemctl reload nginx`.

### Task 4 & 5: Let's Encrypt SSL, Redirect & Verification
- Issued free TLS certificate and enabled HTTP→HTTPS redirect via:
  ```bash
  sudo certbot --nginx -d rosettacr.i-inaya.com --redirect
  sudo certbot renew --dry-run
  ```
- Verified via `curl -I http://rosettacr.i-inaya.com/` (`301` → HTTPS), `curl https://rosettacr.i-inaya.com/api/health` (`200 OK`), `/api-config.js`, CORS headers, and `ss -tlnp` confirming only `80`/`443` listen publicly.

---

## Lab 05 — Authentication, JWT & Role-Based Access Control (RBAC)

### Task 1 & 2: User Table & Admin Model
- Stored in **`admins`** table (`id`, `username`, `name`, `email`, `password_hash`, `is_super`, `created_at`).
- [`server/models/Admin.js`](server/models/Admin.js) defines `Admin.roleOf()` (`1` → `'super_admin'`, `0` → `'arbiter'`) and `Admin.toPublic()`, which **strips `password_hash`** from every JSON response.

### Task 3–6: Registration (`POST /api/auth/register`)
- Implemented in [`server/controllers/authController.js`](server/controllers/authController.js):
  1. Validates `name`, `email`, optional `username`, `password` (8–128 chars), and `confirm_password` using shared rules in [`server/utils/validation.js`](server/utils/validation.js).
  2. Normalizes email to lowercase and rejects duplicates (`409 Conflict`).
  3. Hashes password with **`bcryptjs.hash(password, 10)`** (10 salt rounds).
  4. Saves account as `is_super = 0` (`arbiter` role) with zero tournaments until assigned by a super admin.

### Task 7–9: Login & JWT Issuance (`POST /api/auth/login`)
- Accepts **email or username** (`Admin.findForLogin`).
- Verifies password using `bcrypt.compare`. Wrong user and wrong password return the **exact same `401 Invalid credentials`** so callers cannot probe which emails exist.
- Signs an **`HS256` JWT valid for 7 days** (`generateToken` in [`server/middleware/auth.js`](server/middleware/auth.js)) using `process.env.JWT_SECRET` (required in production).

### Task 10–13: Auth Middleware & RBAC Matrix
- **`verifyToken` (global in `server.js`):** Extracts `Bearer <token>`, enforces `algorithms: ['HS256']` (stops `alg: none` forgery), and **queries `admins` fresh from the DB on every request** so role changes/demotions take effect immediately.
- **`requireLogin`:** Returns `401` on missing, invalid, or expired tokens (e.g., `PUT /api/auth/change-password`).
- **`requireSuperAdmin`:** Returns `403` unless `is_super` is `1` (controls Tournament Create/Update/Delete and `/api/admins` CRUD).
- **`requireTournamentAdmin`:** Guards Player and Round writes (`POST/PUT/DELETE`). Verifies target item's tournament matches claimed `tournament_id` (stops cross-tournament tampering with `400`), then allows Super Admins or Arbiters explicitly assigned in `tournament_admins`.

### Task 14–17: Verification & Documentation
- Tested by Postman/Newman Folders 1, 2, 3, 7 and `securityTest.js` (`201`/`409`/`400` sign-up, `401` on missing/bad/expired/`alg: none`/wrong-secret JWTs, `403` arbiter privilege checks, cross-tournament isolation).
- Documented with request/response payloads in [`docs/AUTH.md`](docs/AUTH.md).

---

## Lab 06 — Web Application Security & Hardening

### Task 1: HTTPS with SSL Certificate & HTTP Redirect
- **Local TLS:** `cd server && npm run certs` (`makeCert.js` generates self-signed certs); starting `server.js` with `SSL_KEY_FILE` & `SSL_CERT_FILE` serves HTTPS on port `5443` and runs an HTTP redirect server on `PORT` returning **`308 Permanent Redirect`** (unlike `301`/`302`, **`308` keeps POST requests as POST**).
- **Behind Nginx:** Setting `FORCE_HTTPS=1` redirects plain HTTP requests (except `/api/health`) to HTTPS with `308`.

### Task 2: Rate Limiting on Auth Endpoints
- File: [`server/middleware/rateLimiter.js`](server/middleware/rateLimiter.js)
- `authRateLimiter`: Caps `POST /api/auth/login` at **10 requests per 3 minutes** per IP → HTTP `429` with `retryAfterSeconds: 180`.
- `registerRateLimiter`: Caps `POST /api/auth/register` at **20 requests per hour**.
- Unless `TRUST_PROXY=1` is set, Express ignores `X-Forwarded-For` so attackers cannot forge IP headers to bypass the rate limit.

### Task 3: Security Headers Using Helmet
- Configured in [`server/server.js`](server/server.js) (`helmet(...)`):
  - `Content-Security-Policy: default-src 'none'; frame-ancestors 'none'` (strictest policy since API serves pure JSON)
  - `Strict-Transport-Security: max-age=31536000; includeSubDomains` (1-year HSTS)
  - `X-Content-Type-Options: nosniff`, `X-Frame-Options: SAMEORIGIN`, `Referrer-Policy: no-referrer`, `Cross-Origin-Opener-Policy: same-origin`
  - Removes `X-Powered-By` so Express version isn't leaked.

### Task 4: Input Sanitization & Injection Prevention
- Defense in depth across [`server/server.js`](server/server.js), [`server/middleware/sanitize.js`](server/middleware/sanitize.js), and [`server/models/*.js`](server/models):
  1. **Parameterized SQL:** All queries pass values through `?` placeholders—never string concatenation.
  2. **Flat query parsing:** `app.set('query parser', 'simple')` prevents `?id[$gt]=0` from turning into nested query objects.
  3. **Object injection & prototype pollution defense:** `sanitizeInput` rejects non-scalar JSON values (`{"username": {"$gt": ""}}`) and keys named `__proto__`, `constructor`, or `prototype` with `400`.
  4. **Size & control-byte bounds:** Strips NUL/control characters, caps fields at `5000` chars (`400`), and caps JSON/urlencoded payloads at `100kb` (`413`).

### Task 5: Restricted CORS Origin Allowlist
- Configured in [`server/server.js`](server/server.js): only permits origins in `allowedOrigins` (`localhost:3000`, `8081`, `19006`, `127.0.0.1:3000`, `8081`, plus comma-separated `CLIENT_URL` such as `https://rosettacr.i-inaya.com`). Unknown origins (e.g., `https://evil.example`) get no `Access-Control-Allow-Origin` header.

### Task 6: Security Test Suite & Documentation
- **File:** [`server/scripts/securityTest.js`](server/scripts/securityTest.js)
- **Command:** `cd server && npm run test:security`
- **Verified checks:** **54 / 54 passing assertions** covering HTTPS `308` redirect (3), Helmet headers (7), CORS allowlist (3), JWT tokens (8), sign-up & login (10), injection/oversized payloads (10), RBAC isolation (10), and login rate limiting + anti-header-spoofing (3). Recorded in [`docs/SECURITY.md`](docs/SECURITY.md) and [`docs/security-test-results.md`](docs/security-test-results.md).
