import { INestApplication, Logger } from '@nestjs/common';
import { SwaggerModule } from '@nestjs/swagger';
import { buildOpenApiDocument } from './build-document';
import {
  API_TITLE,
  isSwaggerActive,
  isSwaggerEnabled,
  SWAGGER_JSON_PATH,
  SWAGGER_PATH,
} from './swagger.config';

// Gọi từ main.ts, trước app.listen(). Cố ý không nằm trong configureApp (hàm đó dùng chung với test).
// Route tài liệu KHÔNG đi qua guard của Nest: đã bật thì ai truy cập được server cũng xem được.
export function setupSwagger(
  app: INestApplication,
  flag: string | undefined = process.env.SWAGGER_ENABLED,
  nodeEnv: string | undefined = process.env.NODE_ENV,
): boolean {
  if (!isSwaggerActive(flag, nodeEnv)) {
    // Có xin bật nhưng bị chặn vì production: nói rõ lý do để người vận hành không ngạc nhiên (app vẫn chạy)
    if (isSwaggerEnabled(flag)) {
      new Logger('Swagger').warn(
        'SWAGGER_ENABLED=true nhưng NODE_ENV=production nên tài liệu API KHÔNG được bật (không có /docs và /docs-json).',
      );
    }
    return false;
  }

  SwaggerModule.setup(SWAGGER_PATH, app, buildOpenApiDocument(app), {
    jsonDocumentUrl: SWAGGER_JSON_PATH,
    raw: ['json'],
    customSiteTitle: API_TITLE,
    // Giữ token đã nhập sau khi tải lại trang (lưu trong localStorage của trình duyệt)
    swaggerOptions: { persistAuthorization: true },
  });
  new Logger('Swagger').warn(
    `Tài liệu API đang BẬT tại /${SWAGGER_PATH} và /${SWAGGER_JSON_PATH}`,
  );
  return true;
}
