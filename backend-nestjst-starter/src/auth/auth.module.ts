import { Module } from '@nestjs/common';
import { JwtModule } from '@nestjs/jwt';
import { PassportModule } from '@nestjs/passport';
import { QueueModule } from '../queue/queue.module';
import { UsersModule } from '../users/users.module';
import { AuthController } from './auth.controller';
import { AuthService } from './auth.service';
import { LoginAttemptsService } from './login-attempts.service';
import { PasswordResetController } from './password-reset.controller';
import { PasswordResetService } from './password-reset.service';
import { SessionsModule } from './sessions.module';
import { JwtAuthGuard } from './guards/jwt-auth.guard';
import { JwtRefreshGuard } from './guards/jwt-refresh.guard';
import { LocalAuthGuard } from './guards/local-auth.guard';
import { RolesGuard } from './guards/roles.guard';
import { JwtRefreshStrategy } from './strategies/jwt-refresh.strategy';
import { JwtStrategy } from './strategies/jwt.strategy';
import { LocalStrategy } from './strategies/local.strategy';

@Module({
  imports: [
    UsersModule,
    SessionsModule,
    // Đặt job mail chào mừng sau đăng ký (EmailQueueService)
    QueueModule,
    PassportModule,
    // Secret và thời hạn truyền riêng cho từng loại token trong AuthService
    JwtModule.register({}),
  ],
  controllers: [AuthController, PasswordResetController],
  providers: [
    AuthService,
    LoginAttemptsService,
    PasswordResetService,
    LocalStrategy,
    JwtStrategy,
    JwtRefreshStrategy,
    LocalAuthGuard,
    JwtAuthGuard,
    JwtRefreshGuard,
    RolesGuard,
  ],
  // Export guard để module khác dùng @UseGuards(JwtAuthGuard, RolesGuard) ở bước phân quyền sau
  exports: [AuthService, JwtAuthGuard, RolesGuard],
})
export class AuthModule {}
