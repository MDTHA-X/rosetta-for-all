# Authentication and authorisation

How accounts, logins, tokens and roles work, with real requests and responses. For tournaments, players and rounds see [API.md](API.md). For the security measures around them see [SECURITY.md](SECURITY.md).

## Accounts and roles

Accounts live in the `admins` table (`server/models/Admin.js`):

| Field | Type | Notes |
|---|---|---|
| `id` | integer | Primary key |
| `username` | text, unique | 3–50 letters, digits, `.`, `_`, `-`. Made from the email if sign-up doesn't give one |
| `name` | text | Up to 100 characters |
| `email` | text, unique | Stored in lower case; up to 254 characters |
| `password_hash` | text | bcrypt hash (10 rounds). Never sent back |
| `is_super` | 0 or 1 | The role: 1 is `super_admin`, 0 is `arbiter`. Responses also give it as `role` |
| `created_at` | integer | Unix time |

| Role | Can do |
|---|---|
| Anyone (no token) | Read tournaments, players, pairings and standings; sign up; log in |
| `arbiter` | The above, plus: add, edit and remove players, pair rounds, enter results, complete, reopen and undo rounds, but only in tournaments a super admin has given them; change their own password |
| `super_admin` | Everything: create, edit and delete tournaments, manage every tournament, create and delete accounts, give tournaments to arbiters |

A new sign-up is an `arbiter` with no tournaments, so it can't change anything until a super admin gives it one (`POST /api/tournaments/assign-admin`). Sign-up can be turned off with `ALLOW_REGISTRATION=0`.

### Who can call what

| Endpoint | No token | Arbiter | Super admin |
|---|---|---|---|
| `POST /auth/register`, `POST /auth/login` | ✓ | ✓ | ✓ |
| `GET /auth/me`, `POST /auth/logout` | ✓ (logged out) | ✓ | ✓ |
| `PUT /auth/change-password` | 401 | ✓ | ✓ |
| `GET` tournaments, players, rounds | ✓ | ✓ | ✓ |
| Players, rounds, results (create, update, delete) | 401 | Own tournaments only, else 403 | ✓ |
| Tournaments (create, update, delete), assign arbiters | 401 | 403 | ✓ |
| `/admins` (list, create, delete) | 401 | 403 | ✓ |

Checks are in `server/middleware/auth.js`: `requireLogin`, `requireSuperAdmin`, and `requireTournamentAdmin`. The last one also makes sure every pairing, round or player named in a request belongs to the tournament named, so an arbiter can't reach another tournament through an ID.

## Tokens

- `POST /auth/login` returns a JWT signed with HS256 using `JWT_SECRET`, valid for 7 days.
- Send it on every request as `Authorization: Bearer <token>` (or `x-access-token: <token>`).
- The token carries the account id. The role is read from the database on each request, so a change of role takes effect at once.
- Logging out is done by the client forgetting the token. `POST /auth/logout` exists for symmetry and always succeeds.
- Public pages still load with a bad or expired token; only endpoints that need a login answer 401, and they say why.

All endpoints are under `/api`. Every example below was produced by running it against the API; only IDs, emails and timestamps were tidied. In the examples:

```bash
API=http://localhost:5001/api        # or https://your-domain/api
TOKEN=eyJhbGciOiJIUzI1NiIsInR5…      # from POST /auth/login
```


## Endpoints

### `POST /api/auth/register`

**Who:** anyone (20 per hour per IP address)

Creates an arbiter account. Fields: `name` (required), `email` (required, unique in any letter case), `password` (8–128 characters), `confirm_password` (optional; must match), `username` (optional). It doesn't log in: call `/auth/login` next.

**Sign-up**

```bash
curl -X POST "$API/auth/register" \
  -H "Content-Type: application/json" \
  -d '{"name":"Nadia Rahman","email":"nadia@example.com","password":"queen-side-castle","confirm_password":"queen-side-castle"}'
```

Response `201` (headers: ratelimit-limit: 20, ratelimit-remaining: 19):

```json
{
  "success": true,
  "message": "Account created. Log in to continue. A super admin has to give you a tournament before you can manage one.",
  "user": {
    "id": 30,
    "username": "nadia",
    "name": "Nadia Rahman",
    "email": "nadia@example.com",
    "is_super": false,
    "role": "arbiter",
    "created_at": 1798111211
  }
}
```

**Invalid input: every problem is listed**

```bash
curl -X POST "$API/auth/register" \
  -H "Content-Type: application/json" \
  -d '{"name":"","email":"nadia@","password":"short"}'
```

Response `400` (headers: ratelimit-limit: 20, ratelimit-remaining: 18):

