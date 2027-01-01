#!/usr/bin/env bash
set -euo pipefail

PDF="/home/ubuntu/teacher-assistant-web-v2/.tmp-seating-final-export.pdf"
node scripts/extract-seating-pdf-via-cdp.mjs
pdfinfo "$PDF" | grep -q '^Pages:.*2'
pdfinfo "$PDF" | grep -q '^Page size:.*A4'
echo "$PDF"
