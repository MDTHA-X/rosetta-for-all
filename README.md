# 🏆 Rosetta For All

> **Modern Swiss Tournament Management Platform**  
> *React Native Client • Node.js Express (MVC) Server • MySQL Database • Docker & CI/CD Pipeline*

[![Node.js](https://img.shields.io/badge/Node.js-18%2B-339933?style=for-the-badge&logo=nodedotjs&logoColor=white)](https://nodejs.org/)
[![React Native](https://img.shields.io/badge/React%20Native-0.76-61DAFB?style=for-the-badge&logo=react&logoColor=black)](https://reactnative.dev/)
[![MySQL](https://img.shields.io/badge/Database-MySQL%208.0-4479A1?style=for-the-badge&logo=mysql&logoColor=white)](https://www.mysql.com/)
[![Docker](https://img.shields.io/badge/Docker-Compose-2496ED?style=for-the-badge&logo=docker&logoColor=white)](https://www.docker.com/)
[![Postman / Newman](https://img.shields.io/badge/Testing-Newman%20Automated-FF6C37?style=for-the-badge&logo=postman&logoColor=white)](https://www.postman.com/)
[![License](https://img.shields.io/badge/License-MIT-green?style=for-the-badge)](LICENSE)

---

## 📖 Architecture & Overview

**Rosetta For All** is a full-stack, distributed platform designed for tournament organizers, chess arbiters, and competitive gaming leagues.

The system is decoupled into client and server components running on separate origins with full Cross-Origin Resource Sharing (CORS), strict authentication rate limiting, and containerized deployment.

```text
rosetta-for-all/
├── client/                      # React Native Mobile / Web Client
│   ├── src/
│   │   ├── components/          # Reusable UI Components (Header, PairingTable, StandingsTable, PlayerModal...)
│   │   ├── screens/             # Screen Views (Tournaments, Details, Login, Admins, Password...)
│   │   ├── services/            # API Service Layer (Axios / Fetch)
│   │   └── constants/           # Design System & Configuration (Theme, Colors, Endpoints)
│   ├── App.js                   # Root Component & Client Router
│   ├── package.json             # Client Dependencies
│   └── Dockerfile               # Client Container Configuration
│
├── server/                      # Node.js Express REST API (MVC Architecture)
│   ├── config/
│   │   └── db.js                # Database Connection Pool (MySQL with zero-config test fallback)
│   ├── models/                  # MVC Data Models (Admin, Tournament, Player, Round, Pairing)
│   ├── controllers/             # MVC Controllers (auth, admin, tournament, player, round)
│   ├── routes/                  # Express REST Routes
│   ├── middleware/              # Auth (JWT, roles), rate limiters, input sanitising
│   ├── utils/                   # Account field validation
│   ├── services/                # Dutch Swiss Pairing Engine & FIDE Scoring Engine (Buchholz, SB, TPR)
│   ├── scripts/                 # DB init, Newman runner, security tests, certificate maker
│   ├── schema.sql               # MySQL Database Schema
│   ├── package.json             # Server Dependencies
│   └── Dockerfile               # Server Container Configuration
│
├── postman/                     # Automated Newman Testing Suite
│   ├── rosetta_collection.json  # 48 requests in 8 folders: auth, sign-up, tokens, CRUD, rounds, roles
│   └── rosetta_environment.json # Postman Environment Configuration
│
├── loadtest/                    # JMeter load test plan, runner and result summariser
├── docs/                        # API, auth, security, load test, deployment and command guides
│
├── .github/workflows/           # CI/CD Pipeline
│   └── ci.yml                   # Tests, security tests, JMeter, Docker Compose smoke test, deploy
│
├── docker-compose.yml           # Full-Stack Orchestration (MySQL + Server + Client)
└── README.md
```

---

## 🚀 Key Features

### 1. React Native Client
- Built with standard React Native primitives (`View`, `Text`, `FlatList`, `TextInput`, `TouchableOpacity`, `Modal`).
- Modern glassmorphism dark/light design system with client-side theme switching.
- Dedicated tournament hub with tabs for **Pairings & Results**, **Official Standings**, **Players Roster**, and **Arbiter Delegations**.
- Handles 429 Too Many Requests errors with countdown and warning banners.

### 2. MVC Node.js Backend & MySQL Database
- **Model-View-Controller (MVC)** design pattern separating database access (`models/`), request handling (`controllers/`), and route dispatching (`routes/`).
- **MySQL 8.0** relational database with connection pooling, transaction safety, and foreign key cascades.
- Smart dual-driver abstraction (`server/config/db.js`) supporting automated SQLite fallback for local test runs without external daemons.

### 3. Authentication, Roles & Security
- **Sign-up and login:** `POST /api/auth/register` (name, email, password) and login with a username or email. Passwords are hashed with bcrypt; login returns a JWT.
- **Roles:** super admins manage everything; arbiters manage only the tournaments a super admin gives them. New sign-ups are arbiters with no tournaments.
- **Rate Limiting:** **10 logins per 3 minutes** and 20 sign-ups per hour per IP address.
- **HTTPS** with an HTTP → HTTPS redirect, **Helmet** security headers, input sanitising against SQL, object and prototype-pollution injection, and a **CORS allowlist**. Details in [docs/SECURITY.md](docs/SECURITY.md).

### 4. Swiss Pairing Engine & FIDE Tiebreaks
- **Dutch Swiss Algorithm:** Balances White/Black color allocations, respects color streaks, prevents repeat pairings, and handles odd-player byes.
- **Standings & Tiebreaks:**
  - Match Points (PTS)
  - Buchholz (BH) & Median Buchholz (BH-1)
  - Sonneborn-Berger (SB)
  - Koya System
  - Tournament Performance Rating (TPR)

---

## 🛠️ Getting Started

### Prerequisites
- Node.js (v18+)
- npm (v9+)
- Docker & Docker Compose (optional, for full containerization)

---

### Option 1: Docker Compose (Full Stack)

Run the entire application (MySQL 8.0 + Server on `:5001` + Client on `:3000`) with one command:

```bash
JWT_SECRET=$(openssl rand -hex 32) docker compose up --build
```

- **Client Application:** `http://localhost:3000`
- **Server API:** `http://localhost:5001`
- **MySQL Database:** `localhost:3306`

---

### Option 2: Local Development Setup

#### 1. Start the Server
```bash
cd server
npm install
node scripts/initDb.js   # Creates the tables and the first super admin
npm start                # Starts server on http://localhost:5001
```

#### 2. Run the tests
```bash
npm run test:newman     # Postman collection (48 requests, 88 assertions) + the login rate limit
npm run test:security   # 54 checks: HTTPS, Helmet headers, CORS, tokens, roles, sign-up, injection
```

#### 3. Load test (JMeter)
```bash
JMETER=/path/to/jmeter TOURNAMENT=1 ./loadtest/run.sh   # 10, 50 and 100 users, 60 s each
```
Results and how to read them: [docs/LOAD_TEST.md](docs/LOAD_TEST.md).

#### 4. HTTPS locally
```bash
npm run certs
SSL_KEY_FILE=certs/key.pem SSL_CERT_FILE=certs/cert.pem npm start   # https://localhost:5443
```

---

## 📚 Documentation

| Guide | What's in it |
|---|---|
| [docs/API.md](docs/API.md) | Every endpoint with sample requests and responses |
| [docs/AUTH.md](docs/AUTH.md) | Sign-up, login, tokens, roles and who can call what |
| [docs/SECURITY.md](docs/SECURITY.md) | Each security measure and how it is tested ([latest results](docs/security-test-results.md)) |
| [docs/LOAD_TEST.md](docs/LOAD_TEST.md) | JMeter plan, how to run it, and measured results |
| [docs/DEPLOYMENT.md](docs/DEPLOYMENT.md) | Linux server, Docker, nginx with Let's Encrypt, automatic deploys |
| [docs/COMMANDS.md](docs/COMMANDS.md) | Git, GitHub and Linux commands used in this project |
| [docs/LABS.md](docs/LABS.md) | Where each lab task is done in the repository |

---

## 🔑 First Admin Account

No default accounts ship with the app. On its first start, when the database has no admins, the server creates one super admin:

- The username is `ADMIN_USERNAME` (default `admin`).
- The password is `ADMIN_PASSWORD`. If that is not set, a random password is generated and printed **once** in the server log.

Log in with it, then add arbiters from **Account → Admins and arbiters**. Arbiters can also sign up themselves from the login page; a super admin then gives them a tournament. Passwords need at least 8 characters.

If an older database still has the old `admin`/`admin` or `mdtha`/`mdtha` accounts, the server prints a warning on start. Change those passwords.

### Environment variables

| Variable | Needed | What it does |
|---|---|---|
| `JWT_SECRET` | In production | Signs login tokens. The server refuses to start in production without it. In development a random secret is used, so logins end on restart. |
| `ADMIN_USERNAME`, `ADMIN_PASSWORD` | First start | The first super admin (see above). |
| `CLIENT_URL` | When the web client runs on another origin | Origins allowed by CORS, comma-separated. `http://localhost:3000` and the Expo ports are always allowed. |
| `TRUST_PROXY` | Behind a reverse proxy | Set to the number of proxy hops (usually `1`). Without it `X-Forwarded-For` is ignored, so it can't be used to dodge the login rate limit. |
| `FORCE_HTTPS` | Behind a TLS proxy | `1` redirects requests that didn't come over HTTPS. |
| `SSL_KEY_FILE`, `SSL_CERT_FILE`, `HTTPS_PORT` | To serve HTTPS directly | The API listens on `HTTPS_PORT` (5443) and plain `PORT` redirects to it. |
| `ALLOW_REGISTRATION` | Optional | `0` closes sign-up. |

For Docker, put `JWT_SECRET` (and optionally the admin variables) in a `.env` file next to `docker-compose.yml`.

### Tournament rules the API enforces

- Rounds are paired one at a time: round N+1 can only be paired after round N is completed.
- A round can be completed only when every board has a result.
- Results in a completed round are locked. Reopen the round to change them.
- Only the latest round can be reopened or undone.
- A player who has already been paired can't be deleted, because it would change other players' points. Set them to sitting out instead.
- Arbiters can only change tournaments they are assigned to. Super admins can change any tournament.

---

## 📄 License

This project is licensed under the [MIT License](LICENSE).
