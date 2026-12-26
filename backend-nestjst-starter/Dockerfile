# ===== Stage 1: build =====
# Cài đủ gói (kể cả devDependencies), sinh client Prisma rồi build ra dist. Stage này bị bỏ đi, không nằm trong ảnh cuối.
FROM node:24-bookworm-slim AS build
WORKDIR /app
# Ảnh slim không có OpenSSL: thiếu thì Prisma không dò được phiên bản, chọn nhầm engine "openssl-1.1.x" và cảnh báo mỗi lần chạy.
# Phải cài TRƯỚC npm ci vì engine được tải lúc npm ci. Chỉ nằm ở stage build và migrate, KHÔNG vào ảnh API.
RUN apt-get update \
 && apt-get install -y --no-install-recommends openssl \
 && rm -rf /var/lib/apt/lists/*
# Chép file khai báo gói trước để Docker dùng lại cache bước cài gói khi chỉ sửa code
COPY package.json package-lock.json ./
# Không đặt NODE_ENV=production ở đây, nếu không npm bỏ devDependencies và build thiếu nest, typescript
RUN npm ci --no-audit --no-fund
# Dừng build ngay nếu engine OpenSSL 3 không nằm sẵn trong ảnh (không được phải tải lúc chạy)
RUN ls node_modules/@prisma/engines/schema-engine-*openssl-3.0.x
COPY tsconfig.json tsconfig.build.json nest-cli.json prisma.config.ts ./
COPY prisma ./prisma
COPY src ./src
# DATABASE_URL GIẢ chỉ cho lệnh này (prisma.config.ts bắt buộc có), generate không nối DB và giá trị không lưu vào ảnh
RUN DATABASE_URL="mysql://build:build@localhost:3306/build" CHECKPOINT_DISABLE=1 npx prisma generate
RUN npm run build

# ===== Stage 2: prod-deps =====
# Chỉ cài gói production (bỏ nest CLI, typescript, jest, eslint...). Cache theo package-lock.json
FROM node:24-bookworm-slim AS prod-deps
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci --omit=dev --no-audit --no-fund && npm cache clean --force

# ===== Stage 3: migrate =====
# Ảnh để áp migration (mặc định) hoặc seed (`npx prisma db seed`); chạy xong thì tắt. Dựa trên stage build nên có sẵn prisma CLI, ts-node, schema, migration, seed.
# Build bằng `--target migrate`. DATABASE_URL (và ADMIN_EMAIL/ADMIN_PASSWORD khi seed) chỉ truyền lúc chạy, không ghi vào ảnh.
FROM build AS migrate
ENV NODE_ENV=production \
    CHECKPOINT_DISABLE=1
USER node
CMD ["npx", "prisma", "migrate", "deploy"]

# ===== Stage 4: runtime =====
# Phải là stage CUỐI để `docker build` không có --target vẫn ra ảnh API.
# Ảnh thật sự chạy: chỉ có dist, node_modules production và package.json; chạy bằng user node, không dùng root
FROM node:24-bookworm-slim AS runtime
ENV NODE_ENV=production
WORKDIR /app
COPY --from=prod-deps --chown=node:node /app/node_modules ./node_modules
COPY --from=build --chown=node:node /app/dist ./dist
COPY --chown=node:node package.json ./
USER node
# Chỉ là ghi chú cổng app nghe (PORT, mặc định 3000); mở cổng thật làm ở compose
EXPOSE 3000
# Docker gọi /health mỗi 30 giây bằng Node (ảnh slim không có curl); /health không chạm DB nên DB chậm không làm container bị đánh dấu unhealthy
HEALTHCHECK --interval=30s --timeout=5s --start-period=30s --retries=3 \
  CMD ["node", "-e", "fetch('http://127.0.0.1:'+(process.env.PORT||3000)+'/health',{signal:AbortSignal.timeout(3000)}).then(r=>process.exit(r.ok?0:1),()=>process.exit(1))"]
# Dạng mảng, không qua npm/shell: Node là tiến trình số 1 và nhận trực tiếp SIGTERM khi docker stop
CMD ["node", "dist/main"]
