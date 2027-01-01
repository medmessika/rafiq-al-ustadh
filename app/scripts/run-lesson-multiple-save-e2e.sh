#!/usr/bin/env bash
set -euo pipefail

OUTPUT="$(mktemp)"
chromium --headless --no-sandbox --disable-gpu --virtual-time-budget=30000 --dump-dom "http://localhost:3000/lesson-multiple-save-e2e.html" > "$OUTPUT" 2>/dev/null
RESULT="$(grep -o '{"status":"LESSON_MULTIPLE_SAVE_E2E_[A-Z]*"[^<]*' "$OUTPUT" | head -n 1 || true)"
rm -f "$OUTPUT"
echo "$RESULT"
[[ "$RESULT" == *'"status":"LESSON_MULTIPLE_SAVE_E2E_OK"'* ]]
[[ "$RESULT" == *'"savedCount":3'* ]]
[[ "$RESULT" == *'"distinctIds":true'* ]]
[[ "$RESULT" == *'"allTopics":true'* ]]
