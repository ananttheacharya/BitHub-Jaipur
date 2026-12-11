#!/usr/bin/env bash
# One-command check for the rooms work. Installs nothing in the repo (uses a temp folder).
#   bash tools/timetable/scripts/verify.sh
# Checks: (1) TypeScript compiles, (2) tests pass, (3) example responses rebuild identically
# from the real timetable. Prints PASS or FAIL at the end.
set -uo pipefail
ROOT="$(cd "$(dirname "$0")/../../.." && pwd)"
TMP="$(mktemp -d)"; trap 'rm -rf "$TMP"' EXIT
FAIL=0

echo "== setting up checker in a temp folder (needs internet, ~30s)"
( cd "$TMP" && npm init -y >/dev/null && npm i --silent zod drizzle-orm mysql2 express@5 typescript vitest supertest @types/node @types/express @types/supertest ) || { echo "FAIL: could not install"; exit 1; }
cp -R "$ROOT/api" "$TMP/api"
mkdir -p "$TMP/tools/timetable/data"
cp -R "$ROOT/tools/timetable/data/processed" "$ROOT/tools/timetable/data/venue_aliases.csv" "$TMP/tools/timetable/data/"
cat > "$TMP/tsconfig.json" <<'JSON'
{"compilerOptions":{"target":"ES2022","module":"NodeNext","moduleResolution":"NodeNext","strict":true,"noEmit":true,"skipLibCheck":true,"types":["node"]},"include":["api/src/**/*.ts","api/test/**/*.ts"]}
JSON

echo "== 1/3 TypeScript compiles"
( cd "$TMP" && node_modules/.bin/tsc -p tsconfig.json ) && echo "ok" || { echo "FAIL: typecheck"; FAIL=1; }

echo "== 2/3 tests"
( cd "$TMP/api" && "$TMP/node_modules/.bin/vitest" run ) || { echo "FAIL: tests"; FAIL=1; }

echo "== 3/3 example responses rebuild identically"
( cd "$ROOT/tools/timetable" && python3 scripts/make_rooms_fixtures.py >/dev/null && python3 scripts/make_faculty_fixtures.py >/dev/null ) || { echo "FAIL: fixture script"; FAIL=1; }
if git -C "$ROOT" rev-parse --git-dir >/dev/null 2>&1; then
  if git -C "$ROOT" diff --quiet -- api/test/fixtures; then echo "ok"; else echo "FAIL: fixtures changed after rebuild"; git -C "$ROOT" diff --stat -- api/test/fixtures; FAIL=1; fi
fi
[ $FAIL -eq 0 ] && echo "PASS" || echo "FAIL"
exit $FAIL
