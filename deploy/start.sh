#!/bin/sh
# Khởi động What-if Engine ở nền rồi chạy server ở tiến trình chính.
set -e

cd /app/simulation-engine
/opt/venv/bin/uvicorn app.main:app --host 127.0.0.1 --port 8000 --log-level warning &

# Chờ Engine sẵn sàng tối đa 20 giây để lần mô phỏng đầu không lỗi
i=0
until node -e "fetch('http://127.0.0.1:8000/health').then(()=>process.exit(0)).catch(()=>process.exit(1))" 2>/dev/null; do
  i=$((i+1))
  if [ "$i" -ge 40 ]; then echo "What-if Engine khởi động chậm, server vẫn tiếp tục chạy."; break; fi
  sleep 0.5
done

cd /app/server
exec node dist/bootstrap/main-api.js
