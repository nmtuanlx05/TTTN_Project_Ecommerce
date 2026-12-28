import { Inject, Injectable, Logger, OnModuleDestroy } from '@nestjs/common';
import Redis from 'ioredis';
import { DEFAULT_QUEUE_PREFIX, parseRedisUrl } from '../queue/queue.config';
import { safeErrorCode } from '../queue/safe-error-code';
import { ThrottledErrorLogger } from '../queue/throttled-error-logger';

// Kết nối Redis cho phần bảo mật (rate limit, khóa đăng nhập). Tách khỏi kết nối của BullMQ vì yêu cầu ngược nhau:
// ở đây lệnh phải LỖI NGAY khi Redis chết (để chuyển sang đếm trong bộ nhớ), không được xếp hàng chờ làm treo request.
// Token có thể là null (test, hoặc cố ý không dùng Redis): khi đó chỉ đếm trong bộ nhớ.
export const SECURITY_REDIS = Symbol('SECURITY_REDIS');

const COMMAND_TIMEOUT_MS = 1000;
const ERROR_LOG_INTERVAL_MS = 30_000;

export function createSecurityRedis(
  get: (key: string) => string | undefined,
): Redis {
  const connection = parseRedisUrl(get('REDIS_URL'), get('REDIS_PASSWORD'));
  const prefix = get('QUEUE_PREFIX')?.trim() || DEFAULT_QUEUE_PREFIX;
  const client = new Redis({
    ...connection,
    keyPrefix: `${prefix}:sec:`,
    enableOfflineQueue: false,
    maxRetriesPerRequest: 1,
    commandTimeout: COMMAND_TIMEOUT_MS,
  });
  const logger = new Logger('SecurityRedis');
  const throttled = new ThrottledErrorLogger(
    (message) => logger.warn(`Lỗi kết nối Redis: ${message}`),
    ERROR_LOG_INTERVAL_MS,
  );
  // Chỉ ghi mã lỗi đã lọc (message thô có thể lộ địa chỉ máy chủ)
  client.on('error', (error) =>
    throttled.report(new Error(safeErrorCode(error))),
  );
  return client;
}

// Đóng kết nối khi app tắt
@Injectable()
export class SecurityRedisLifecycle implements OnModuleDestroy {
  constructor(@Inject(SECURITY_REDIS) private readonly redis: Redis | null) {}

  onModuleDestroy() {
    this.redis?.disconnect();
  }
}
