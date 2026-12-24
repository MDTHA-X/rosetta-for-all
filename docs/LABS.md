# Lab tasks: where each one is done

A map from every task in the lab sheet to the code, test or document that covers it. "Team" marks tasks that only the team can do, because they need people or a real server.

## Lab 1

| Task | Status | Where |
|---|---|---|
| Create a team of four students | Team | Add the members as collaborators (**GitHub → Settings → Collaborators**) and list them in the README. Each member should commit under their own name. |
| Set up Git and GitHub | Done | This repository; branches and pull requests into `main`. [COMMANDS.md](COMMANDS.md) covers set-up. |
| Basic Git, GitHub and Linux commands | Done | [COMMANDS.md](COMMANDS.md) |
| Set up a Linux server | Guide ready; Team | Step-by-step for Ubuntu with SSH keys, firewall, Docker, nginx and HTTPS: [DEPLOYMENT.md](DEPLOYMENT.md). The server itself has to be rented and set up by the team. |
| CI/CD pipeline with Docker | Done | `.github/workflows/ci.yml`. CI: tests, security tests, JMeter, Docker image builds and a Docker Compose smoke test on MySQL. CD: the `deploy` job pulls and restarts on the server over SSH once the `DEPLOY_*` secrets are set ([DEPLOYMENT.md §5](DEPLOYMENT.md#5-automatic-deploys-from-github-actions-cd)). |

## Lab 2

| Task | Status | Where |
|---|---|---|
| Install and explore Postman | Team | Import `postman/rosetta_collection.json` and `postman/rosetta_environment.json` into Postman. Set `adminUsername` and `adminPassword` in the environment. |
| Postman test scripts for API endpoints | Done | `postman/rosetta_collection.json`: 48 requests in 8 folders, 88 assertions |
| Run Postman tests with Newman (CLI) | Done | `cd server && npm run test:newman` (`server/scripts/runNewman.js`) |
| Newman tests in the CI/CD pipeline | Done | `test-and-verify` job in `ci.yml`, on MySQL. JUnit report uploaded as an artifact. |
| Install and set up JMeter | Done | `loadtest/rosetta_load_test.jmx` (JMeter 5.6.3). CI installs JMeter with a checksum check. |
| Run load tests and document results | Done | [LOAD_TEST.md](LOAD_TEST.md); `loadtest/run.sh`; CI `load-test` job |

## Lab 3

| Task | Status | Where |
|---|---|---|
| Database as a Docker service with Docker Compose | Done | `docker-compose.yml` (`mysql` service with a volume and health check) |
| Database schema for the entity | Done | `server/schema.sql` (MySQL), `server/schema_sqlite.sql`, `server/scripts/initDb.js` |
| MVC architecture | Done | `server/models/`, `server/controllers/`, `server/routes/`; the views are the web client (`client/public`) and the React Native app (`client/src`) |
| Create | Done | `POST /api/tournaments`, `POST /api/players`, `POST /api/rounds/generate`, `POST /api/admins` |
| Read (all / by id) | Done | `GET /api/tournaments`, `GET /api/tournaments/:id`, `GET /api/players?tournament_id=`, `GET /api/rounds?tournament_id=` |
| Update | Done | `PUT /api/tournaments/:id`, `PUT /api/players/:id`, `POST /api/rounds/pairings/result` |
| Delete | Done | `DELETE /api/tournaments/:id`, `DELETE /api/players/:id`, `DELETE /api/rounds/:id`, `DELETE /api/admins/:id` |
| Test all CRUD endpoints with Postman | Done | Collection folders 4 (tournaments), 5 (players), 6 (rounds), 8 (deletes) |
| Document endpoints with sample requests and responses | Done | [API.md](API.md) |

## Lab 5

| Task | Status | Where |
|---|---|---|
| User model and table | Done | `admins` table; `server/models/Admin.js` |
| Fields: id, name, email, password, role | Done | `id`, `name`, `email`, `password_hash` (bcrypt) and the role in `is_super` (shown as `role: "super_admin"` or `"arbiter"`). Older databases get `name` and `email` added on start. |
| Registration endpoint | Done | `POST /api/auth/register` (`authController.register`) |
| Validate registration input | Done | `server/utils/validation.js`: name, email format, password length, matching confirmation |
| Check for an existing email | Done | 409 for a used email, in any letter case |
| Hash the password before storing | Done | bcrypt, 10 rounds |
| Login endpoint | Done | `POST /api/auth/login` |
| Verify email and password | Done | Login takes an email or a username |
| JWT after login | Done | HS256, 7 days, signed with `JWT_SECRET` |
| Authentication middleware | Done | `verifyToken`, `requireLogin` in `server/middleware/auth.js` |
| Protect CRUD endpoints | Done | Every create, update and delete needs a token; reads are public |
| User roles | Done | Super admin and arbiter (user) |
| Role-based access control | Done | `requireSuperAdmin`, `requireTournamentAdmin` |
| Test registration and login in Postman | Done | Collection folders 1 and 2 |
| Test protected endpoints with valid, invalid and missing tokens | Done | Collection folder 3; security test (also forged, `alg: none` and expired tokens) |
| Test authorisation with different roles | Done | Collection folder 7; security test "Roles" checks |
| Document auth endpoints with samples | Done | [AUTH.md](AUTH.md) |

## Lab 6

| Task | Status | Where |
|---|---|---|
| HTTPS with an SSL certificate, redirect HTTP | Done | `server/server.js`; `npm run certs` for local; Let's Encrypt with nginx in [DEPLOYMENT.md](DEPLOYMENT.md) |
| Rate limiting on authentication endpoints | Done | `server/middleware/rateLimiter.js`: login 10 per 3 min, sign-up 20 per hour |
| Security headers with Helmet | Done | `server/server.js` |
| Sanitise input against injection | Done | `server/middleware/sanitize.js`, parameterised queries, field validation |
| CORS with an origin allowlist | Done | `server/server.js`; `CLIENT_URL` |
| Test and document all security measures | Done | `npm run test:security` (54 checks, runs in CI); [SECURITY.md](SECURITY.md); [security-test-results.md](security-test-results.md) |
