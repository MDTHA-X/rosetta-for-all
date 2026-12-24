# Security

This page lists each security measure in the API, where it lives in the code, and how it is tested. The latest test run is in [security-test-results.md](security-test-results.md).

Run the tests yourself:

```bash
cd server
npm run test:security                                   # prints PASS/FAIL per check
npm run test:security -- --report ../docs/security-test-results.md   # also writes the table
```

The test starts its own server on SQLite with a fresh self-signed certificate, so it does not touch a running server. It needs `openssl`, which comes with Git for Windows, macOS and Linux. CI runs it on every push and adds the table to the run summary.

## 1. HTTPS and the HTTP redirect

**Where:** `server/server.js` (`loadTls`, `redirectApp`, `FORCE_HTTPS`), `server/scripts/makeCert.js`.

There are two ways to run HTTPS:

| Setup | How | What happens to plain HTTP |
|---|---|---|
| The API serves TLS itself | Set `SSL_KEY_FILE` and `SSL_CERT_FILE`. HTTPS listens on `HTTPS_PORT` (default 5443). | `PORT` (default 5001) answers every request with **308 Permanent Redirect** to the same path on HTTPS. 308 keeps the method and body, so a POST stays a POST. |
| A reverse proxy (nginx, Caddy) handles TLS | Set `TRUST_PROXY=1` and `FORCE_HTTPS=1`. | The API redirects any request that didn't arrive over HTTPS (`X-Forwarded-Proto`), except `/api/health`. The proxy should also redirect port 80 (see [DEPLOYMENT.md](DEPLOYMENT.md)). |

For local HTTPS:

```bash
cd server
npm run certs        # makes certs/key.pem and certs/cert.pem for localhost (git-ignored)
SSL_KEY_FILE=certs/key.pem SSL_CERT_FILE=certs/cert.pem npm start
# https://localhost:5443/api/health   (browsers warn: the certificate is self-signed)
# http://localhost:5001/api/health  → 308 to https://localhost:5443/api/health
```

On a real server use a certificate from Let's Encrypt (see [DEPLOYMENT.md](DEPLOYMENT.md)). Never commit a private key: `*.pem`, `*.key` and `server/certs/` are git-ignored.

**Tested:** HTTP GET and POST get 308 with the HTTPS `Location`; HTTPS answers with a certificate valid for `localhost`.

## 2. Rate limiting on authentication

**Where:** `server/middleware/rateLimiter.js`, `server/routes/authRoutes.js`.

| Endpoint | Limit per IP address | When it's over |
|---|---|---|
| `POST /api/auth/login` | 10 requests per 3 minutes | `429` with `{"error":"Too many requests","message":"…","retryAfterSeconds":180}` and `RateLimit-*` headers |
| `POST /api/auth/register` | 20 requests per hour | `429` with `retryAfterSeconds: 3600` |

The address comes from the TCP connection. `X-Forwarded-For` is only trusted when `TRUST_PROXY` is set, so a client can't make up a new address on every try. Both clients show a countdown clock while the limit is in force.

**Tested:** the 11th login in the window gets 429 even with a different `X-Forwarded-For` on every try (security test, and the Newman runner).

## 3. Security headers with Helmet

**Where:** `server/server.js` (`helmet(...)`).

| Header | Value | Why |
|---|---|---|
| `Content-Security-Policy` | `default-src 'none'; frame-ancestors 'none'` | The API only returns JSON, so nothing may load or frame it |
| `Strict-Transport-Security` | `max-age=31536000; includeSubDomains` | Browsers use HTTPS for a year after the first visit (ignored over plain HTTP) |
| `X-Content-Type-Options` | `nosniff` | JSON is never run as a script |
| `X-Frame-Options` | `SAMEORIGIN` | Older browsers: no framing by other sites |
| `Referrer-Policy` | `no-referrer` | URLs aren't leaked to other sites |
| `Cross-Origin-Opener-Policy`, `Cross-Origin-Resource-Policy` | `same-origin` | Isolation from other origins |
| `X-Powered-By` | removed | Doesn't advertise Express |

**Tested:** each header is checked on `/api/health`.

## 4. Input sanitising and injection

**Where:** `server/middleware/sanitize.js`, `server/models/*.js`, `server/utils/validation.js`, the controllers.

