#!/usr/bin/env bash
set -euo pipefail

OUTPUT="$(mktemp)"
chromium --headless --no-sandbox --disable-gpu --virtual-time-budget=15000 --dump-dom "http://localhost:3000/seating-pdf-e2e.html" > "$OUTPUT" 2>/dev/null
RESULT="$(grep -o '{"status":"SEATING_PDF_E2E_[A-Z]*"[^<]*' "$OUTPUT" | head -n 1 || true)"
rm -f "$OUTPUT"
echo "$RESULT"
[[ "$RESULT" == *'"status":"SEATING_PDF_E2E_OK"'* ]]
[[ "$RESULT" == *'"header":"%PDF"'* ]]
[[ "$RESULT" == *'"hasCards":true'* ]]
[[ "$RESULT" == *'"pageCount":2'* ]]
BYTES="$(printf '%s' "$RESULT" | sed -n 's/.*"bytes":\([0-9][0-9]*\).*/\1/p')"
[[ "${BYTES:-0}" -gt 2000 ]]
