# ===== Stage 1: build =====
# Dựng ra dist/ (file tĩnh). Stage này bị bỏ đi, không nằm trong ảnh cuối.
FROM node:24-bookworm-slim AS build
WORKDIR /app

# Chép file khai báo gói trước để Docker dùng lại cache bước cài gói khi chỉ sửa code
COPY package.json package-lock.json ./
RUN npm ci --no-audit --no-fund

# Các file mà "tsc -b" và "vite build" cần; không chép .env, docs
COPY index.html tsconfig.json tsconfig.app.json tsconfig.node.json vite.config.ts vitest.config.ts ./
COPY public ./public

# Địa chỉ backend, ĐÓNG CỨNG vào file JS lúc build. Không có giá trị mặc định: thiếu hoặc rỗng thì dừng build.
# Đặt SAU npm ci vì ARG đổi giá trị sẽ làm mất cache của mọi lệnh RUN đứng sau nó; đặt trước thì mỗi lần đổi URL phải cài lại gói.
# Đổi địa chỉ API = build lại ảnh. Đây không phải bí mật (nằm trong JS công khai), nhưng đừng bao giờ truyền khóa bí mật qua ARG.
ARG VITE_API_URL
RUN if [ -z "$VITE_API_URL" ]; then \
      echo "LỖI: thiếu VITE_API_URL. Build lại với: docker build --build-arg VITE_API_URL=https://api.example.com -t mono-web ." >&2; \
      exit 1; \
    fi

COPY src ./src
# ARG tự thành biến môi trường cho lệnh RUN; Vite đọc VITE_API_URL từ đây
RUN npm run build

# ===== Stage 2: runtime =====
# Ảnh nginx chạy không cần root, nghe cổng 8080. Chỉ chứa dist và cấu hình.
FROM nginxinc/nginx-unprivileged:stable-alpine AS runtime
# Bỏ trang mặc định của nginx để ảnh chỉ còn dist (cần root để xóa, xong trả về user 101)
USER root
RUN rm -rf /usr/share/nginx/html/*
USER 101
COPY --from=build /app/dist /usr/share/nginx/html
# Ảnh gốc đã có sẵn conf.d/default.conf; ghi đè bằng cấu hình của mình (nginx tự nạp mọi file trong conf.d)
COPY nginx.conf /etc/nginx/conf.d/default.conf
EXPOSE 8080
# wget có sẵn trong alpine (busybox): trả mã khác 0 khi không kết nối được hoặc nhận 4xx/5xx
HEALTHCHECK --interval=30s --timeout=5s --start-period=5s --retries=3 \
  CMD ["wget", "-q", "-T", "3", "-O", "/dev/null", "http://127.0.0.1:8080/"]
