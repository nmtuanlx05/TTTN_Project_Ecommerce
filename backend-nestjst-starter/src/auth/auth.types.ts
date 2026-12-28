import { Role } from '../generated/prisma/enums';

// Payload access token. `sid` là id phiên đăng nhập: phiên bị hủy thì token mất hiệu lực ngay.
export interface AccessTokenPayload {
  sub: number;
  role: Role;
  sid: string;
}

// Payload refresh token (không cần role: lúc refresh luôn đọc lại user từ DB).
// `jti` ngẫu nhiên để hai token cấp trong cùng một giây vẫn khác nhau.
export interface RefreshTokenPayload {
  sub: number;
  sid: string;
  jti: string;
}

// User an toàn (không có password) được gắn vào req.user sau khi xác thực
export interface AuthUser {
  id: number;
  email: string;
  name: string | null;
  phone: string | null;
  avatarUrl: string | null;
  role: Role;
  isActive: boolean;
  createdAt: Date;
  updatedAt: Date;
}

// req.user của POST /auth/refresh
export interface RefreshContext {
  user: AuthUser;
  sessionId: string;
  refreshToken: string;
}
