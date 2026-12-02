import { applyDecorators } from '@nestjs/common';
import { ApiBody, ApiConsumes, ApiOperation } from '@nestjs/swagger';
import {
  UPLOAD_FIELD,
  UPLOAD_KINDS,
  type UploadKind,
} from '../uploads/upload.config';
import { ApiErrors } from './api-envelope.decorator';

const LABELS: Record<UploadKind, string> = {
  products: 'Tải ảnh sản phẩm',
  avatars: 'Tải ảnh đại diện',
};

// Multipart đúng một file ở trường UPLOAD_FIELD (cùng hằng số với FileInterceptor); giới hạn lấy từ UPLOAD_KINDS
export function ApiImageUpload(kind: UploadKind) {
  const limit = UPLOAD_KINDS[kind].maxLabel;
  return applyDecorators(
    ApiOperation({
      summary: LABELS[kind],
      description: `Gửi đúng một file ở trường \`${UPLOAD_FIELD}\`, không kèm trường khác. Tối đa ${limit}. Ảnh được đẩy lên kho lưu trữ thật.`,
    }),
    ApiConsumes('multipart/form-data'),
    ApiBody({
      schema: {
        type: 'object',
        required: [UPLOAD_FIELD],
        properties: {
          [UPLOAD_FIELD]: {
            type: 'string',
            format: 'binary',
            description: `Ảnh JPEG, PNG hoặc WebP, tối đa ${limit}`,
          },
        },
      },
    }),
    ApiErrors(413, 415, 429, 502, 503),
  );
}
