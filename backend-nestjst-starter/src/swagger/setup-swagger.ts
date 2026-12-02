import { INestApplication, Logger } from '@nestjs/common';
import { SwaggerModule } from '@nestjs/swagger';
import { buildOpenApiDocument } from './build-document';
import {
  API_TITLE,
  isSwaggerEnabled,
  SWAGGER_JSON_PATH,
  SWAGGER_PATH,
} from './swagger.config';

// Gọi từ main.ts, trước app.listen(). Cố ý không nằm trong configureApp (hàm đó dùng chung với test).
// Route tài liệu KHÔNG đi qua guard của Nest: đã bật thì ai truy cập được server cũng xem được.
export function setupSwagger(
  app: INestApplication,
  flag: string | undefined = process.env.SWAGGER_ENABLED,
): boolean {
  if (!isSwaggerEnabled(flag)) return false;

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
