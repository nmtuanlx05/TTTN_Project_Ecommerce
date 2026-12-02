import { applyDecorators, Type } from '@nestjs/common';
import {
  ApiBody,
  ApiExtraModels,
  ApiOperation,
  ApiResponse,
  getSchemaPath,
} from '@nestjs/swagger';
import { envelopeSchema, ERROR_DESCRIPTIONS, ErrorStatus } from '../envelope';
import { ErrorResponse } from '../schemas';

// Khung chung cho tài liệu các luồng chính. Ví dụ được khai kiểu theo giá trị trả về THẬT của service (Json<...>),
// nên đổi cấu trúc phản hồi mà quên sửa ví dụ thì build báo lỗi.

// Dạng JSON của một giá trị trả về: Date thành chuỗi ISO
export type Json<T> = T extends Date
  ? string
  : T extends (infer U)[]
    ? Json<U>[]
    : T extends object
      ? { [K in keyof T]: Json<T[K]> }
      : T;

export interface Example<T> {
  summary: string;
  value: T;
}

export interface ErrorExample {
  status: ErrorStatus;
  message: string;
  // Bỏ trống với lỗi không có mã máy đọc được
  code?: string;
  errors?: { field: string; message: string }[];
  // Mô tả tình huống; bỏ trống thì lấy message
  summary?: string;
}

interface FlowOptions<TResponse> {
  summary: string;
  who: string;
  conditions: string[];
  effects: string[];
  request?: { type: Type; examples: Record<string, Example<object>> };
  success: { status: number; examples: Record<string, Example<TResponse>> };
  errors: ErrorExample[];
}

const bullets = (items: string[]) => items.map((i) => `- ${i}`).join('\n');

const errorTable = (errors: ErrorExample[]) =>
  [
    '| HTTP | code | Tình huống |',
    '|---|---|---|',
    ...errors.map(
      (e) =>
        `| ${e.status} | ${e.code ? `\`${e.code}\`` : '(không có)'} | ${e.summary ?? e.message} |`,
    ),
  ].join('\n');

function errorResponses(errors: ErrorExample[]) {
  const statuses = [...new Set(errors.map((e) => e.status))];
  return statuses.map((status) =>
    ApiResponse({
      status,
      description: ERROR_DESCRIPTIONS[status],
      content: {
        'application/json': {
          schema: { $ref: getSchemaPath(ErrorResponse) },
          examples: Object.fromEntries(
            errors
              .filter((e) => e.status === status)
              .map((e, index) => [
                e.code ?? `loi_${index + 1}`,
                {
                  summary: e.summary ?? e.message,
                  value: {
                    success: false,
                    statusCode: status,
                    message: e.message,
                    ...(e.code && { code: e.code }),
                    ...(e.errors && { errors: e.errors }),
                  },
                },
              ]),
          ),
        },
      },
    }),
  );
}

export function FlowDocs<TResponse>(options: FlowOptions<TResponse>) {
  const { summary, who, conditions, effects, request, success, errors } =
    options;
  const description = [
    `**Ai gọi:** ${who}`,
    `**Điều kiện:**\n${bullets(conditions)}`,
    `**Tác dụng phụ:**\n${bullets(effects)}`,
    `**Lỗi:**\n\n${errorTable(errors)}`,
  ].join('\n\n');

  return applyDecorators(
    ApiExtraModels(ErrorResponse),
    ApiOperation({ summary, description }),
    ...(request
      ? [ApiBody({ type: request.type, examples: request.examples })]
      : []),
    ApiResponse({
      status: success.status,
      description: 'Thành công',
      content: {
        'application/json': {
          schema: envelopeSchema({ type: 'object' }),
          examples: Object.fromEntries(
            Object.entries(success.examples).map(([name, example]) => [
              name,
              {
                summary: example.summary,
                value: { success: true, data: example.value },
              },
            ]),
          ),
        },
      },
    }),
    ...errorResponses(errors),
  );
}
