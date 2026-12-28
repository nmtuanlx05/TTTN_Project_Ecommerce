import { Module } from '@nestjs/common';
import { MediaModule } from '../media/media.module';
import { SessionsModule } from '../auth/sessions.module';
import { UsersService } from './users.service';
import { UsersController } from './users.controller';

@Module({
  imports: [MediaModule, SessionsModule],
  controllers: [UsersController],
  providers: [UsersService],
  exports: [UsersService],
})
export class UsersModule {}
