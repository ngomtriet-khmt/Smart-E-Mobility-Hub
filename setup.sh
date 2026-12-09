#!/usr/bin/env bash
# Cài đặt lần đầu (macOS / Linux)
set -e
npm --prefix server install
npm --prefix operator-portal install
npm --prefix student-app install
cd simulation-engine && python3 -m venv .venv && ./.venv/bin/pip install -r requirements.txt -r requirements-dev.txt
echo "Xong. Chạy ./start-all.sh"
