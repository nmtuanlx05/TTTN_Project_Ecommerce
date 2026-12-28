import { Injectable, UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { PassportStrategy } from '@nestjs/passport';
import type { Request } from 'express';
import { Strategy } from 'passport-jwt';
import { UsersService } from '../../users/users.service';
import { MSG_UNAUTHORIZED } from '../auth.constants';
import type { RefreshContext, RefreshTokenPayload } from '../auth.types';
import { readRefreshCookie } from '../refresh-cookie';

// Ở đây chỉ kiểm chữ ký, hạn và user. Phiên (còn sống không, token có phải bản mới nhất không) do AuthService.refresh kiểm.
@Injectable()
export class JwtRefreshStrategy extends PassportStrategy(
  Strategy,
  'jwt-refresh',
) {
  constructor(
    config: ConfigService,
    private readonly usersService: UsersService,
  ) {
    super({
      // Refresh token nằm trong cookie httpOnly, không đọc từ header
      jwtFromRequest: (req: Request) => readRefreshCookie(req),
      secretOrKey: config.getOrThrow<string>('JWT_REFRESH_SECRET'),
      ignoreExpiration: false,
      passReqToCallback: true,
    });
  }

  async validate(
    req: Request,
    payload: RefreshTokenPayload,
  ): Promise<RefreshContext> {
    const refreshToken = readRefreshCookie(req);
    // Token cấp trước khi có bảng phiên không có sid: phải đăng nhập lại
    if (!payload.sid || !refreshToken) {
      throw new UnauthorizedException(MSG_UNAUTHORIZED);
    }
    const user = await this.usersService.findForAuth(payload.sub);
    if (!user || !user.isActive) {
      throw new UnauthorizedException(MSG_UNAUTHORIZED);
    }
    return { user, sessionId: payload.sid, refreshToken };
  }
}
