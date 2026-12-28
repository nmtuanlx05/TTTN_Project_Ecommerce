import { getSchemaPath } from '@nestjs/swagger';
import type {
  ReferenceObject,
  SchemaObject,
} from '@nestjs/swagger/dist/interfaces/open-api-spec.interface';
import { ErrorResponse } from './schemas';

// Phần dựng schema dùng chung giữa decorator và bước hậu xử lý tài liệu

export const ERROR_DESCRIPTIONS = {
  400: 'Dữ liệu gửi lên không hợp lệ',
  401: 'Chưa đăng nhập hoặc phiên không hợp lệ',
  403: 'Không có quyền thực hiện thao tác',
  404: 'Không tìm thấy dữ liệu',
  409: 'Xung đột với trạng thái hoặc dữ liệu hiện tại',
  413: 'File quá lớn',
  415: 'Định dạng file không được hỗ trợ',
  429: 'Vượt hạn mức hoặc gọi quá nhanh (giới hạn tần suất, khóa đăng nhập có thêm `retryAfterSeconds`: số giây phải chờ)',
  502: 'Dịch vụ lưu trữ ảnh gặp lỗi',
  503: 'Chức năng chưa được cấu hình',
} as const;

export type ErrorStatus = keyof typeof ERROR_DESCRIPTIONS;

export function envelopeSchema(
  data: SchemaObject | ReferenceObject,
  meta?: ReferenceObject,
): SchemaObject {
  return {
    type: 'object',
    required: ['success', 'data', ...(meta ? ['meta'] : [])],
    properties: {
      success: { type: 'boolean', example: true },
      data,
      ...(meta && { meta }),
    },
  };
}

export function errorResponse(status: ErrorStatus) {
  return {
    description: ERROR_DESCRIPTIONS[status],
    schema: { $ref: getSchemaPath(ErrorResponse) },
  };
}
