import {
  Body,
  Controller,
  HttpCode,
  HttpStatus,
  Post,
  Req,
} from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import { normalizeIp } from '@nestjs/throttler';
import type { Request } from 'express';
import {
  FORGOT_PASSWORD_RATE_LIMIT,
  RESET_PASSWORD_RATE_LIMIT,
} from '../rate-limit/rate-limit.constants';
import { RateLimit } from '../rate-limit/rate-limit.decorator';
import { ApiErrors } from '../swagger/api-envelope.decorator';
import {
  MSG_PASSWORD_RESET_DONE,
  MSG_PASSWORD_RESET_REQUESTED,
} from './auth.constants';
import { Public } from './decorators/public.decorator';
import { ForgotPasswordDto } from './dto/forgot-password.dto';
import { ResetPasswordDto } from './dto/reset-password.dto';
import { PasswordResetService } from './password-reset.service';

@ApiTags('Auth')
@Controller('auth')
export class PasswordResetController {
  constructor(private readonly passwordReset: PasswordResetService) {}

  @Public()
  @Post('forgot-password')
  @RateLimit('forgot-password', FORGOT_PASSWORD_RATE_LIMIT)
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Xin liên kết đặt lại mật khẩu qua email' })
  @ApiErrors(429)
  async forgot(@Body() dto: ForgotPasswordDto) {
    await this.passwordReset.request(dto.email);
    return { message: MSG_PASSWORD_RESET_REQUESTED };
  }

  @Public()
  @Post('reset-password')
  @RateLimit('reset-password', RESET_PASSWORD_RATE_LIMIT)
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'Đặt mật khẩu mới bằng token, thu hồi mọi phiên đăng nhập',
  })
  @ApiErrors(429)
  async reset(@Body() dto: ResetPasswordDto, @Req() req: Request) {
    await this.passwordReset.reset(
      dto.token,
      dto.password,
      normalizeIp(req.ip ?? ''),
    );
    return { message: MSG_PASSWORD_RESET_DONE };
  }
}
