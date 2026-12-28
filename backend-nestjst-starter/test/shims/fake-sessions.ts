import { SessionsService } from '../../src/auth/sessions.service';

// Cho các e2e chỉ cần "đã đăng nhập": phiên TEST_SESSION_ID luôn còn sống, không cần bảng auth_sessions.
// Hành vi thật của phiên được kiểm ở auth.e2e-spec.ts và test/db/auth-sessions.db-spec.ts.
export const TEST_SESSION_ID = 'test-session';

export const fakeSessionsProvider = {
  provide: SessionsService,
  useValue: {
    isActive: (id: string) => Promise.resolve(id === TEST_SESSION_ID),
  },
};
