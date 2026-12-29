import type { PrismaClient } from '../../src/generated/prisma/client';
import { hashToken } from '../../src/auth/sessions.service';
import { startTestApp, TestApp } from './helpers/app';
import { createUser } from './helpers/factories';
import { createTestPrisma } from './helpers/prisma-client';
import { resetDatabase } from './helpers/reset-db';

// Đặt lại mật khẩu trên MySQL thật: câu cập nhật CÓ ĐIỀU KIỆN phải cho đúng MỘT request dùng được token.
const TOKEN = 'token-dung-de-thu-tren-db-that';

describe('Đặt lại mật khẩu (MySQL thật)', () => {
  let prisma: PrismaClient;
  let ctx: TestApp;
  let userId: number;

  beforeAll(() => {
    prisma = createTestPrisma();
  });

  beforeEach(async () => {
    await resetDatabase(prisma);
    userId = (await createUser(prisma)).id;
    await prisma.user.update({
      where: { id: userId },
      data: {
        passwordResetTokenHash: hashToken(TOKEN),
        passwordResetExpiresAt: new Date(Date.now() + 15 * 60_000),
      },
    });
    ctx = await startTestApp();
  });

  afterEach(async () => {
    await ctx.close();
  });

  afterAll(async () => {
    await prisma.$disconnect();
  });

  const reset = (password: string) =>
    fetch(`${ctx.baseUrl}/auth/reset-password`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ token: TOKEN, password }),
    });

  it('nhiều request đồng thời cùng một token: đúng một thành công, mọi phiên bị thu hồi', async () => {
    const responses = await Promise.all(
      Array.from({ length: 8 }, (_, i) => reset(`mat-khau-${i}`)),
    );
    const tally: Record<string, number> = {};
    for (const res of responses) {
      const { code } = (await res.json()) as { code?: string };
      const key = code ? `${res.status}:${code}` : String(res.status);
      tally[key] = (tally[key] ?? 0) + 1;
    }

    expect(tally).toEqual({ '200': 1, '400:RESET_TOKEN_INVALID': 7 });
    const user = await prisma.user.findUniqueOrThrow({
      where: { id: userId },
    });
    expect(user.passwordResetTokenHash).toBeNull();
    expect(user.passwordResetExpiresAt).toBeNull();
    const active = await prisma.authSession.count({
      where: { userId, revokedAt: null },
    });
    expect(active).toBe(0);
  });
});