```json
{
  "error": "Enter your name",
  "errors": {
    "name": "Enter your name",
    "email": "Enter a valid email address, like name@example.com",
    "password": "Use at least 8 characters for the password"
  }
}
```

**Email already used (the check ignores letter case)**

```bash
curl -X POST "$API/auth/register" \
  -H "Content-Type: application/json" \
  -d '{"name":"Nadia R","email":"nadia@example.com","password":"another-password"}'
```

Response `409` (headers: ratelimit-limit: 20, ratelimit-remaining: 17):

```json
{
  "error": "An account with this email already exists",
  "errors": {
    "email": "An account with this email already exists"
  }
}
```

### `POST /api/auth/login`

**Who:** anyone (10 per 3 minutes per IP address)

`username` takes a username or an email address; `password` is the password. A wrong password and an unknown account get the same 401, so logins can't be used to find out which accounts exist.

**Login with an email**

```bash
curl -X POST "$API/auth/login" \
  -H "Content-Type: application/json" \
  -d '{"username":"nadia@example.com","password":"queen-side-castle"}'
```

Response `200` (headers: ratelimit-limit: 10, ratelimit-remaining: 9):

```json
{
  "success": true,
  "token": "eyJhbGciOiJIUzI1NiIsInR5…",
  "user": {
    "id": 30,
    "username": "nadia",
    "name": "Nadia Rahman",
    "email": "nadia@example.com",
    "is_super": false,
    "role": "arbiter",
    "created_at": 1798111211
  }
}
```

**Wrong password**

```bash
curl -X POST "$API/auth/login" \
  -H "Content-Type: application/json" \
  -d '{"username":"nadia@example.com","password":"wrong-password"}'
```

Response `401` (headers: ratelimit-limit: 10, ratelimit-remaining: 8):

```json
{
  "error": "Invalid credentials"
}
```

**Missing field**

```bash
curl -X POST "$API/auth/login" \
  -H "Content-Type: application/json" \
  -d '{"username":"nadia"}'
```

Response `400` (headers: ratelimit-limit: 10, ratelimit-remaining: 7):

```json
{
  "error": "Username (or email) and password are required"
}
```

**Over the limit**

The 11th try within 3 minutes. The clients show a countdown from `retryAfterSeconds`.

```bash
curl -X POST "$API/auth/login" \
  -H "Content-Type: application/json" \
  -d '{"username":"nobody","password":"wrong-password"}'
```

Response `429` (headers: retry-after: 179, ratelimit-limit: 10, ratelimit-remaining: 0):

```json
{
  "error": "Too many requests",
  "message": "Too many authentication attempts. Rate limit is 10 requests per 3 minutes. Please try again later.",
  "retryAfterSeconds": 180
}
```

### `GET /api/auth/me`

**Who:** anyone

The account the token belongs to. Without a usable token it answers `logged_in: false`, with a `reason` when a token was sent but is bad.

**Valid token**

```bash
curl "$API/auth/me" \
  -H "Authorization: Bearer $TOKEN"
```

Response `200`:

```json
{
  "logged_in": true,
  "id": 30,
  "username": "nadia",
  "name": "Nadia Rahman",
  "email": "nadia@example.com",
  "is_super": false,
  "role": "arbiter"
}
```

**No token**

```bash
curl "$API/auth/me"
```

Response `200`:

```json
{
  "logged_in": false
}
```

**Invalid token**

```bash
curl "$API/auth/me" \
  -H "Authorization: Bearer not-a-real-token"
```

Response `200`:

```json
{
  "logged_in": false,
  "reason": "Invalid token"
}
```

### `PUT /api/auth/change-password`

**Who:** any logged-in account

`old_password`, `new_password` (8+ characters) and `confirm_password`.

**Changed**

```bash
curl -X PUT "$API/auth/change-password" \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" \
  -d '{"old_password":"queen-side-castle","new_password":"new-password-1","confirm_password":"new-password-1"}'
```

Response `200`:

```json
{
  "success": true,
  "message": "Password updated successfully"
}
```

**Wrong current password**

```bash
curl -X PUT "$API/auth/change-password" \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" \
  -d '{"old_password":"not-it","new_password":"new-password-1","confirm_password":"new-password-1"}'
```

Response `400`:

```json
{
  "error": "Current password is incorrect"
}
```

### `POST /api/auth/logout`

**Who:** anyone

Always succeeds. The client deletes its stored token.

```bash
curl -X POST "$API/auth/logout" \
  -H "Authorization: Bearer $TOKEN"
```

Response `200`:

```json
{
  "success": true,
  "message": "Logged out successfully"
}
```

## Protected endpoints without a valid token

**No token**

