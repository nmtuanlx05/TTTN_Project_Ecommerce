import { Global, Module } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { ThrottlerModule } from '@nestjs/throttler';
import { DEFAULT_RATE_LIMIT } from './rate-limit.constants';
import { ResilientThrottlerStorage } from './resilient-throttler.storage';
import {
  createSecurityRedis,
  SECURITY_REDIS,
  SecurityRedisLifecycle,
} from './security-redis';

// Kết nối Redis và bộ lưu số đếm, dùng chung cho rate limit và khóa đăng nhập
@Global()
@Module({
  providers: [
    {
      provide: SECURITY_REDIS,
      inject: [ConfigService],
      useFactory: (config: ConfigService) =>
        createSecurityRedis((key) => config.get<string>(key)),
    },
    SecurityRedisLifecycle,
    ResilientThrottlerStorage,
  ],
  exports: [SECURITY_REDIS, ResilientThrottlerStorage],
})
export class SecurityStoreModule {}

// Guard (AppThrottlerGuard) đăng ký toàn cục ở AppModule, TRƯỚC JwtAuthGuard
@Module({
  imports: [
    SecurityStoreModule,
    ThrottlerModule.forRootAsync({
      imports: [SecurityStoreModule],
      inject: [ResilientThrottlerStorage],
      useFactory: (storage: ResilientThrottlerStorage) => ({
        throttlers: [DEFAULT_RATE_LIMIT],
        storage,
      }),
    }),
  ],
  exports: [ThrottlerModule],
})
export class RateLimitModule {}
