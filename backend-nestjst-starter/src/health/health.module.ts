import { Module } from '@nestjs/common';
import { HealthController } from './health.controller';
import { HealthService } from './health.service';

// PrismaModule là @Global nên không cần import lại
@Module({
  controllers: [HealthController],
  providers: [HealthService],
})
export class HealthModule {}
