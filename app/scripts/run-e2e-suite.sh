#!/usr/bin/env bash
set -euo pipefail

run_e2e() {
  local script="$1"
  local attempt
  for attempt in 1 2; do
    pkill -f '/usr/lib/chromium/chromium' >/dev/null 2>&1 || true
    sleep 1
    if bash "$script"; then
      return 0
    fi
    if [[ "$attempt" -lt 2 ]]; then
      echo "إعادة محاولة اختبار Chromium بعد تأخر عارض: $script" >&2
      sleep 2
    fi
  done
  return 1
}

run_e2e scripts/run-pdf-render-e2e.sh
run_e2e scripts/run-app-pdf-e2e.sh
run_e2e scripts/run-seating-pdf-e2e.sh
run_e2e scripts/run-gradebook-import-e2e.sh
run_e2e scripts/run-grade-entry-mobile-e2e.sh
run_e2e scripts/run-latin-numerals-e2e.sh
run_e2e scripts/run-tracking-single-action-e2e.sh
run_e2e scripts/run-gradebook-pdf-e2e.sh
run_e2e scripts/run-lesson-pdf-e2e.sh
run_e2e scripts/run-lesson-management-e2e.sh
run_e2e scripts/run-lesson-multiple-save-e2e.sh
run_e2e scripts/run-progression-import-e2e.sh
run_e2e scripts/run-timetable-image-import-e2e.sh
run_e2e scripts/run-backup-season-e2e.sh
