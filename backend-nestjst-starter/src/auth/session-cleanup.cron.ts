import { Injectable, Logger } from '@nestjs/common';
import { Cron, CronExpression } from '@nestjs/schedule';
import { safeErrorCode } from '../queue/safe-error-code';
import { SessionsService } from './sessions.service';

// Chỉ nạp qua SessionsSchedulerModule (AppModule)
@Injectable()
export class SessionCleanupCron {
  private readonly logger = new Logger(SessionCleanupCron.name);

  constructor(private readonly sessions: SessionsService) {}

  @Cron(CronExpression.EVERY_DAY_AT_3AM)
  async run() {
    try {
      const count = await this.sessions.deleteStale();
      if (count > 0) this.logger.log(`Đã xóa ${count} phiên đăng nhập cũ`);
    } catch (error) {
      this.logger.error(
        `Dọn phiên đăng nhập lỗi (code=${safeErrorCode(error)})`,
      );
    }
  }
}
