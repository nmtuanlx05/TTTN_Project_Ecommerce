import { applyDecorators } from '@nestjs/common';
import { ApiCookieAuth, ApiOperation } from '@nestjs/swagger';
import {
  MSG_ACCOUNT_LOCKED,
  MSG_INVALID_CREDENTIALS,
  MSG_TOKEN_EXPIRED,
  REFRESH_COOKIE_NAME,
  REFRESH_COOKIE_PATH,
} from '../../auth/auth.constants';
import type { AuthUser } from '../../auth/auth.types';
import { LoginDto } from '../../auth/dto/login.dto';
import { ApiErrors } from '../api-envelope.decorator';
import { REFRESH_COOKIE_SECURITY } from '../swagger.config';
import { FlowDocs, Json } from './flow-docs';

const COOKIE = `cookie \`${REFRESH_COOKIE_NAME}\` (httpOnly, sameSite=lax, path=${REFRESH_COOKIE_PATH}, secure chỉ ở production)`;

interface LoginResult {
  accessToken: string;
  user: Json<AuthUser>;
}

export const LoginDocs = () =>
  FlowDocs<LoginResult>({
    summary: 'Đăng nhập',
    who: 'Bất kỳ ai có tài khoản (mọi vai trò).',
    conditions: [
      'Email được bỏ khoảng trắng và chuyển chữ thường trước khi so khớp.',
      'Tài khoản đang bị khóa chỉ được báo khóa khi mật khẩu đúng.',
    ],
    effects: [
      `Đặt ${COOKIE} chứa refresh token.`,
      'Không ghi database, không gửi mail. Chưa giới hạn số lần đăng nhập sai.',
    ],
    request: {
      type: LoginDto,
      examples: {
        khach: {
          summary: 'Đăng nhập',
          value: { email: 'khach@example.com', password: 'matkhau-vi-du' },
        },
      },
    },
    success: {
      status: 200,
      examples: {
        thanhCong: {
          summary: 'Trả access token, đặt cookie refresh',
          value: {
            accessToken: '<access-token>',
            user: {
              id: 7,
              email: 'khach@example.com',
              name: 'Nguyễn Văn A',
              phone: '0912345678',
              avatarUrl: null,
              role: 'CUSTOMER',
              isActive: true,
              createdAt: '2026-11-01T02:00:00.000Z',
              updatedAt: '2026-11-01T02:00:00.000Z',
            },
          },
        },
      },
    },
    errors: [
      {
        status: 400,
        message: 'Dữ liệu không hợp lệ',
        errors: [{ field: 'email', message: 'Email không đúng định dạng' }],
      },
      { status: 401, message: MSG_INVALID_CREDENTIALS },
      { status: 403, message: MSG_ACCOUNT_LOCKED },
    ],
  });

export const RefreshDocs = () =>
  applyDecorators(
    ApiCookieAuth(REFRESH_COOKIE_SECURITY),
    ApiOperation({
      summary: 'Làm mới access token',
      description: [
        `Đọc refresh token từ ${COOKIE}, không đọc header Authorization và không có body.`,
        'Thành công: trả `accessToken` mới và **xoay vòng** cookie (đặt refresh token mới). Refresh token cũ không bị thu hồi phía server.',
        'Trình duyệt tự gửi cookie sau khi đăng nhập trên cùng origin; nút Authorize không đặt được cookie httpOnly.',
        `Thiếu, sai hoặc hết hạn cookie, hoặc tài khoản bị khóa: 401 (hết hạn thì message "${MSG_TOKEN_EXPIRED}").`,
      ].join('\n\n'),
    }),
    ApiErrors(401),
  );

export const LogoutDocs = () =>
  ApiOperation({
    summary: 'Đăng xuất',
    description: `Xóa ${COOKIE}. Không thu hồi token phía server: access token và refresh token đã phát vẫn dùng được tới khi hết hạn.`,
  });
