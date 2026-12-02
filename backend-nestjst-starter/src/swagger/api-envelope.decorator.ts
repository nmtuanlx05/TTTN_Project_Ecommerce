import { applyDecorators, Type } from '@nestjs/common';
import { ApiExtraModels, ApiResponse, getSchemaPath } from '@nestjs/swagger';
import type { SchemaObject } from '@nestjs/swagger/dist/interfaces/open-api-spec.interface';
import { errorResponse, envelopeSchema, ErrorStatus } from './envelope';
import { ErrorResponse, PaginationMeta } from './schemas';

interface EnvelopeOptions {
  status?: number;
  description?: string;
  // Class mô tả `data`; bỏ trống thì `data` là object tự do
  model?: Type;
  isArray?: boolean;
}

function dataSchema(model?: Type, isArray?: boolean): SchemaObject {
  const item = (
    model ? { $ref: getSchemaPath(model) } : { type: 'object' }
  ) as SchemaObject;
  return isArray ? { type: 'array', items: item } : item;
}

// Phản hồi { success: true, data }
export function ApiEnvelope(options: EnvelopeOptions = {}) {
  const { status = 200, description = 'Thành công', model, isArray } = options;
  return applyDecorators(
    ...(model ? [ApiExtraModels(model)] : []),
    ApiResponse({
      status,
      description,
      schema: envelopeSchema(dataSchema(model, isArray)),
    }),
  );
}

// Phản hồi danh sách { success: true, data: [...], meta }
export function ApiPaginatedEnvelope(
  options: Pick<EnvelopeOptions, 'description' | 'model'> = {},
) {
  const { description = 'Danh sách phân trang', model } = options;
  return applyDecorators(
    ApiExtraModels(PaginationMeta, ...(model ? [model] : [])),
    ApiResponse({
      status: 200,
      description,
      schema: envelopeSchema(dataSchema(model, true), {
        $ref: getSchemaPath(PaginationMeta),
      }),
    }),
  );
}

// Các lỗi KHÔNG suy ra được từ khai báo route (404, 409...). 400/401/403 do apply-access-docs.ts tự gắn.
export function ApiErrors(...statuses: ErrorStatus[]) {
  return applyDecorators(
    ApiExtraModels(ErrorResponse),
    ...statuses.map((status) =>
      ApiResponse({ status, ...errorResponse(status) }),
    ),
  );
}
