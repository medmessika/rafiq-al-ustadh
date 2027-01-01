#!/usr/bin/env bash
set -euo pipefail

OUTPUT="$(mktemp)"
chromium --headless --no-sandbox --disable-gpu --virtual-time-budget=30000 --dump-dom "http://localhost:3000/gradebook-pdf-e2e.html" > "$OUTPUT" 2>/dev/null
RESULT="$(grep -o '{"status":"GRADEBOOK_PDF_E2E_[A-Z]*"[^<]*' "$OUTPUT" | head -n 1 || true)"
rm -f "$OUTPUT"
echo "$RESULT"
[[ "$RESULT" == *'"status":"GRADEBOOK_PDF_E2E_OK"'* ]]
[[ "$RESULT" == *'"metadataIncluded":true'* ]]
[[ "$RESULT" == *'"studentsIncluded":true'* ]]
[[ "$RESULT" == *'"averagesVisible":true'* ]]
[[ "$RESULT" == *'"manualEmpty":true'* ]]
[[ "$RESULT" == *'"pageCount":2'* ]]
[[ "$RESULT" == *'"manualPageCount":2'* ]]
[[ "$RESULT" == *'"header":"%PDF"'* ]]
