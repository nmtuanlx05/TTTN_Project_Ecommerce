import {
  Inject,
  Injectable,
  Logger,
  OnApplicationShutdown,
} from '@nestjs/common';
import { ThrottlerStorage, ThrottlerStorageService } from '@nestjs/throttler';
import { ThrottlerStorageRedisService } from '@nest-lab/throttler-storage-redis';
import type Redis from 'ioredis';
import { safeErrorCode } from '../queue/safe-error-code';
import { ThrottledErrorLogger } from '../queue/throttled-error-logger';
import { SECURITY_REDIS } from './security-redis';

// Số đếm lưu ở Redis; Redis lỗi thì đếm TẠM trong bộ nhớ của tiến trình (vẫn còn giới hạn, không làm hỏng request).
// Bộ đếm trong bộ nhớ chỉ đúng khi có một bản API (đúng với cách deploy hiện tại).
@Injectable()
export class ResilientThrottlerStorage
  implements ThrottlerStorage, OnApplicationShutdown
{
  private readonly logger = new Logger(ResilientThrottlerStorage.name);
  private readonly memory = new ThrottlerStorageService();
  private readonly primary: ThrottlerStorage | null;
  private readonly fallbackLog = new ThrottledErrorLogger(
    (code) =>
      this.logger.warn(
        `Không đếm được rate limit trên Redis (${code}), đang đếm tạm trong bộ nhớ`,
      ),
    30_000,
  );

  constructor(@Inject(SECURITY_REDIS) redis: Redis | null) {
    this.primary = redis ? new ThrottlerStorageRedisService(redis) : null;
  }

  async increment(
    key: string,
    ttl: number,
    limit: number,
    blockDuration: number,
    throttlerName: string,
  ) {
    const args = [key, ttl, limit, blockDuration, throttlerName] as const;
    if (this.primary) {
      try {
        return await this.primary.increment(...args);
      } catch (error) {
        this.fallbackLog.report(new Error(safeErrorCode(error)));
      }
    }
    return this.memory.increment(...args);
  }

  onApplicationShutdown() {
    this.memory.onApplicationShutdown();
  }
}
