#!/usr/bin/env bash
# Build Web quản trị và App sinh viên (bản web) rồi đưa lên Cloudflare Pages.
# Cách dùng:  ./deploy-web.sh https://ehub-server-xxxx.onrender.com [admin-project] [student-project]
# Lần đầu cần đăng nhập Cloudflare:  npx wrangler login
set -euo pipefail

API_URL="${1:?Thiếu link server, ví dụ https://ehub-server-xxxx.onrender.com}"
API_URL="${API_URL%/}"
ADMIN_PROJECT="${2:-ehub-a01-09-admin}"
STUDENT_PROJECT="${3:-ehub-a01-09-student}"
ROOT="$(cd "$(dirname "$0")" && pwd)"

echo "==> Kiểm tra server $API_URL"
curl -fsS --retry 12 --retry-delay 5 --retry-all-errors "$API_URL/api/health" >/dev/null \
  && echo "Server đang chạy." || echo "Chưa gọi được /api/health, vẫn tiếp tục build."

deploy_pages() {
  npx --yes wrangler pages project create "$2" --production-branch main >/dev/null 2>&1 || true
  npx --yes wrangler pages deploy "$1" --project-name "$2" --branch main --commit-dirty=true
}

echo "==> Build Web quản trị"
cd "$ROOT/operator-portal"
VITE_API_URL="$API_URL/api" VITE_WS_URL="$API_URL" npm run build
deploy_pages dist "$ADMIN_PROJECT"

echo "==> Build App sinh viên bản web"
cd "$ROOT/student-app"
EXPO_PUBLIC_API_URL="$API_URL/api" npx expo export --platform web --clear
deploy_pages dist "$STUDENT_PROJECT"

echo "==> Xong"
echo "Web quản trị : https://$ADMIN_PROJECT.pages.dev"
echo "App sinh viên: https://$STUDENT_PROJECT.pages.dev"
