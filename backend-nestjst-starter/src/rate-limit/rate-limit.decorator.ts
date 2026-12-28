import { applyDecorators, SetMetadata } from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';

export const RATE_LIMIT_BUCKET = 'rate-limit:bucket';

// Mức giới hạn RIÊNG cho một đường dẫn, đếm trong bộ đếm riêng tên `bucket` (không tính chung với mức mặc định).
export const RateLimit = (
  bucket: string,
  options: { limit: number; ttl: number },
) =>
  applyDecorators(
    SetMetadata(RATE_LIMIT_BUCKET, bucket),
    Throttle({ default: options }),
  );
