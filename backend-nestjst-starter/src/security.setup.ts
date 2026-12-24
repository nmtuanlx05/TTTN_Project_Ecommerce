import { INestApplication } from '@nestjs/common';
import { parseFrontendUrl } from './mail/mail.config';

// Lấy riêng phần origin (giao thức + tên miền + cổng) từ FRONTEND_URL.
// Trình duyệt gửi header Origin không kèm đường dẫn, nên phải bỏ đường dẫn (vd /app) và dấu / cuối.
export function getCorsOrigin(frontendUrl: string): string {
  return new URL(parseFrontendUrl(frontendUrl)).origin;
}

// Cấu hình bảo mật dùng chung cho main.ts và test. Hiện chỉ có CORS: cho đúng một trang web gọi API,
// credentials để trình duyệt gửi/nhận cookie refresh_token (không dùng được cùng '*').
export function applySecurity(
  app: INestApplication,
  frontendUrl: string,
): void {
  app.enableCors({ origin: getCorsOrigin(frontendUrl), credentials: true });
}
