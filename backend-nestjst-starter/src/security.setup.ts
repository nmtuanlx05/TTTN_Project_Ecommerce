import { INestApplication } from '@nestjs/common';
import type { NestExpressApplication } from '@nestjs/platform-express';
import helmet from 'helmet';
import { parseFrontendUrl } from './mail/mail.config';
import { isSwaggerActive } from './swagger/swagger.config';

// Lấy riêng phần origin (giao thức + tên miền + cổng) từ FRONTEND_URL.
// Trình duyệt gửi header Origin không kèm đường dẫn, nên phải bỏ đường dẫn (vd /app) và dấu / cuối.
export function getCorsOrigin(frontendUrl: string): string {
  return new URL(parseFrontendUrl(frontendUrl)).origin;
}

// Cấu hình bảo mật dùng chung cho main.ts và test: trust proxy, header của helmet, CORS (theo thứ tự này).
// Phải gọi TRƯỚC setupSwagger và trước khi route được khởi tạo để middleware chạy cho mọi request.
// `env` mặc định là process.env; test truyền giá trị trực tiếp để không phải đổi biến môi trường thật.
export function applySecurity(
  app: INestApplication,
  frontendUrl: string,
  env: Record<string, string | undefined> = process.env,
): void {
  // Sau này chỉ có MỘT proxy (Caddy) đứng trước API: tin đúng 1 chặng. KHÔNG dùng true, vì true tin cả địa chỉ
  // tự khai trong X-Forwarded-For nên khách giả được IP. Chỉ đúng khi cổng API không mở thẳng ra Internet.
  (app as NestExpressApplication).set('trust proxy', 1);

  // Header bảo mật mặc định của helmet. Swagger UI cần script nội tuyến nên CSP chỉ bị tắt khi Swagger đang chạy THẬT
  // (dùng lại isSwaggerActive, không viết lại điều kiện); production thì Swagger không bao giờ chạy nên CSP luôn bật.
  app.use(
    helmet({
      contentSecurityPolicy: !isSwaggerActive(
        env.SWAGGER_ENABLED,
        env.NODE_ENV,
      ),
    }),
  );

  // CORS: cho đúng một trang web gọi API; credentials để trình duyệt gửi/nhận cookie refresh_token (không dùng được cùng '*')
  app.enableCors({ origin: getCorsOrigin(frontendUrl), credentials: true });
}
