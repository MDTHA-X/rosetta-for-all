#!/usr/bin/env bash
# loadtest/run.sh: run the JMeter plan at several load levels and summarise the results.
#
#   JMETER=/path/to/apache-jmeter-5.6.3/bin/jmeter ./loadtest/run.sh
#
# Settings (environment variables, all optional):
#   JMETER      jmeter command (default: jmeter on PATH)
#   HOST PORT   API address (default localhost 5001); PROTOCOL http or https
#   TOURNAMENT  tournament id to read (default 1)
#   LEVELS      spectator counts to run, one 60 s run each (default "10 50 100")
#   DURATION    seconds per run (default 60)
#   TOKEN       JWT of any account, to add 5 logged-in arbiter threads to each run
#
# Writes loadtest/results/<users>.jtl, an HTML dashboard per run in loadtest/results/<users>/,
# and loadtest/results/summary.md. The results folder is git-ignored.
set -euo pipefail

JMETER="${JMETER:-jmeter}"
HERE="$(cd "$(dirname "$0")" && pwd)"
OUT="$HERE/results"
LEVELS="${LEVELS:-10 50 100}"
DURATION="${DURATION:-60}"
ARBITERS=0
[ -n "${TOKEN:-}" ] && ARBITERS=5

mkdir -p "$OUT"
args=()
for level in $LEVELS; do
  rm -rf "$OUT/$level" "$OUT/$level.jtl"
  echo "== $level spectators for $DURATION s"
  "$JMETER" -n -t "$HERE/rosetta_load_test.jmx" \
    -Jprotocol="${PROTOCOL:-http}" -Jhost="${HOST:-localhost}" -Jport="${PORT:-5001}" \
    -Jtournament="${TOURNAMENT:-1}" -Jusers="$level" -Jrampup=10 -Jduration="$DURATION" \
    -Jarbiters="$ARBITERS" -Jtoken="${TOKEN:-}" \
    -l "$OUT/$level.jtl" -j "$OUT/$level.log" -e -o "$OUT/$level"
  args+=("$level spectators" "$OUT/$level.jtl")
done

node "$HERE/summarize.js" "${args[@]}" > "$OUT/summary.md"
echo "Summary: $OUT/summary.md"