```bash
curl -X POST "$API/tournaments" \
  -H "Content-Type: application/json" \
  -d '{"name":"X"}'
```

Response `401`:

```json
{
  "error": "Unauthorized: Authentication required"
}
```

**Malformed, tampered or wrongly signed token**

```bash
curl -X POST "$API/tournaments" \
  -H "Authorization: Bearer not-a-real-token" \
  -H "Content-Type: application/json" \
  -d '{"name":"X"}'
```

Response `401`:

```json
{
  "error": "Unauthorized: Invalid token"
}
```

An expired token gets `401 {"error": "Unauthorized: Your login has expired. Log in again."}`, and a token for a deleted account gets `401 {"error": "Unauthorized: This account no longer exists"}`.

## A logged-in arbiter doing a super admin's job

**Arbiter creating a tournament**

```bash
curl -X POST "$API/tournaments" \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" \
  -d '{"name":"Mine","slug":"my-tournament","type":"open","time_control":"10+5","rounds_count":5}'
```

Response `403`:

```json
{
  "error": "Forbidden: Super Admin access required"
}
```

**Arbiter listing accounts**

```bash
curl "$API/admins" \
  -H "Authorization: Bearer $TOKEN"
```

Response `403`:

```json
{
  "error": "Forbidden: Super Admin access required"
}
```

An arbiter changing a tournament they haven't been given gets `403 {"error": "Forbidden: You are not assigned to manage this tournament"}`. Naming their own tournament but a player of another one gets `400 {"error": "That item belongs to a different tournament"}`.

## Account management (super admins)

### `GET /api/admins`

**Who:** super admin

Every account with its role and assigned tournaments. No password hashes.

```bash
curl "$API/admins" \
  -H "Authorization: Bearer $TOKEN"
```

Response `200`:

```json
[
  {
    "id": 1,
    "username": "admin",
    "name": "Head Arbiter",
    "email": null,
    "is_super": true,
    "role": "super_admin",
    "created_at": 1798104241,
    "tournaments": []
  },
  {
    "id": 30,
    "username": "nadia",
    "name": "Nadia Rahman",
    "email": "nadia@example.com",
    "is_super": false,
    "role": "arbiter",
    "created_at": 1798111211,
    "tournaments": [
      {
        "id": 19,
        "name": "Spring Rapid 2027",
        "slug": "spring-rapid-2027"
      }
    ]
  }
]
```

### `POST /api/admins`

**Who:** super admin

Creates an account. `username` and `password` are required; `name`, `email`, `is_super` and `tournament_ids` are optional.

```bash
curl -X POST "$API/admins" \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" \
  -d '{"username":"arbiter_omar","password":"arbiter-pass-1","name":"Omar Faruque","email":"omar@example.com","is_super":false,"tournament_ids":[19]}'
```

Response `201`:

```json
{
  "success": true,
  "id": 31,
  "username": "arbiter_omar",
  "name": "Omar Faruque",
  "email": "omar@example.com",
  "is_super": false,
  "role": "arbiter",
  "created_at": 1798111213
}
```

**Invalid input**

```bash
curl -X POST "$API/admins" \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" \
  -d '{"username":"a b","password":"short"}'
```

Response `400`:

```json
{
  "error": "Use only letters, numbers, dots, dashes and underscores in the username",
  "errors": {
    "username": "Use only letters, numbers, dots, dashes and underscores in the username",
    "password": "Use at least 8 characters for the password"
  }
}
```

### `DELETE /api/admins/:id`

**Who:** super admin

You can't delete your own account or the last super admin.

```bash
curl -X DELETE "$API/admins/31" \
  -H "Authorization: Bearer $TOKEN"
```

Response `200`:

```json
{
  "success": true
}
```

### `POST /api/tournaments/assign-admin`

**Who:** super admin

Gives an arbiter a tournament (`tournament_id`, `admin_id`). `POST /api/tournaments/remove-admin` takes it away again.

```bash
curl -X POST "$API/tournaments/assign-admin" \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" \
  -d '{"tournament_id":19,"admin_id":30}'
```

Response `200`:

```json
{
  "success": true
}
```

**Remove**

```bash
curl -X POST "$API/tournaments/remove-admin" \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" \
  -d '{"tournament_id":19,"admin_id":31}'
```

Response `200`:

```json
{
  "success": true
}
```

## Testing

- Postman/Newman: folders 1 (login), 2 (sign-up), 3 (missing and invalid tokens) and 7 (roles) of `postman/rosetta_collection.json`. Run `cd server && npm run test:newman`.
- `cd server && npm run test:security` also tries forged, `alg: none` and expired tokens, and arbiter access before and after being given a tournament. See [security-test-results.md](security-test-results.md).
