# API reference

REST API of Rosetta For All: tournaments, players, Swiss rounds, results and standings. Accounts, login and roles are in [AUTH.md](AUTH.md).

All endpoints are under `/api`. Every example below was produced by running it against the API; only IDs, emails and timestamps were tidied. In the examples:

```bash
API=http://localhost:5001/api        # or https://your-domain/api
TOKEN=eyJhbGciOiJIUzI1NiIsInR5…      # from POST /auth/login
```

- Request bodies are JSON (`Content-Type: application/json`), at most 100 KB.
- Send the token as `Authorization: Bearer <token>`.
- Errors are `{"error": "message"}`. Field checks also return `"errors": {"field": "message"}`.
- Lists with more than two items are cut short here as `"… N more"`.

| Status | Meaning |
|---|---|
| 200 / 201 | OK / created |
| 400 | Something in the request is wrong (the message says what) |
| 401 | No token, or the token is invalid or expired |
| 403 | Logged in, but this role may not do it |
| 404 | Not found |
| 409 | Already exists (email or username) |
| 413 | Request body over 100 KB |
| 429 | Too many logins or sign-ups; wait `retryAfterSeconds` |

## Health

### `GET /api/health`

**Who:** anyone

Whether the API is up and which database it uses.

```bash
curl "$API/health"
```

Response `200`:

```json
{
  "status": "ok",
  "timestamp": "2026-12-24T11:20:11.825Z",
  "driver": "sqlite",
  "version": "1.0.0",
  "service": "Rosetta For All API"
}
```

## Tournaments

