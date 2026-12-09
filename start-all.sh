#!/usr/bin/env bash
# Khởi động toàn bộ hệ thống (macOS / Linux). Ctrl+C để dừng tất cả.
cd "$(dirname "$0")"
trap 'kill 0' EXIT
(cd simulation-engine && ./.venv/bin/uvicorn app.main:app --port 8000) &
(cd server && npm run start:dev) &
sleep 6
(cd operator-portal && npm run dev) &
(cd student-app && npx expo start) &
wait
