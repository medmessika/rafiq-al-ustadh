#!/usr/bin/env bash
set -euo pipefail

OUTPUT="$(mktemp)"
chromium --headless --no-sandbox --disable-gpu --virtual-time-budget=30000 --dump-dom "http://localhost:3000/lesson-management-e2e.html" > "$OUTPUT" 2>/dev/null
RESULT="$(grep -o '{"status":"LESSON_MANAGEMENT_E2E_[A-Z]*"[^<]*' "$OUTPUT" | head -n 1 || true)"
rm -f "$OUTPUT"
echo "$RESULT"
[[ "$RESULT" == *'"status":"LESSON_MANAGEMENT_E2E_OK"'* ]]
[[ "$RESULT" == *'"viewOpened":true'* ]]
[[ "$RESULT" == *'"editingReady":true'* ]]
[[ "$RESULT" == *'"edited":true'* ]]
[[ "$RESULT" == *'"deleted":true'* ]]
