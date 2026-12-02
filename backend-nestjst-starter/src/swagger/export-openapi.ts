import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { NestFactory } from '@nestjs/core';
import type { OpenAPIObject } from '@nestjs/swagger';
import { buildOpenApiDocument } from './build-document';

// Xuất tài liệu API ra docs/api/openapi.json: `npm run openapi:export` (phải chạy trên bản build vì cần plugin).
// KHÔNG cần database, Redis, SMTP: app dựng ở chế độ preview (provider không được khởi tạo).

const OUTPUT = 'docs/api/openapi.json';

// Giá trị GIẢ để qua validateEnv. Ghi đè biến của shell và đặt NODE_ENV không trỏ vào file env nào,
// nên cấu hình thật không bao giờ được nạp.
const FAKE_ENV: Record<string, string> = {
  NODE_ENV: 'openapi',
  DATABASE_URL: 'mysql://openapi:openapi@127.0.0.1:1/openapi',
  REDIS_URL: 'redis://127.0.0.1:1',
  REDIS_PASSWORD: '',
  QUEUE_WORKER_ENABLED: 'false',
  JWT_ACCESS_SECRET: 'openapi-access',
  JWT_ACCESS_EXPIRES_IN: '15m',
  JWT_REFRESH_SECRET: 'openapi-refresh',
  JWT_REFRESH_EXPIRES_IN: '7d',
  MAIL_HOST: '127.0.0.1',
  MAIL_PORT: '1',
  MAIL_FROM: 'no-reply@example.com',
  MAIL_USER: '',
  MAIL_PASSWORD: '',
  FRONTEND_URL: 'http://localhost:5173',
  SWAGGER_ENABLED: '',
};

// Chặn xuất file thiếu schema (vd chạy không có plugin @nestjs/swagger)
function assertPluginApplied(document: OpenAPIObject) {
  const schema = document.components?.schemas?.CreateProductDto as
    | { properties?: object }
    | undefined;
  if (!schema?.properties || Object.keys(schema.properties).length === 0) {
    throw new Error(
      'Schema DTO rỗng: hãy xuất từ bản build của "nest build" (npm run openapi:export)',
    );
  }
}

async function main() {
  Object.assign(process.env, FAKE_ENV);
  // Nạp động: ConfigModule.forRoot chạy ngay khi import AppModule nên biến phải được đặt trước
  const { AppModule } = await import('../app.module');
  const app = await NestFactory.create(AppModule, {
    preview: true,
    abortOnError: false,
    logger: ['error'],
  });
  const document = buildOpenApiDocument(app);
  assertPluginApplied(document);

  const target = resolve(process.cwd(), OUTPUT);
  mkdirSync(dirname(target), { recursive: true });
  writeFileSync(target, `${JSON.stringify(document, null, 2)}\n`);
  await app.close();
  process.stdout.write(
    `Đã ghi ${OUTPUT}: ${Object.keys(document.paths).length} đường dẫn\n`,
  );
}

main().then(
  () => process.exit(0),
  (error: unknown) => {
    console.error(error);
    process.exit(1);
  },
);
