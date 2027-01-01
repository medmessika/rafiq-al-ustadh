#!/usr/bin/env bash
set -euo pipefail

OUTPUT="$(mktemp)"
chromium --headless --no-sandbox --disable-gpu --virtual-time-budget=15000 --dump-dom "http://localhost:3000/gradebook-import-e2e.html" > "$OUTPUT" 2>/dev/null
RESULT="$(grep -o '{"status":"GRADEBOOK_IMPORT_E2E_[A-Z]*"[^<]*' "$OUTPUT" | head -n 1 || true)"
rm -f "$OUTPUT"
echo "$RESULT"
[[ "$RESULT" == *'"status":"GRADEBOOK_IMPORT_E2E_OK"'* ]]
[[ "$RESULT" == *'"preserved":true'* ]]
[[ "$RESULT" == *'"hasAppFields":true'* ]]
[[ "$RESULT" == *'"allAppScores":true'* ]]
[[ "$RESULT" == *'"filled":1'* ]]
[[ "$RESULT" == *'"scores":[16.5,13.25,15]'* ]]
