#!/usr/bin/env bash
set -euo pipefail

OUTPUT="$(mktemp)"
chromium --headless --no-sandbox --disable-gpu --virtual-time-budget=15000 --dump-dom "http://localhost:3000/grade-entry-mobile-e2e.html" > "$OUTPUT" 2>/dev/null
RESULT="$(grep -o '{"status":"GRADE_ENTRY_MOBILE_E2E_[A-Z]*"[^<]*' "$OUTPUT" | head -n 1 || true)"
rm -f "$OUTPUT"
echo "$RESULT"
[[ "$RESULT" == *'"status":"GRADE_ENTRY_MOBILE_E2E_OK"'* ]]
[[ "$RESULT" == *'"sequentialNavigation":true'* ]]
[[ "$RESULT" == *'"clampedHigh":true'* ]]
[[ "$RESULT" == *'"clampedLow":true'* ]]
