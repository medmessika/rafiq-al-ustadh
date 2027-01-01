#!/usr/bin/env bash
set -euo pipefail

OUTPUT="$(mktemp)"
chromium --headless --no-sandbox --disable-gpu --virtual-time-budget=30000 --dump-dom "http://localhost:3000/timetable-image-import-e2e.html" > "$OUTPUT" 2>/dev/null
RESULT="$(grep -o '{"status":"TIMETABLE_IMAGE_IMPORT_E2E_[A-Z]*"[^<]*' "$OUTPUT" | head -n 1 || true)"
rm -f "$OUTPUT"
echo "$RESULT"
[[ "$RESULT" == *'"status":"TIMETABLE_IMAGE_IMPORT_E2E_OK"'* ]]
[[ "$RESULT" == *'"count":3'* ]]
[[ "$RESULT" == *'"automaticMatch":true'* ]]
[[ "$RESULT" == *'"trackingLinked":true'* ]]
[[ "$RESULT" == *'"lessonLinked":true'* ]]
