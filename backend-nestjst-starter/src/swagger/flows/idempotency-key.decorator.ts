import { ApiHeader } from '@nestjs/swagger';
import { IDEMPOTENCY_KEY_REGEX } from '../../orders/orders.constants';

// Tên viết thường để ghi đè đúng tham số Swagger tự sinh từ @Headers('idempotency-key') (khác tên thì bị lặp)
export const ApiIdempotencyKey = () =>
  ApiHeader({
    name: 'idempotency-key',
    required: false,
    description:
      'Khóa chống đặt trùng (8-64 ký tự chữ, số hoặc . _ : -). Gửi lại cùng khóa không tạo đơn mới mà trả đúng đơn đã tạo.',
    schema: { type: 'string', pattern: IDEMPOTENCY_KEY_REGEX.source },
  });
