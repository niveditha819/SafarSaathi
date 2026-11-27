#!/usr/bin/env bash
set -euo pipefail

BASE="${1:?Usage: scripts/smoke.sh <ApiUrl>}"
BASE="${BASE%/}"

check() {
  local name="$1"
  local method="$2"
  local path="$3"
  local code
  code=$(curl -s -o /dev/null -w "%{http_code}" -X "$method" "${BASE}${path}")
  if [[ "$code" -ge 200 && "$code" -lt 300 ]]; then
    echo "PASS $name ($code)"
  else
    echo "FAIL $name ($code)"
    exit 1
  fi
}

check "health" GET "/api/health"
check "trips_next" GET "/api/trips/next"
check "rules_get" GET "/api/rules"
check "demo_reset" POST "/api/demo/reset"
