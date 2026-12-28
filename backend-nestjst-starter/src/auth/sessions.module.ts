import { Module } from '@nestjs/common';
import { SessionsService } from './sessions.service';

// Tách khỏi AuthModule để UsersModule dùng được (AuthModule đã import UsersModule, nhập ngược lại sẽ thành vòng).
// PrismaModule là global.
@Module({
  providers: [SessionsService],
  exports: [SessionsService],
})
export class SessionsModule {}
