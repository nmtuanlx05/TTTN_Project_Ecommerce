import { INestApplication } from '@nestjs/common';
import { DocumentBuilder, OpenAPIObject, SwaggerModule } from '@nestjs/swagger';
import { REFRESH_COOKIE_NAME } from '../auth/auth.constants';
import { applyAccessDocs } from './apply-access-docs';
import { ErrorResponse, FieldErrorItem, PaginationMeta } from './schemas';
import {
  API_DESCRIPTION,
  API_TAGS,
  API_TITLE,
  API_VERSION,
  BEARER_SECURITY,
  REFRESH_COOKIE_SECURITY,
} from './swagger.config';

export function buildOpenApiDocument(app: INestApplication): OpenAPIObject {
  const builder = new DocumentBuilder()
    .setTitle(API_TITLE)
    .setDescription(API_DESCRIPTION)
    .setVersion(API_VERSION)
    .addBearerAuth(undefined, BEARER_SECURITY)
    .addCookieAuth(
      REFRESH_COOKIE_NAME,
      { type: 'apiKey', in: 'cookie' },
      REFRESH_COOKIE_SECURITY,
    );
  for (const [name, description] of Object.entries(API_TAGS)) {
    builder.addTag(name, description);
  }

  const document = SwaggerModule.createDocument(app, builder.build(), {
    // Nhóm hoàn toàn theo @ApiTags, không tự suy từ tên controller
    autoTagControllers: false,
    extraModels: [PaginationMeta, FieldErrorItem, ErrorResponse],
  });
  return applyAccessDocs(app, document);
}
