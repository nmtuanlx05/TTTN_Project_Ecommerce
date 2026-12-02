import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

// Schema chung của lớp bọc phản hồi. Khai @ApiProperty tay (file không phải *.dto.ts nên plugin không đụng tới).

export class PaginationMeta {
  @ApiProperty({ type: Number, example: 1 })
  page: number;

  @ApiProperty({ type: Number, example: 10 })
  limit: number;

  @ApiProperty({ type: Number, example: 42 })
  total: number;

  @ApiProperty({ type: Number, example: 5 })
  totalPages: number;
}

export class FieldErrorItem {
  @ApiProperty({ type: String, example: 'phone' })
  field: string;

  @ApiProperty({ type: String, example: 'Số điện thoại không hợp lệ' })
  message: string;

  @ApiPropertyOptional({ type: String, example: 'PHONE_INVALID' })
  code?: string;
}

export class ErrorResponse {
  @ApiProperty({ type: Boolean, example: false })
  success: boolean;

  @ApiProperty({ type: Number, example: 400 })
  statusCode: number;

  @ApiProperty({ type: String, example: 'Dữ liệu không hợp lệ' })
  message: string;

  @ApiPropertyOptional({
    type: String,
    description: 'Mã lỗi máy đọc được; chỉ có ở một số lỗi nghiệp vụ',
    example: 'VOUCHER_EXPIRED',
  })
  code?: string;

  @ApiPropertyOptional({ type: () => [FieldErrorItem] })
  errors?: FieldErrorItem[];
}
