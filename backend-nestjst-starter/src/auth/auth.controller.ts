import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Post,
  Req,
  Res,
  UseGuards,
} from '@nestjs/common';
import type { CookieOptions, Request, Response } from 'express';
import { AuthService, IssuedRefreshToken } from './auth.service';
import { REFRESH_COOKIE_NAME, REFRESH_COOKIE_PATH } from './auth.constants';
import type { AuthUser, RefreshContext } from './auth.types';
import { readRefreshCookie } from './refresh-cookie';
import { CurrentUser } from './decorators/current-user.decorator';
import { RegisterDto } from './dto/register.dto';
import { JwtRefreshGuard } from './guards/jwt-refresh.guard';
import { LocalAuthGuard } from './guards/local-auth.guard';
import { Public } from './decorators/public.decorator';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { ApiErrors } from '../swagger/api-envelope.decorator';
import {
  LoginDocs,
  LogoutAllDocs,
  LogoutDocs,
  RefreshDocs,
} from '../swagger/flows/auth.docs';
import {
  LOGIN_RATE_LIMIT,
  REFRESH_RATE_LIMIT,
  REGISTER_RATE_LIMIT,
} from '../rate-limit/rate-limit.constants';
import { RateLimit } from '../rate-limit/rate-limit.decorator';

// Tùy chọn cookie dùng chung cho set và clear (clear phải trùng path/sameSite thì trình duyệt mới xóa)
function baseCookieOptions(): CookieOptions {
  return {
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
    path: REFRESH_COOKIE_PATH,
  };
}

function setRefreshCookie(res: Response, tokens: IssuedRefreshToken) {
  res.cookie(REFRESH_COOKIE_NAME, tokens.refreshToken, {
    ...baseCookieOptions(),
    expires: tokens.refreshExpiresAt,
  });
}

@ApiTags('Auth')
@Controller('auth')
export class AuthController {
  constructor(private readonly authService: AuthService) {}

  // Chỉ trả user, không tự đăng nhập
  @Public()
  @Post('register')
  @RateLimit('register', REGISTER_RATE_LIMIT)
  @ApiErrors(409)
  register(@Body() dto: RegisterDto) {
    return this.authService.register(dto);
  }

  @Public()
  @Post('login')
  @RateLimit('login', LOGIN_RATE_LIMIT)
  @HttpCode(HttpStatus.OK)
  @UseGuards(LocalAuthGuard)
  @LoginDocs() // body do guard đọc nên phải khai trong tài liệu
  async login(
    @CurrentUser() user: AuthUser,
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ) {
    const tokens = await this.authService.startSession(
      user,
      req.headers['user-agent'],
      readRefreshCookie(req),
    );
    setRefreshCookie(res, tokens);
    return { accessToken: tokens.accessToken, user };
  }

  @Public()
  @Post('refresh')
  @RateLimit('refresh', REFRESH_RATE_LIMIT)
  @HttpCode(HttpStatus.OK)
  @UseGuards(JwtRefreshGuard)
  @RefreshDocs()
  async refresh(
    @CurrentUser() context: RefreshContext,
    @Res({ passthrough: true }) res: Response,
  ) {
    const { accessToken, refresh } = await this.authService.refresh(context);
    if (refresh) setRefreshCookie(res, refresh);
    return { accessToken };
  }

  // Không đòi access token: hết hạn rồi vẫn phải đăng xuất được
  @Public()
  @Post('logout')
  @LogoutDocs()
  @HttpCode(HttpStatus.OK)
  async logout(@Req() req: Request, @Res({ passthrough: true }) res: Response) {
    res.clearCookie(REFRESH_COOKIE_NAME, baseCookieOptions());
    await this.authService.logout(readRefreshCookie(req));
    return { message: 'Đăng xuất thành công' };
  }

  @Post('logout-all')
  @ApiBearerAuth()
  @LogoutAllDocs()
  @HttpCode(HttpStatus.OK)
  async logoutAll(
    @CurrentUser() user: AuthUser,
    @Res({ passthrough: true }) res: Response,
  ) {
    await this.authService.logoutAll(user.id);
    res.clearCookie(REFRESH_COOKIE_NAME, baseCookieOptions());
    return { message: 'Đã đăng xuất khỏi mọi thiết bị' };
  }

  @Get('me')
  @ApiBearerAuth()
  me(@CurrentUser() user: AuthUser) {
    return user;
  }
}
