# Load testing with JMeter

The plan, how to run it, and the results measured on 24 December 2026.

## The test plan

`loadtest/rosetta_load_test.jmx` (Apache JMeter 5.6.3) has three thread groups:

| Thread group | Users | What each user does, in a loop |
|---|---|---|
| **Spectators: public pages** | `-Jusers` (default 50) | What a browser loads when someone follows a tournament: `GET /api/health`, `/api/tournaments`, `/api/tournaments/:id`, pairings (`/api/rounds`), standings with tie-breaks (`/api/rounds?standings=true`) and `/api/players`. Pause between requests: `-Jthink` ms (default 300, ±100). |
| **Arbiters: logged-in reads** | `-Jarbiters` (default 0) | `GET /api/auth/me` and `/api/tournaments` with a Bearer token from `-Jtoken`. JMeter doesn't log in for each thread, because the login rate limit (10 per 3 minutes) would stop it. |
| **Login rate limit under load** | `-Jratelimit` (0 or 1) | 12 logins with a wrong password. Passes on 401 or 429. Off by default, because it blocks logins from that address for 3 minutes. |

Every request has a response assertion (status 200), and the JSON ones check a field (`$.status == "ok"`, `$.standings`, `$.logged_in == true`). Other settings: `-Jhost`, `-Jport`, `-Jprotocol` (`http` or `https`), `-Jtournament` (id), `-Jrampup` (seconds to start all users), `-Jduration` (seconds).

## Running it

