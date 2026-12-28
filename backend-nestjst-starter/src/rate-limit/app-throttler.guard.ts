import { createHash } from 'node:crypto';
import { ExecutionContext, Injectable } from '@nestjs/common';
import { ThrottlerGuard, ThrottlerLimitDetail } from '@nestjs/throttler';
import { tooManyRequests } from '../common/errors/coded-errors';
import { RATE_LIMIT_BUCKET } from './rate-limit.decorator';
import { MSG_RATE_LIMITED } from './rate-limit.constants';

@Injectable()
export class AppThrottlerGuard extends ThrottlerGuard {
  // Thư viện mặc định đếm riêng từng đường dẫn. Ở đây mọi đường dẫn không có mức riêng dùng CHUNG một bộ đếm mỗi IP,
  // để "300 request/phút" là tổng cho một IP. `tracker` là IP (IPv6 đã gộp theo dải /64).
  protected generateKey(
    context: ExecutionContext,
    tracker: string,
    name: string,
  ): string {
    const bucket =
      this.reflector.getAllAndOverride<string>(RATE_LIMIT_BUCKET, [
        context.getHandler(),
        context.getClass(),
      ]) ?? 'global';
    return createHash('sha256')
      .update(`${bucket}-${name}-${tracker}`)
      .digest('hex');
  }

  // Lỗi đúng dạng chung của dự án (tiếng Việt, có code và số giây phải chờ)
  protected throwThrottlingException(
    _context: ExecutionContext,
    detail: ThrottlerLimitDetail,
  ): Promise<void> {
    return Promise.reject(
      tooManyRequests(
        'RATE_LIMITED',
        MSG_RATE_LIMITED,
        detail.timeToBlockExpire,
      ),
    );
  }
}
