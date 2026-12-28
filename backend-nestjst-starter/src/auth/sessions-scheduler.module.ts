import { Module } from '@nestjs/common';
import { SessionCleanupCron } from './session-cleanup.cron';
import { SessionsModule } from './sessions.module';

// Cần ScheduleModule.forRoot() đã nạp ở AppModule
@Module({
  imports: [SessionsModule],
  providers: [SessionCleanupCron],
})
export class SessionsSchedulerModule {}