| Attack | Defence |
|---|---|
| SQL injection | Every query uses `?` placeholders (mysql2 and sqlite3), so user text is never part of the SQL. Names like `Robert'); DROP TABLE players;--` are stored as plain text. |
| Objects in place of text (`{"username": {"$gt": ""}}`) | `sanitize.js` refuses any value that isn't a string, number, boolean or null (or an array of those): **400**. A driver could otherwise turn an object into SQL. |
| Objects in the query string (`?tournament_id[$gt]=0`) | The query parser is set to `simple`, so brackets stay plain text. |
| Prototype pollution (`"__proto__": {...}`) | Keys `__proto__`, `constructor` and `prototype` are refused: **400**. |
| Hidden characters | NUL and other control characters are removed from all text. Tabs and line breaks are kept. |
| Huge requests | JSON and form bodies are limited to 100 KB (**413**). Any one field is limited to 5,000 characters. |
| Bad values | Each field is checked: names up to 100 characters, ratings 0–3500, time controls like `10+5`, 1–20 rounds, slug format, valid emails, passwords of 8–128 characters. |
| Cross-site scripting | The API returns JSON only (`Content-Type: application/json` with CSP `default-src 'none'`). The web client escapes every value it puts on the page (`h` template in `client/public/js/util.js`), and React Native renders text, not HTML. |
| Leaking internals | Errors return a short message. Database errors and stack traces stay in the server log. |

**Tested:** SQL injection in login, object injection, `__proto__`, broken JSON, an oversized body, a query-string object, SQL and HTML in player names, control characters, and an out-of-range rating.

## 5. CORS with an origin allowlist

**Where:** `server/server.js` (`allowedOrigins`).

Browsers may call the API only from:

- `http://localhost:3000` and `http://127.0.0.1:3000` (web client)
- `http://localhost:8081`, `http://127.0.0.1:8081`, `http://localhost:19006` (Expo / React Native dev)
- whatever `CLIENT_URL` lists (comma-separated, e.g. `https://chess.example.com`)

A request from any other origin gets no `Access-Control-Allow-Origin` header, so the browser blocks the response. Native apps and tools such as curl or Postman send no `Origin` and are not affected. `CLIENT_URL=*` turns the allowlist off and is not recommended.

**Tested:** an allowed origin gets the header; `https://evil.example` gets none, including on a preflight.

## 6. Authentication and authorisation

See [AUTH.md](AUTH.md) for the endpoints. In short:

- Passwords are hashed with bcrypt (10 rounds). Responses never include the hash.
- Login returns a JWT (HS256, 7 days) signed with `JWT_SECRET`. In production the server won't start without it. Tokens with another algorithm, including `none`, are refused.
- The role is read from the database on every request, so removing someone's super-admin role takes effect at once.
- A wrong password and an unknown account get the same answer, so login can't be used to find accounts.
- Arbiters can only change tournaments they are assigned to. A request that names one tournament but points at another tournament's pairing, round or player gets 400.

**Tested:** no token, malformed, wrong-secret, `alg: none` and expired tokens all get 401; arbiter versus super admin permissions; sign-up checks; bcrypt storage.

## Settings that matter for security

| Variable | Default | Notes |
|---|---|---|
| `JWT_SECRET` | none; required in production | Long random value, e.g. `openssl rand -hex 32` |
| `ADMIN_USERNAME`, `ADMIN_PASSWORD` | `admin`, random | First super admin, made only when there are no accounts |
| `CLIENT_URL` | none | Extra allowed origins |
| `TRUST_PROXY` | off | Number of proxy hops; only set it behind a proxy |
| `FORCE_HTTPS` | off | `1` behind a TLS proxy |
| `SSL_KEY_FILE`, `SSL_CERT_FILE`, `HTTPS_PORT` | off, 5443 | The API serves HTTPS itself |
| `ALLOW_REGISTRATION` | on | `0` closes sign-up (403) |

## Known limits

- The rate limiter keeps its counts in memory. With several API instances behind a load balancer, each one counts separately; a shared store (Redis) would be needed.
- Tokens can't be revoked before they expire, except by deleting the account or changing `JWT_SECRET`, which logs everyone out.
- `docker-compose.yml` still uses a fixed MySQL root password for local use. Change it for a real server.
