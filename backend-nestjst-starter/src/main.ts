import cookieParser from 'cookie-parser';
import { NestFactory } from '@nestjs/core';
import { ConfigService } from '@nestjs/config';
import { AppModule } from './app.module';
import { configureApp } from './app.setup';
import { applySecurity } from './security.setup';
import { setupSwagger } from './swagger/setup-swagger';

async function bootstrap() {
  const app = await NestFactory.create(AppModule);

  // Validation, format response thành công và lỗi dùng chung toàn app
  configureApp(app);
  // Đọc cookie refresh token (req.cookies)
  app.use(cookieParser());
  // CORS: chỉ cho phép đúng trang web trong FRONTEND_URL (đã được validateEnv kiểm khi khởi động)
  applySecurity(app, app.get(ConfigService).getOrThrow<string>('FRONTEND_URL'));
  // Khi nhận SIGTERM/SIGINT (Ctrl+C, deploy) Nest gọi onModuleDestroy/onApplicationShutdown để đóng kết nối DB, Redis sạch.
  // Cố ý đặt ở đây, KHÔNG đặt trong configureApp: hàm đó dùng chung với các e2e, mỗi lần dựng app trong Jest sẽ thêm
  // listener tín hiệu vào process (cảnh báo MaxListeners, giữ tiến trình sống).
  app.enableShutdownHooks();
  // Tài liệu API: mặc định tắt, chỉ bật khi SWAGGER_ENABLED=true
  setupSwagger(app);
  await app.listen(process.env.PORT ?? 3000);
}
void bootstrap();
