import { createHash } from 'node:crypto';
import { ForbiddenException, Injectable, Logger } from '@nestjs/common';
import * as bcrypt from 'bcryptjs';
import { badRequest } from '../common/errors/coded-errors';
import { PrismaService } from '../prisma/prisma.service';
import { EmailQueueService } from '../queue/email-queue.service';
import { safeErrorCode } from '../queue/safe-error-code';
import { FORGOT_PASSWORD_EMAIL_LIMITS } from '../rate-limit/rate-limit.constants';
import { ResilientThrottlerStorage } from '../rate-limit/resilient-throttler.storage';
import { MSG_ACCOUNT_LOCKED, MSG_RESET_TOKEN_INVALID } from './auth.constants';
import { LoginAttemptsService } from './login-attempts.service';
import { hashToken, SessionsService } from './sessions.service';

const invalidToken = () =>
  badRequest('RESET_TOKEN_INVALID', MSG_RESET_TOKEN_INVALID);

@Injectable()
export class PasswordResetService {
  private readonly logger = new Logger(PasswordResetService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly emailQueue: EmailQueueService,
    private readonly sessions: SessionsService,
    private readonly loginAttempts: LoginAttemptsService,
    private readonly throttle: ResilientThrottlerStorage,
  ) {}

  // Không bao giờ cho người gọi biết email có tài khoản hay không: mọi nhánh đều kết thúc như nhau,
  // không ghi DB và không chờ hàng đợi (tránh lộ qua thời gian phản hồi).
  async request(email: string): Promise<void> {
    if (!(await this.allowedForEmail(email))) return;
    const user = await this.prisma.user.findUnique({
      where: { email },
      select: { id: true, isActive: true },
    });
    if (!user || !user.isActive) return;

    const fail = (error: unknown) =>
      this.logger.warn(
        `Không đặt được job đặt lại mật khẩu cho userId=${user.id} (code=${safeErrorCode(error)})`,
      );
    try {
      void this.emailQueue.addPasswordReset(user.id, new Date()).catch(fail);
    } catch (error) {
      fail(error);
    }
  }

  async reset(token: string, password: string, ip: string): Promise<void> {
    const tokenHash = hashToken(token);
    const user = await this.prisma.user.findUnique({
      where: { passwordResetTokenHash: tokenHash },
      select: {
        id: true,
        email: true,
        isActive: true,
        passwordResetExpiresAt: true,
      },
    });
    const expiresAt = user?.passwordResetExpiresAt;
    if (!user || !expiresAt || expiresAt <= new Date()) throw invalidToken();
    if (!user.isActive) throw new ForbiddenException(MSG_ACCOUNT_LOCKED);

    const hashedPassword = await bcrypt.hash(password, 10);
    await this.prisma.$transaction(async (tx) => {
      // MỘT câu có điều kiện: đổi mật khẩu và tiêu thụ token cùng lúc. Request thứ hai cùng token, hoặc tài khoản
      // vừa bị khóa, khớp 0 dòng.
      const { count } = await tx.user.updateMany({
        where: {
          id: user.id,
          isActive: true,
          passwordResetTokenHash: tokenHash,
          passwordResetExpiresAt: { gt: new Date() },
        },
        data: {
          password: hashedPassword,
          passwordResetTokenHash: null,
          passwordResetExpiresAt: null,
        },
      });
      if (count !== 1) throw invalidToken();
      await this.sessions.revokeAllForUser(user.id, 'PASSWORD_RESET', tx);
    });

    // Gỡ khóa đăng nhập do nhập sai, chỉ cho IP đang đặt lại
    await this.loginAttempts.clear(user.email, ip);
  }

  // Giới hạn theo email (băm để Redis không chứa dữ liệu cá nhân)
  private async allowedForEmail(email: string): Promise<boolean> {
    const digest = createHash('sha256').update(email).digest('hex');
    for (const { name, limit, ttl } of FORGOT_PASSWORD_EMAIL_LIMITS) {
      const { isBlocked } = await this.throttle.increment(
        `${name}:${digest}`,
        ttl,
        limit,
        ttl,
        name,
      );
      if (isBlocked) return false;
    }
    return true;
  }
}
