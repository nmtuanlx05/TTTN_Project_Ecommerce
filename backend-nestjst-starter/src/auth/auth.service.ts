import { randomUUID } from 'node:crypto';
import {
  ForbiddenException,
  Injectable,
  Logger,
  UnauthorizedException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import * as bcrypt from 'bcryptjs';
import { Role } from '../generated/prisma/enums';
import { EmailQueueService } from '../queue/email-queue.service';
import { UsersService } from '../users/users.service';
import {
  MSG_ACCOUNT_LOCKED,
  MSG_INVALID_CREDENTIALS,
  MSG_UNAUTHORIZED,
  REFRESH_REUSE_GRACE_MS,
  SESSION_MAX_AGE_MS,
} from './auth.constants';
import type {
  AccessTokenPayload,
  AuthUser,
  RefreshContext,
  RefreshTokenPayload,
} from './auth.types';
import { RegisterDto } from './dto/register.dto';
import { hashToken, SessionsService } from './sessions.service';

export interface IssuedRefreshToken {
  refreshToken: string;
  // Thời điểm refresh token hết hạn, dùng làm `expires` của cookie
  refreshExpiresAt: Date;
}

export type IssuedTokens = IssuedRefreshToken & { accessToken: string };

export interface RefreshResult {
  accessToken: string;
  // null: giữ nguyên cookie (trình duyệt đã nhận token mới từ request song song)
  refresh: IssuedRefreshToken | null;
}

@Injectable()
export class AuthService {
  private readonly logger = new Logger(AuthService.name);

  // Hash giả (cùng cost 10 với lúc tạo user) để vẫn tốn thời gian so sánh khi email không tồn tại,
  // tránh lộ email nào có trong hệ thống qua thời gian phản hồi.
  private readonly dummyHash = bcrypt.hashSync('dummy-password-for-timing', 10);

  constructor(
    private readonly usersService: UsersService,
    private readonly jwtService: JwtService,
    private readonly config: ConfigService,
    private readonly emailQueue: EmailQueueService,
    private readonly sessions: SessionsService,
  ) {}

  // Đăng ký luôn tạo CUSTOMER; băm mật khẩu và kiểm tra trùng email (409) do UsersService.create đảm nhiệm.
  async register(dto: RegisterDto) {
    const user = await this.usersService.create({
      email: dto.email,
      password: dto.password,
      name: dto.name ?? dto.email.split('@')[0],
      phone: dto.phone,
      role: Role.CUSTOMER,
    });
    this.queueWelcomeMail(user.id);
    return user;
  }

  // Mail chào mừng: đặt job SAU khi user đã lưu DB, kiểu "bắn rồi quên". Lỗi hàng đợi/Redis chỉ được ghi log (mã lỗi),
  // KHÔNG được làm hỏng đăng ký. Cố ý chỉ hook ở đây, không hook ở UsersService.create (Admin tạo user cũng gọi hàm đó).
  private queueWelcomeMail(userId: number) {
    try {
      void this.emailQueue
        .addWelcome(userId)
        .catch((error: unknown) => this.logWelcomeFailure(userId, error));
    } catch (error) {
      // addWelcome ném lỗi đồng bộ (không phải promise reject)
      this.logWelcomeFailure(userId, error);
    }
  }

  // Chỉ ghi mã lỗi đã lọc, không ghi message thô (có thể chứa địa chỉ máy chủ hay mật khẩu) và không ghi email
  private logWelcomeFailure(userId: number, error: unknown) {
    const code = (error as { code?: unknown } | null)?.code;
    const safeCode =
      typeof code === 'string' && /^[A-Z][A-Z0-9_]{1,30}$/.test(code)
        ? code
        : 'UNKNOWN';
    this.logger.warn(
      `Không đặt được job mail chào mừng cho userId=${userId} (code=${safeCode}); đăng ký vẫn thành công`,
    );
  }

  async validateUser(email: string, password: string): Promise<AuthUser> {
    const found = await this.usersService.findByEmailWithPassword(email);

    // Luôn gọi compare, kể cả khi không có user
    const matched = await bcrypt.compare(
      password,
      found?.password ?? this.dummyHash,
    );
    if (!found || !matched) {
      throw new UnauthorizedException(MSG_INVALID_CREDENTIALS);
    }
    // Chỉ báo "bị khóa" sau khi mật khẩu đúng, để người lạ không dò được tài khoản nào bị khóa
    if (!found.isActive) {
      throw new ForbiddenException(MSG_ACCOUNT_LOCKED);
    }
    // Bỏ password trước khi trả ra khỏi service
    return {
      id: found.id,
      email: found.email,
      name: found.name,
      phone: found.phone,
      avatarUrl: found.avatarUrl,
      role: found.role,
      isActive: found.isActive,
      createdAt: found.createdAt,
      updatedAt: found.updatedAt,
    };
  }

  // Đăng nhập: mở một phiên mới cho thiết bị này. Trình duyệt đang giữ cookie của phiên cũ thì hủy phiên đó
  // (cookie sắp bị ghi đè nên không còn ai dùng được nó một cách chính đáng).
  async startSession(
    user: Pick<AuthUser, 'id' | 'role'>,
    userAgent: string | undefined,
    previousRefreshToken: string | null,
  ): Promise<IssuedTokens> {
    if (previousRefreshToken) {
      await this.revokeByToken(previousRefreshToken, 'REPLACED');
    }
    const id = randomUUID();
    const expiresAt = new Date(Date.now() + SESSION_MAX_AGE_MS);
    const refresh = await this.signRefreshToken(user.id, id, expiresAt);
    await this.sessions.create({
      id,
      userId: user.id,
      tokenHash: hashToken(refresh.refreshToken),
      userAgent: userAgent?.slice(0, 255) ?? null,
      expiresAt,
    });
    return { accessToken: await this.signAccessToken(user, id), ...refresh };
  }

  // Xoay vòng refresh token. Token đúng chữ ký nhưng không còn khớp phiên nghĩa là token CŨ bị dùng lại
  // (có thể bị đánh cắp) → hủy cả phiên. Ngoại lệ: token vừa bị thay vài giây trước (nhiều tab cùng gọi).
  async refresh({
    user,
    sessionId,
    refreshToken,
  }: RefreshContext): Promise<RefreshResult> {
    const presented = hashToken(refreshToken);
    let session = await this.findUsableSession(sessionId, user.id);

    if (session.tokenHash === presented) {
      const next = await this.signRefreshToken(
        user.id,
        sessionId,
        session.expiresAt,
      );
      const rotated = await this.sessions.rotate(
        sessionId,
        presented,
        hashToken(next.refreshToken),
      );
      if (rotated) {
        return {
          accessToken: await this.signAccessToken(user, sessionId),
          refresh: next,
        };
      }
      // Request khác vừa đổi token (hoặc vừa hủy phiên): đọc lại rồi xét như token cũ
      session = await this.findUsableSession(sessionId, user.id);
    }

    const justRotated =
      session.previousTokenHash === presented &&
      session.rotatedAt !== null &&
      Date.now() - session.rotatedAt.getTime() <= REFRESH_REUSE_GRACE_MS;
    if (justRotated) {
      return {
        accessToken: await this.signAccessToken(user, sessionId),
        refresh: null,
      };
    }

    await this.sessions.revoke(sessionId, 'TOKEN_REUSE');
    this.logger.warn(
      `Refresh token cũ bị dùng lại, đã hủy phiên của userId=${user.id}`,
    );
    throw new UnauthorizedException(MSG_UNAUTHORIZED);
  }

  // Đăng xuất thiết bị hiện tại. Chỉ cần refresh token (kể cả đã hết hạn), không cần access token.
  async logout(refreshToken: string | null): Promise<void> {
    if (refreshToken) await this.revokeByToken(refreshToken, 'LOGOUT');
  }

  logoutAll(userId: number): Promise<void> {
    return this.sessions.revokeAllForUser(userId, 'LOGOUT_ALL');
  }

  private async revokeByToken(token: string, reason: 'LOGOUT' | 'REPLACED') {
    let payload: RefreshTokenPayload;
    try {
      // Vẫn kiểm chữ ký (người lạ không tự bịa được sid), chỉ bỏ qua hạn
      payload = await this.jwtService.verifyAsync<RefreshTokenPayload>(token, {
        secret: this.config.getOrThrow<string>('JWT_REFRESH_SECRET'),
        ignoreExpiration: true,
      });
    } catch {
      return; // cookie rác: không có phiên nào để hủy
    }
    if (payload.sid) await this.sessions.revoke(payload.sid, reason);
  }

  private async findUsableSession(id: string, userId: number) {
    const session = await this.sessions.findById(id);
    if (
      !session ||
      session.userId !== userId ||
      session.revokedAt !== null ||
      session.expiresAt <= new Date()
    ) {
      throw new UnauthorizedException(MSG_UNAUTHORIZED);
    }
    return session;
  }

  private signAccessToken(
    user: Pick<AuthUser, 'id' | 'role'>,
    sessionId: string,
  ) {
    const payload: AccessTokenPayload = {
      sub: user.id,
      role: user.role,
      sid: sessionId,
    };
    return this.jwtService.signAsync(payload, {
      secret: this.config.getOrThrow<string>('JWT_ACCESS_SECRET'),
      expiresIn: this.config.getOrThrow('JWT_ACCESS_EXPIRES_IN'),
    });
  }

  // Hạn của token = JWT_REFRESH_EXPIRES_IN (không dùng lâu thì hết), nhưng không vượt hạn tối đa của phiên
  private async signRefreshToken(
    userId: number,
    sessionId: string,
    sessionExpiresAt: Date,
  ): Promise<IssuedRefreshToken> {
    const payload: RefreshTokenPayload = {
      sub: userId,
      sid: sessionId,
      jti: randomUUID(),
    };
    const secret = this.config.getOrThrow<string>('JWT_REFRESH_SECRET');
    let refreshToken = await this.jwtService.signAsync(payload, {
      secret,
      expiresIn: this.config.getOrThrow('JWT_REFRESH_EXPIRES_IN'),
    });
    let { exp } = this.jwtService.decode<{ exp: number }>(refreshToken);

    const sessionExp = Math.floor(sessionExpiresAt.getTime() / 1000);
    if (exp > sessionExp) {
      exp = sessionExp;
      refreshToken = await this.jwtService.signAsync(
        { ...payload, exp },
        { secret },
      );
    }
    return { refreshToken, refreshExpiresAt: new Date(exp * 1000) };
  }
}
