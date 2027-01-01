#!/usr/bin/env bash
set -euo pipefail

OUTPUT="$(mktemp)"
chromium --headless --no-sandbox --disable-gpu --virtual-time-budget=15000 --dump-dom "http://localhost:3000/pdf-e2e-runner.html" > "$OUTPUT" 2>/dev/null
RESULT="$(grep -o '{\"status\":\"APP_TRACKING_PDF_E2E_[A-Z]*\"[^<]*' "$OUTPUT" | head -n 1 || true)"
rm -f "$OUTPUT"
echo "$RESULT"
[[ "$RESULT" == *'"status":"APP_TRACKING_PDF_E2E_OK"'* ]]
BYTES="$(printf '%s' "$RESULT" | sed -n 's/.*"bytes":\([0-9][0-9]*\).*/\1/p')"
[[ "${BYTES:-0}" -gt 1000 ]]
