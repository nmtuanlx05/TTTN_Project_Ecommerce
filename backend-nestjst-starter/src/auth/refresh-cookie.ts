import type { Request } from 'express';
import { REFRESH_COOKIE_NAME } from './auth.constants';

// Đọc refresh token từ cookie (cần cookie-parser)
export function readRefreshCookie(req: Request): string | null {
  return (
    (req?.cookies as Record<string, string> | undefined)?.[
      REFRESH_COOKIE_NAME
    ] ?? null
  );
}
