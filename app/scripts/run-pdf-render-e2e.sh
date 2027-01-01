#!/usr/bin/env bash
set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
OUTPUT="$(mktemp)"
chromium --headless --no-sandbox --disable-gpu --allow-file-access-from-files --virtual-time-budget=8000 --dump-dom "file://${ROOT}/scripts/pdf-render-e2e.html" > "$OUTPUT" 2>/dev/null
RESULT="$(grep -o '{"status":"PDF_E2E_[A-Z]*"[^<]*' "$OUTPUT" | head -n 1 || true)"
rm -f "$OUTPUT"
echo "$RESULT"
[[ "$RESULT" == *'"status":"PDF_E2E_OK"'* ]]
NON_WHITE="$(printf '%s' "$RESULT" | sed -n 's/.*"nonWhitePixels":\([0-9][0-9]*\).*/\1/p')"
PDF_BYTES="$(printf '%s' "$RESULT" | sed -n 's/.*"pdfBytes":\([0-9][0-9]*\).*/\1/p')"
[[ "${NON_WHITE:-0}" -gt 100 ]]
[[ "${PDF_BYTES:-0}" -gt 1000 ]]
