# Security test results

Run on 2026-12-24 with `npm run test:security` (Node v26.8.1, SQLite, HTTPS with a self-signed certificate).

**54 of 54 checks passed.**

| Area | Check | Result | Detail |
|---|---|---|---|
| HTTPS | HTTP request is redirected to HTTPS | Pass | 308 → https://localhost:5543/api/health |
| HTTPS | HTTP POST is redirected with 308, which keeps the method and body | Pass | 308 |
| HTTPS | API answers over HTTPS with a valid certificate for localhost | Pass | 200 |
| Headers | Strict-Transport-Security is set | Pass | max-age=31536000; includeSubDomains |
| Headers | Content-Security-Policy blocks everything (JSON API) | Pass | default-src 'none';frame-ancestors 'none' |
| Headers | X-Content-Type-Options is nosniff | Pass | nosniff |
| Headers | X-Frame-Options is set | Pass | SAMEORIGIN |
| Headers | Referrer-Policy is set | Pass | no-referrer |
| Headers | Cross-Origin-Opener-Policy is set | Pass | same-origin |
| Headers | X-Powered-By is removed | Pass | absent |
| CORS | Allowed origin (http://localhost:3000) gets Access-Control-Allow-Origin | Pass | http://localhost:3000 |
| CORS | Unknown origin gets no Access-Control-Allow-Origin | Pass | absent |
| CORS | Preflight from an unknown origin is not allowed | Pass | 200, no allow-origin |
| Auth | Super admin logs in and gets a token | Pass | 200, role super_admin |
| Tokens | No token: protected endpoint answers 401 | Pass | 401 Unauthorized: Authentication required |
| Tokens | Malformed token: 401 | Pass | 401 Unauthorized: Invalid token |
| Tokens | Token signed with another secret (forged super admin): 401 | Pass | 401 Unauthorized: Invalid token |
| Tokens | Unsigned token (alg "none"): 401 | Pass | 401 Unauthorized: Invalid token |
| Tokens | Expired token: 401 that says it expired | Pass | 401 Unauthorized: Your login has expired. Log in again. |
| Tokens | Valid token: /auth/me returns the account | Pass | 200 |
| Tokens | Valid super admin token: create tournament 201 | Pass | 201 |
| Sign-up | Valid sign-up: 201, role arbiter, email stored in lower case | Pass | 201 arbiter arbiter.my1h3fdv@example.com |
| Sign-up | Response has no password or hash | Pass |  |
| Sign-up | Password is stored as a bcrypt hash | Pass | $2b$10$… |
| Sign-up | Same email again (any case): 409 | Pass | 409 An account with this email already exists |
| Sign-up | Invalid email: 400 | Pass | 400 Enter a valid email address, like name@example.com |
| Sign-up | Password under 8 characters: 400 | Pass | 400 Use at least 8 characters for the password |
| Sign-up | Missing name: 400 | Pass | 400 Enter your name |
| Login | Login with email and password: 200 and a token | Pass | 200 |
| Login | Wrong password: 401 | Pass | 401 Invalid credentials |
| Login | Unknown account gets the same answer as a wrong password | Pass | 401 Invalid credentials |
| Injection | SQL injection in login is just a wrong login: 401 | Pass | 401 Invalid credentials |
| Injection | Object in place of text (operator injection): 400 | Pass | 400 "username" must be text, a number or true/false |
| Injection | __proto__ key (prototype pollution): 400 | Pass | 400 "__proto__" is not allowed in the request body |
| Injection | Broken JSON: 400 without internals | Pass | 400 The request body is not valid JSON |
| Injection | Body over 100 KB: 413 | Pass | 413 The request body is too large |
| Injection | Query-string object (?tournament_id[$gt]=0) is not expanded: 400, no data | Pass | 400 tournament_id is required |
| Injection | SQL in a player name is saved as plain text; players table intact | Pass | 201, list 200 |
| Injection | HTML in a name comes back as JSON text, not a page | Pass | application/json; charset=utf-8 |
| Injection | Control characters are removed (Ann\0a\a → Anna) | Pass | 201 "Anna" |
| Injection | Out-of-range rating: 400 | Pass | 400 Rating has to be a whole number from 0 to 3500 |
| Roles | Arbiter cannot create a tournament: 403 | Pass | 403 Forbidden: Super Admin access required |
| Roles | Arbiter cannot list accounts: 403 | Pass | 403 Forbidden: Super Admin access required |
| Roles | New arbiter cannot add players before a super admin gives them a tournament: 403 | Pass | 403 Forbidden: You are not assigned to manage this tournament |
| Roles | Arbiter cannot give themselves a tournament: 403 | Pass | 403 Forbidden: Super Admin access required |
| Roles | Super admin gives the arbiter tournament A: 200 | Pass | 200 |
| Roles | Arbiter can now add players to tournament A: 201 | Pass | 201  |
| Roles | Arbiter still cannot touch tournament B: 403 | Pass | 403 Forbidden: You are not assigned to manage this tournament |
| Roles | Arbiter naming tournament A to edit a player of B: 400 | Pass | 400 That item belongs to a different tournament |
| Roles | Arbiter can edit a player in their own tournament: 200 | Pass | 200  |
| Roles | Super admin can list accounts: 200, without password hashes | Pass | 200 |
| Rate limit | Login is limited to 10 tries per 3 minutes: 429 | Pass | 429 on try 6 of this batch |
| Rate limit | A new X-Forwarded-For on every try does not reset the limit | Pass | TRUST_PROXY not set |
| Rate limit | 429 says when to try again | Pass | retryAfterSeconds 180 |
