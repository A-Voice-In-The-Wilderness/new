#!/bin/zsh
set -euo pipefail

cd "$(dirname "$0")"

PORT=8812
BUILD_TS="$(date +%s)"
# Patch the JS build timestamp in the HTML — forces browser to fetch fresh JS every launch
sed -i '' "s/build=[^\"&]*/build=${BUILD_TS}/" seed-of-lifev3.2.html
URL="http://127.0.0.1:${PORT}/seed-of-lifev3.2.html?ts=${BUILD_TS}"
LOG_FILE="./seed-of-lifev3.2-http.log"

OLD_PID="$(lsof -ti tcp:${PORT} -sTCP:LISTEN 2>/dev/null || true)"
if [[ -n "${OLD_PID}" ]]; then
  kill "${OLD_PID}" 2>/dev/null || true
  sleep 1
fi

nohup python3 ./seed-of-lifev3.2.py --port "${PORT}" > "${LOG_FILE}" 2>&1 &

READY=0
for _ in {1..30}; do
  if curl -fsS "http://127.0.0.1:${PORT}/api/health" >/dev/null 2>&1; then
    READY=1
    break
  fi
  sleep 0.2
done

if [[ "${READY}" -ne 1 ]]; then
  echo "v3.2 backend failed to start on ${PORT}. See ${LOG_FILE}" >&2
  exit 1
fi

open "${URL}"