Fields: `name` (required), `slug` (lower-case letters, digits and single dashes; unique; can't change), `type` (`open` or `intradept`), `time_control` (`minutes+seconds`, e.g. `15+10`), `rounds_count` (1–20), `status` (`active` or `completed`). `can_manage` says whether the caller may change it.

### `POST /api/tournaments`

**Who:** super admin

Create.

```bash
curl -X POST "$API/tournaments" \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" \
  -d '{"name":"Spring Rapid 2027","slug":"spring-rapid-2027","type":"open","time_control":"15+10","rounds_count":5}'
```

Response `201`:

```json
{
  "id": 19,
  "slug": "spring-rapid-2027",
  "name": "Spring Rapid 2027",
  "type": "open",
  "time_control": "15+10",
  "rounds_count": 5,
  "default_rating": 1200,
  "status": "active",
  "admin_id": 29,
  "created_at": 1798111212,
  "can_manage": true
}
```

**Invalid input**

```bash
curl -X POST "$API/tournaments" \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" \
  -d '{"name":"Bad","slug":"Bad Slug!","type":"open","time_control":"15 minutes","rounds_count":50}'
```

Response `400`:

```json
{
  "error": "The slug can only use lower-case letters, digits and single dashes"
}
```

### `GET /api/tournaments`

**Who:** anyone

List all tournaments, newest first.

```bash
curl "$API/tournaments"
```

Response `200`:

```json
[
  {
    "id": 19,
    "slug": "spring-rapid-2027",
    "name": "Spring Rapid 2027",
    "type": "open",
    "time_control": "15+10",
    "rounds_count": 5,
    "default_rating": 1200,
    "status": "active",
    "admin_id": 29,
    "created_at": 1798111212,
    "can_manage": false
  },
  {
    "id": 3,
    "slug": "intradept-rapid-2026",
    "name": "Intra-department Rapid 2026",
    "type": "intradept",
    "time_control": "10+5",
    "rounds_count": 5,
    "default_rating": 1200,
    "status": "active",
    "admin_id": 2,
    "created_at": 1798104265,
    "can_manage": false
  }
]
```

### `GET /api/tournaments/:id`

**Who:** anyone

One tournament, with the arbiters assigned to it.

```bash
curl "$API/tournaments/19"
```

Response `200`:

```json
{
  "id": 19,
  "slug": "spring-rapid-2027",
  "name": "Spring Rapid 2027",
  "type": "open",
  "time_control": "15+10",
  "rounds_count": 5,
  "default_rating": 1200,
  "status": "active",
  "admin_id": 29,
  "created_at": 1798111212,
  "can_manage": false,
  "admins": []
}
```

**Not found**

```bash
curl "$API/tournaments/999999"
```

Response `404`:

```json
{
  "error": "Tournament not found"
}
```

### `PUT /api/tournaments/:id`

**Who:** super admin

Update `name`, `time_control`, `rounds_count` and `status`. `rounds_count` can't go below the rounds already paired.

```bash
curl -X PUT "$API/tournaments/19" \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" \
  -d '{"name":"Spring Rapid 2027","time_control":"15+10","rounds_count":6,"status":"active"}'
```

Response `200`:

```json
{
  "id": 19,
  "slug": "spring-rapid-2027",
  "name": "Spring Rapid 2027",
  "type": "open",
  "time_control": "15+10",
  "rounds_count": 6,
  "default_rating": 1200,
  "status": "active",
  "admin_id": 29,
  "created_at": 1798111212,
  "can_manage": true
}
```

### `DELETE /api/tournaments/:id`

**Who:** super admin

Deletes the tournament with its players, rounds and pairings.

```bash
curl -X DELETE "$API/tournaments/19" \
  -H "Authorization: Bearer $TOKEN"
```

Response `200`:

```json
{
  "success": true
}
```

## Players

Fields: `tournament_id` and `name` (required, up to 100 characters, unique in the tournament), `rating` (whole number 0–3500; default 1200), `title`, `sex`, `batch`, and `active` (1 plays, 0 sits out). Arbiters can manage players only in their own tournaments.

### `POST /api/players`

**Who:** super admin, or an arbiter of the tournament

Register a player.

```bash
curl -X POST "$API/players" \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" \
  -d '{"tournament_id":19,"name":"Arif Chowdhury","rating":1840,"title":"CM","sex":"M","batch":"CSE 24"}'
```

Response `201`:

```json
{
  "id": 94,
  "tournament_id": 19,
  "name": "Arif Chowdhury",
  "title": "CM",
  "sex": "M",
  "batch": "CSE 24",
  "rating": 1840,
  "rating_type": "manual",
  "active": 1
}
```

**Invalid input**

```bash
curl -X POST "$API/players" \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" \
  -d '{"tournament_id":19,"name":"","rating":5000}'
```

Response `400`:

```json
{
  "error": "tournament_id and name are required"
}
```

### `GET /api/players?tournament_id=:id`

**Who:** anyone

Players of a tournament.

```bash
curl "$API/players?tournament_id=19"
```

Response `200`:

```json
[
  {
    "id": 94,
    "tournament_id": 19,
    "name": "Arif Chowdhury",
    "title": "CM",
    "sex": "M",
    "batch": "CSE 24",
    "rating": 1840,
    "rating_type": "manual",
    "active": 1
  },
  {
    "id": 95,
    "tournament_id": 19,
    "name": "Mehrin Kabir",
    "title": "",
    "sex": "F",
    "batch": "CSE 24",
    "rating": 1795,
    "rating_type": "manual",
    "active": 1
  },
  "… 2 more"
]
```

### `PUT /api/players/:id`

**Who:** super admin, or an arbiter of the tournament

Update a player. Send `tournament_id`, `name`, `rating` and `active`, plus any of `title`, `sex`, `batch`. This example was sent by an arbiter.

```bash
curl -X PUT "$API/players/97" \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" \
  -d '{"tournament_id":19,"name":"Raisa Tasnim","rating":1680,"title":"","sex":"F","batch":"CSE 24","active":1}'
```

Response `200`:

```json
{
  "success": true,
  "player": {
    "id": 97,
    "tournament_id": 19,
    "name": "Raisa Tasnim",
    "title": "",
    "sex": "F",
    "batch": "CSE 24",
    "rating": 1680,
    "rating_type": "manual",
    "active": 1
  }
}
```

### `DELETE /api/players/:id?tournament_id=:id`

**Who:** super admin, or an arbiter of the tournament

Only for a player who has never been paired. Removing a paired player would change their opponents' points, so it's refused; set `active` to 0 instead.

```bash
curl -X DELETE "$API/players/98?tournament_id=19" \
  -H "Authorization: Bearer $TOKEN"
```

Response `200`:

```json
{
  "success": true
}
```

**Player already paired**

```bash
curl -X DELETE "$API/players/94?tournament_id=19" \
  -H "Authorization: Bearer $TOKEN"
```

Response `400`:

```json
{
  "error": "Arif Chowdhury has already been paired, so removing them would change other players' points. Set them to sitting out instead."
}
```

## Rounds, results and standings

Rounds are paired one at a time with the Dutch Swiss system: round N+1 can be paired once round N is completed. A round is `draft` until it's completed. Only the latest round can be reopened or undone.

### `POST /api/rounds/generate`

**Who:** super admin, or an arbiter of the tournament

Pairs the next round. With an odd number of active players, the lowest-ranked player who hasn't had a bye gets one (a point).

```bash
curl -X POST "$API/rounds/generate" \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" \
  -d '{"tournament_id":19}'
```

Response `201`:

```json
{
  "success": true,
  "round_id": 21,
  "round": {
    "id": 21,
    "tournament_id": 19,
    "number": 1,
    "status": "draft"
  }
}
```

**Previous round not completed yet**

```bash
curl -X POST "$API/rounds/generate" \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" \
  -d '{"tournament_id":19}'
```

Response `400`:

```json
{
  "error": "Complete round 1 before pairing round 2."
}
```

### `GET /api/rounds?tournament_id=:id`

**Who:** anyone

Every round with its pairings. `white_id` and `black_id` are player ids; a bye has `is_bye: 1` and `bye_for_id`.

```bash
curl "$API/rounds?tournament_id=19"
```

Response `200`:

```json
[
  {
    "id": 21,
    "tournament_id": 19,
    "number": 1,
    "status": "draft",
    "pairings": [
      {
        "id": 136,
        "round_id": 21,
        "board": 1,
        "white_id": 94,
        "black_id": 96,
        "result": null,
        "is_bye": 0,
        "bye_for_id": null
      },
      {
        "id": 137,
        "round_id": 21,
        "board": 2,
        "white_id": 97,
        "black_id": 95,
        "result": null,
        "is_bye": 0,
        "bye_for_id": null
      }
    ]
  }
]
```

### `POST /api/rounds/pairings/result`

**Who:** super admin, or an arbiter of the tournament

Enter or change a result: `1-0`, `0-1`, `1/2`, `+` (white wins by forfeit), `-` (black wins by forfeit), or `0-0` (both forfeit).

```bash
curl -X POST "$API/rounds/pairings/result" \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" \
  -d '{"tournament_id":19,"pairing_id":136,"result":"1-0"}'
```

Response `200`:

```json
{
  "success": true
}
```

**Unknown result**

```bash
curl -X POST "$API/rounds/pairings/result" \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" \
  -d '{"tournament_id":19,"pairing_id":137,"result":"2-0"}'
```

Response `400`:

```json
{
  "error": "Invalid result format. Allowed values: 1-0, 0-1, 1/2, +, -, 0-0"
}
```

**Round already completed**

```bash
curl -X POST "$API/rounds/pairings/result" \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" \
  -d '{"tournament_id":19,"pairing_id":136,"result":"0-1"}'
```

Response `400`:

```json
{
  "error": "Round 1 is complete. Reopen it to change results."
}
```

### `POST /api/rounds/complete`

**Who:** super admin, or an arbiter of the tournament

Completes a round. Every board needs a result first.

**Results missing**

```bash
curl -X POST "$API/rounds/complete" \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" \
  -d '{"tournament_id":19,"round_id":21}'
```

Response `400`:

```json
{
  "error": "Boards 1, 2 still have no result."
}
```

**Completed**

```bash
curl -X POST "$API/rounds/complete" \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" \
  -d '{"tournament_id":19,"round_id":21}'
```

Response `200`:

```json
{
  "success": true
}
```

### `POST /api/rounds/reopen`

**Who:** super admin, or an arbiter of the tournament

Puts the latest completed round back to `draft` so results can be changed.

```bash
curl -X POST "$API/rounds/reopen" \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" \
  -d '{"tournament_id":19,"round_id":21}'
```

Response `200`:

```json
{
  "success": true
}
```

### `DELETE /api/rounds/:round_id?tournament_id=:id`

**Who:** super admin, or an arbiter of the tournament

Undoes the latest round and its pairings.

```bash
curl -X DELETE "$API/rounds/21?tournament_id=19" \
  -H "Authorization: Bearer $TOKEN"
```

Response `200`:

```json
{
  "success": true
}
```

### `GET /api/rounds?tournament_id=:id&standings=true`

**Who:** anyone

Rounds plus standings from completed rounds, with tie-breaks: Buchholz, median Buchholz, Sonneborn-Berger, Koya and performance rating (TPR). Add `&after_round=N` for the standings after round N. Each row includes the player's games, which the player page uses.

```bash
curl "$API/rounds?tournament_id=19&standings=true"
```

Response `200`:

```json
{
  "rounds": [
    {
      "id": 21,
      "tournament_id": 19,
      "number": 1,
      "status": "completed",
      "pairings": [
        {
          "id": 136,
          "round_id": 21,
          "board": 1,
          "white_id": 94,
          "black_id": 96,
          "result": "1-0",
          "is_bye": 0,
          "bye_for_id": null
        },
        {
          "id": 137,
          "round_id": 21,
          "board": 2,
          "white_id": 97,
          "black_id": 95,
          "result": "1/2",
          "is_bye": 0,
          "bye_for_id": null
        }
      ]
    }
  ],
  "standings": [
    {
      "playerId": 94,
      "name": "Arif Chowdhury",
      "title": "CM",
      "rating": 1840,
      "ratingType": "manual",
      "score": 1,
      "wins": 1,
      "draws": 0,
      "losses": 0,
      "byes": 0,
      "played": 1,
      "buchholz": 0,
      "medianBuchholz": 0,
      "sonnebornBerger": 0,
      "koya": 0,
      "tpr": 2120,
      "whiteCount": 1,
      "blackCount": 0,
      "games": [
        {
          "round": 1,
          "opponentId": 96,
          "opponentName": "Tahmid Karim",
          "color": "w",
          "result": "1-0",
          "isBye": false
        }
      ],
      "rank": 1
    },
    "… 3 more"
  ]
}
```

## Input that is refused before it reaches a controller

**An object where text is expected**

```bash
curl -X POST "$API/auth/login" \
  -H "Content-Type: application/json" \
  -d '{"username":{"$gt":""},"password":"x"}'
```

Response `400`:

```json
{
  "error": "\"username\" must be text, a number or true/false"
}
```

**Broken JSON**

```bash
curl -X POST "$API/auth/login" \
  -H "Content-Type: application/json" \
  -d '{"username": "broken'
```

Response `400`:

```json
{
  "error": "The request body is not valid JSON"
}
```

Keys named `__proto__`, `constructor` or `prototype` are refused the same way. See [SECURITY.md](SECURITY.md#4-input-sanitising-and-injection).

## Testing these endpoints

`postman/rosetta_collection.json` covers every endpoint above: 48 requests and 88 assertions, in the order create, read, update, delete. Run it in Postman with `postman/rosetta_environment.json`, or from the command line:

```bash
cd server
npm run test:newman
```
