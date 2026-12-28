import type { PrismaClient } from '../../src/generated/prisma/client';
import * as bcrypt from 'bcryptjs';
import { SessionsService } from '../../src/auth/sessions.service';
import { startTestApp, TestApp } from './helpers/app';
import { createUser } from './helpers/factories';
import { createTestPrisma } from './helpers/prisma-client';
import { resetDatabase } from './helpers/reset-db';

// Phiên đăng nhập trên MySQL thật: xoay vòng CÓ ĐIỀU KIỆN khi nhiều request đồng thời, dùng lại token cũ, thu hồi.
const PASSWORD = 'secret123';

describe('Phiên đăng nhập (MySQL thật)', () => {
  let prisma: PrismaClient;
  let ctx: TestApp;
  let email: string;
  let userId: number;
  let passwordHash: string;

  beforeAll(async () => {
    prisma = createTestPrisma();
    passwordHash = await bcrypt.hash(PASSWORD, 4);
  });

  // App mới cho mỗi ca để bộ đếm rate limit không cộng dồn
  beforeEach(async () => {
    await resetDatabase(prisma);
    const user = await createUser(prisma);
    await prisma.user.update({
      where: { id: user.id },
      data: { password: passwordHash },
    });
    email = user.email;
    userId = user.id;
    ctx = await startTestApp();
  });

  afterEach(async () => {
    await ctx.close();
  });

  afterAll(async () => {
    await prisma.$disconnect();
  });

  const post = (path: string, headers: Record<string, string> = {}) =>
    fetch(`${ctx.baseUrl}${path}`, { method: 'POST', headers });

  const cookieOf = (res: Response) =>
    res.headers.get('set-cookie')?.split(';')[0];

  async function signIn() {
    const res = await fetch(`${ctx.baseUrl}/auth/login`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ email, password: PASSWORD }),
    });
    expect(res.status).toBe(200);
    const body = (await res.json()) as { data: { accessToken: string } };
    return { cookie: cookieOf(res)!, token: body.data.accessToken };
  }

  const refresh = (cookie: string) => post('/auth/refresh', { cookie });
  const meStatus = async (token: string) =>
    (
      await fetch(`${ctx.baseUrl}/auth/me`, {
        headers: { authorization: `Bearer ${token}` },
      })
    ).status;

  // Phiên do đăng nhập tạo ra (createUser đã tạo sẵn một phiên giả cho tokenFor)
  const loginSession = () =>
    prisma.authSession.findFirstOrThrow({
      where: { userId, NOT: { id: { startsWith: 'test-session-' } } },
    });

  it('20 refresh đồng thời cùng một cookie: tất cả 200, đúng MỘT cookie mới, phiên còn sống', async () => {
    const { cookie } = await signIn();

    const responses = await Promise.all(
      Array.from({ length: 20 }, () => refresh(cookie)),
    );

    expect(responses.map((r) => r.status)).toEqual(Array(20).fill(200));
    const cookies = responses.map(cookieOf).filter(Boolean);
    expect(cookies).toHaveLength(1);
    expect((await loginSession()).revokedAt).toBeNull();
    expect((await refresh(cookies[0]!)).status).toBe(200);
  });

  it('dùng lại token cũ sau khoảng cho phép: phiên bị hủy trong DB', async () => {
    const { cookie, token } = await signIn();
    const next = cookieOf(await refresh(cookie))!;
    const session = await loginSession();
    await prisma.authSession.update({
      where: { id: session.id },
      data: { rotatedAt: new Date(Date.now() - 11_000) },
    });

    expect((await refresh(cookie)).status).toBe(401);
    expect((await loginSession()).revokedReason).toBe('TOKEN_REUSE');
    expect((await refresh(next)).status).toBe(401);
    expect(await meStatus(token)).toBe(401);
  });

  it('đăng xuất chỉ hủy phiên hiện tại; phiên đã hủy lâu và hết hạn được dọn', async () => {
    const first = await signIn();
    const second = await signIn();

    expect((await post('/auth/logout', { cookie: first.cookie })).status).toBe(
      200,
    );
    expect(await meStatus(first.token)).toBe(401);
    expect(await meStatus(second.token)).toBe(200);

    const sessions = ctx.app.get(SessionsService);
    // Vừa hủy: còn giữ lại
    expect(await sessions.deleteStale()).toBe(0);
    // 8 ngày sau: phiên đã hủy và phiên giả của createUser (hết hạn) bị xóa, phiên còn hạn thì giữ
    const later = new Date(Date.now() + 8 * 24 * 60 * 60_000);
    expect(await sessions.deleteStale(later)).toBe(2);
    expect(await meStatus(second.token)).toBe(200);
  });

  it('admin khóa tài khoản: mọi phiên bị hủy', async () => {
    const victim = await signIn();
    const admin = await createUser(prisma, { role: 'ADMIN' });

    const res = await fetch(`${ctx.baseUrl}/users/${userId}/status`, {
      method: 'PATCH',
      headers: {
        authorization: `Bearer ${ctx.tokenFor(admin.id, 'ADMIN')}`,
        'content-type': 'application/json',
      },
      body: JSON.stringify({ isActive: false }),
    });

    expect(res.status).toBe(200);
    expect((await loginSession()).revokedReason).toBe('USER_LOCKED');
    expect((await refresh(victim.cookie)).status).toBe(401);
  });
});
