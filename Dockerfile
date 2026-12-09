# Image chạy chung e-SmartHub Server (NestJS) và What-if Simulation Engine (FastAPI).
# Engine chỉ nghe ở 127.0.0.1:8000 trong container, server gọi nội bộ.
# Server nghe ở cổng $PORT do nền tảng cấp (Render mặc định 10000).

# ---- Giai đoạn 1: build server ----
FROM node:22-bookworm-slim AS server-build
WORKDIR /build/server
COPY server/package.json server/package-lock.json ./
RUN npm ci
COPY server/ ./
RUN npm run build && npm prune --omit=dev

# ---- Giai đoạn 2: image chạy ----
FROM node:22-bookworm-slim
ENV NODE_ENV=production \
    TZ=Asia/Ho_Chi_Minh \
    PYTHONUNBUFFERED=1 \
    PORT=10000 \
    SIMULATION_BASE_URL=http://127.0.0.1:8000

RUN apt-get update \
 && apt-get install -y --no-install-recommends python3 python3-venv tzdata \
 && rm -rf /var/lib/apt/lists/*

WORKDIR /app

# What-if Engine (Python) trong môi trường ảo riêng
COPY simulation-engine/requirements.txt simulation-engine/requirements.txt
RUN python3 -m venv /opt/venv \
 && /opt/venv/bin/pip install --no-cache-dir -r simulation-engine/requirements.txt
COPY simulation-engine/app simulation-engine/app

# Server đã build ở giai đoạn 1
COPY --from=server-build /build/server/package.json server/package.json
COPY --from=server-build /build/server/node_modules server/node_modules
COPY --from=server-build /build/server/dist server/dist

COPY deploy/start.sh /app/start.sh
RUN sed -i "s/\r$//" /app/start.sh && chmod +x /app/start.sh

EXPOSE 10000
CMD ["/app/start.sh"]
