import { Injectable, UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { PassportStrategy } from '@nestjs/passport';
import { ExtractJwt, Strategy } from 'passport-jwt';
import { UsersService } from '../../users/users.service';
import { MSG_UNAUTHORIZED } from '../auth.constants';
import type { AccessTokenPayload, AuthUser } from '../auth.types';
import { SessionsService } from '../sessions.service';

@Injectable()
export class JwtStrategy extends PassportStrategy(Strategy, 'jwt') {
  constructor(
    config: ConfigService,
    private readonly usersService: UsersService,
    private readonly sessions: SessionsService,
  ) {
    super({
      jwtFromRequest: ExtractJwt.fromAuthHeaderAsBearerToken(),
      secretOrKey: config.getOrThrow<string>('JWT_ACCESS_SECRET'),
      ignoreExpiration: false,
    });
  }

  // Luôn đọc lại user và phiên từ DB: khóa tài khoản, đổi role, đăng xuất có hiệu lực ngay, không đợi token hết hạn.
  async validate(payload: AccessTokenPayload): Promise<AuthUser> {
    if (!payload.sid) {
      throw new UnauthorizedException(MSG_UNAUTHORIZED);
    }
    const [user, sessionActive] = await Promise.all([
      this.usersService.findForAuth(payload.sub),
      this.sessions.isActive(payload.sid, payload.sub),
    ]);
    if (!user || !user.isActive || !sessionActive) {
      throw new UnauthorizedException(MSG_UNAUTHORIZED);
    }
    return user;
  }
}