Install Java 17+ and JMeter 5.6.3 ([jmeter.apache.org](https://jmeter.apache.org/download_jmeter.cgi)), start the API, then:

```bash
# One run, with the HTML dashboard
jmeter -n -t loadtest/rosetta_load_test.jmx -Jusers=50 -Jduration=60 -Jtournament=1 \
  -l loadtest/results/50.jtl -e -o loadtest/results/50

# 10, 50 and 100 users, one minute each, plus a Markdown summary
JMETER=jmeter TOURNAMENT=1 ./loadtest/run.sh
#   add TOKEN=<JWT> to include 5 logged-in arbiters

# Summarise any .jtl files
node loadtest/summarize.js "My run" loadtest/results/50.jtl
```

Open `loadtest/results/<run>/index.html` for JMeter's dashboard (response times over time, percentiles, throughput). `loadtest/results/` is git-ignored.

CI runs a shorter version on every push (25 users for 30 s, plus the rate-limit check) and puts the summary on the run page. The full dashboard is the `jmeter-report` artifact.

## Test environment

| | |
|---|---|
| Machine | Windows 11, 6 CPU cores, 16 GB RAM. JMeter ran on the same machine, so the two shared the CPU. |
| API | `node server.js` (Node 26), `NODE_ENV=test`, so SQLite (`server/database.sqlite`). One process, no cluster. |
| Data | Tournament 4, "Rosetta Winter Open 2026": 12 players and 5 completed rounds, so the standings include real tie-break work. |
| JMeter | 5.6.3 on Java 21, non-GUI mode. |
| Runs | 60 s each, 10 s ramp-up. Runs 1–3 had 300 ms think time and 5 arbiter threads; run 4 had no think time, to find the ceiling. |

## Results

### Run 1: 10 spectators + 5 arbiters, 300 ms think time

2787 requests in 59.8 s, **46.6 requests/s**, 0 errors (0.0%), up to 15 threads at once. Status codes: 200 × 2787.

| Request | Count | Errors | Avg ms | Median | 90% | 95% | 99% | Max | Req/s |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| GET /api/auth/me (token check) | 472 | 0 | 0.9 | 1 | 1 | 2 | 2 | 26 | 7.9 |
| GET /api/health | 312 | 0 | 0.4 | 0 | 1 | 1 | 1 | 2 | 5.2 |
| GET /api/tournaments (as arbiter) | 469 | 0 | 3.2 | 3 | 4 | 5 | 6 | 9 | 7.9 |
| GET /api/tournaments (main page) | 310 | 0 | 0.7 | 1 | 1 | 1 | 2 | 6 | 5.2 |
| GET /api/tournaments/:id | 307 | 0 | 0.8 | 1 | 1 | 1 | 2 | 2 | 5.2 |
| GET /api/rounds (pairings) | 306 | 0 | 1.9 | 2 | 2 | 3 | 3 | 3 | 5.3 |
| GET /api/rounds?standings (standings and tie-breaks) | 306 | 0 | 2.7 | 3 | 3 | 4 | 4 | 6 | 5.2 |
| GET /api/players | 305 | 0 | 0.8 | 1 | 1 | 1 | 2 | 2 | 5.3 |
| **All requests** | 2787 | 0 | 1.5 | 1 | 3 | 3 | 5 | 26 | 46.6 |

### Run 2: 50 spectators + 5 arbiters

10036 requests in 59.5 s, **168.6 requests/s**, 0 errors (0.0%), up to 55 threads at once. Status codes: 200 × 10036.

| Request | Count | Errors | Avg ms | Median | 90% | 95% | 99% | Max | Req/s |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| GET /api/health | 1537 | 0 | 0.3 | 0 | 1 | 1 | 1 | 24 | 25.8 |
| GET /api/auth/me (token check) | 464 | 0 | 0.6 | 1 | 1 | 1 | 2 | 5 | 7.8 |
| GET /api/tournaments (main page) | 1530 | 0 | 0.5 | 1 | 1 | 1 | 1 | 4 | 25.9 |
| GET /api/tournaments (as arbiter) | 462 | 0 | 3.0 | 3 | 4 | 5 | 6 | 8 | 7.8 |
| GET /api/tournaments/:id | 1522 | 0 | 0.7 | 1 | 1 | 1 | 2 | 8 | 25.9 |
| GET /api/rounds (pairings) | 1514 | 0 | 1.7 | 2 | 2 | 3 | 4 | 6 | 25.9 |
| GET /api/rounds?standings (standings and tie-breaks) | 1510 | 0 | 2.6 | 2 | 3 | 4 | 5 | 15 | 26.0 |
| GET /api/players | 1497 | 0 | 0.6 | 1 | 1 | 1 | 1 | 4 | 25.9 |
| **All requests** | 10036 | 0 | 1.1 | 1 | 3 | 3 | 4 | 24 | 168.6 |

### Run 3: 100 spectators + 5 arbiters

19142 requests in 59.6 s, **321.2 requests/s**, 0 errors (0.0%), up to 105 threads at once. Status codes: 200 × 19142.

| Request | Count | Errors | Avg ms | Median | 90% | 95% | 99% | Max | Req/s |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| GET /api/auth/me (token check) | 468 | 0 | 0.8 | 1 | 1 | 1 | 2 | 29 | 7.9 |
| GET /api/health | 3077 | 0 | 0.2 | 0 | 1 | 1 | 1 | 29 | 51.6 |
| GET /api/tournaments (as arbiter) | 466 | 0 | 3.4 | 3 | 5 | 6 | 8 | 14 | 7.9 |
| GET /api/tournaments (main page) | 3060 | 0 | 0.6 | 1 | 1 | 1 | 2 | 21 | 51.6 |
| GET /api/tournaments/:id | 3042 | 0 | 0.8 | 1 | 1 | 2 | 2 | 3 | 51.5 |
| GET /api/rounds (pairings) | 3025 | 0 | 1.9 | 2 | 3 | 3 | 5 | 10 | 51.3 |
| GET /api/rounds?standings (standings and tie-breaks) | 3011 | 0 | 2.8 | 3 | 4 | 5 | 6 | 18 | 51.3 |
| GET /api/players | 2993 | 0 | 0.6 | 1 | 1 | 1 | 2 | 6 | 51.4 |
| **All requests** | 19142 | 0 | 1.2 | 1 | 3 | 3 | 5 | 29 | 321.2 |

### Run 4 (stress): 100 spectators, no think time, plus the rate-limit check

66462 requests in 59.9 s, **1109.1 requests/s**, 0 errors (0.0%), up to 100 threads at once. Status codes: 200 × 66450, 429 × 12.

| Request | Count | Errors | Avg ms | Median | 90% | 95% | 99% | Max | Req/s |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| POST /api/auth/login (wrong password) | 12 | 0 | 3.1 | 1 | 1 | 27 | 27 | 27 | 292.7 |
| GET /api/health | 11119 | 0 | 0.5 | 0 | 1 | 1 | 2 | 27 | 185.6 |
| GET /api/tournaments (main page) | 11099 | 0 | 1.4 | 1 | 3 | 3 | 5 | 10 | 185.5 |
| GET /api/tournaments/:id | 11085 | 0 | 2.2 | 2 | 4 | 5 | 7 | 10 | 185.5 |
| GET /api/rounds (pairings) | 11060 | 0 | 5.9 | 5 | 11 | 13 | 18 | 28 | 185.1 |
| GET /api/rounds?standings (standings and tie-breaks) | 11050 | 0 | 7.9 | 7 | 15 | 18 | 23 | 34 | 185.2 |
| GET /api/players | 11037 | 0 | 1.6 | 1 | 3 | 4 | 5 | 23 | 185.1 |
| **All requests** | 66462 | 0 | 3.2 | 2 | 8 | 11 | 18 | 34 | 1109.1 |


The rate-limit group in run 4 got 429 on all 12 tries, because the same address had used its 10 logins in a run just before. In that earlier run the same group got **401 for tries 1–10 and 429 for tries 11 and 12**, which is the intended behaviour.

Times are in milliseconds. "90%" means 90% of requests were at least that fast.

## What the results show

- **No errors at any level.** 98,427 requests over the four runs, every assertion passed.
- **Throughput grows in step with users.** 47 → 169 → 321 requests/s from 10 to 100 users with think time; the median stays at 1 ms and the 99th percentile at 5 ms or less. The API is far from its limit at 100 people following a tournament.
- **The ceiling is around 1,100 requests/s** on this machine with 100 users and no pauses. Even then the median is 2 ms and the 99th percentile 18 ms.
- **Standings are the heaviest public request** (median 7 ms under stress, against 0–2 ms for the others), because tie-breaks are worked out from every game on each request. Pairings come next.
- **Logged-in reads cost more than public ones** (about 3 ms against under 1 ms for `/api/tournaments`). Each request reads the account from the database, so a changed role takes effect at once, and works out `can_manage` for every tournament.
- **The rate limiter keeps working under load:** wrong logins are cut off after 10 while 100 other users are hammering the API.

## Limits of this test and next steps

- SQLite and JMeter on one PC are not production. On a server, run the same plan against the Docker Compose stack (MySQL) from another machine: `-Jhost=your-server -Jport=443 -Jprotocol=https`.
- Writes (pairing rounds, entering results) aren't load-tested: in real use only a few arbiters write, and the rate limit stops JMeter from logging in per thread.
- If standings ever become slow (much bigger tournaments), cache them per completed round, since they only change when a round is completed or reopened.
