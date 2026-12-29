// res.body của supertest có kiểu any; test chỉ đọc để so sánh nên tắt các rule unsafe-* cho file này.
/* eslint-disable @typescript-eslint/no-unsafe-member-access */
import { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import * as bcrypt from 'bcryptjs';
import type { Job } from 'bullmq';
import cookieParser from 'cookie-parser';
import request from 'supertest';
import { App } from 'supertest/types';
import { configureApp } from '../src/app.setup';
import { SessionCleanupCron } from '../src/auth/session-cleanup.cron';
import { hashToken } from '../src/auth/sessions.service';
import { MediaCleanupCron } from '../src/media/media-cleanup.cron';
import { PaymentExpiryCron } from '../src/payments/payment-expiry.cron';
import { PrismaService } from '../src/prisma/prisma.service';
import { EmailProcessor } from '../src/queue/email.processor';
import { QueueModule } from '../src/queue/queue.module';
import { QueueWorkerModule } from '../src/queue/queue-worker.module';
import { SECURITY_REDIS } from '../src/rate-limit/security-redis';
import { applySecurity } from '../src/security.setup';
import {
  FakeEmailQueueService,
  FakeQueueModule,
  NoopQueueWorkerModule,
} from './shims/fake-queue.module';

// Quên mật khẩu trên AppModule THẬT, Prisma giả trong bộ nhớ, không Redis, không gửi mail thật.
// EmailProcessor được gọi tay với mail giả để lấy đúng link mà người dùng sẽ nhận.
Object.assign(process.env, {
  DATABASE_URL: 'mysql://test:test@127.0.0.1:1/unreachable',
  REDIS_URL: 'redis://127.0.0.1:1',
  QUEUE_WORKER_ENABLED: 'false',
  JWT_ACCESS_SECRET: 'test-access-secret',
  JWT_ACCESS_EXPIRES_IN: '15m',
  JWT_REFRESH_SECRET: 'test-refresh-secret',
  JWT_REFRESH_EXPIRES_IN: '7d',
  MAIL_HOST: '127.0.0.1',
  MAIL_PORT: '1',
  MAIL_FROM: 'no-reply@example.com',
  FRONTEND_URL: 'http://localhost:5173',
});

type Row = Record<string, unknown>;

// Đủ cho các điều kiện code dùng: bằng, null và { gt }
const matches = (row: Row, where: Row) =>
  Object.entries(where).every(([key, expected]) => {
    if (expected && typeof expected === 'object' && 'gt' in expected) {
      return (row[key] as Date) > (expected.gt as Date);
    }
    return row[key] === expected;
  });

function createFakePrisma() {
  const users: Row[] = [];
  const sessions: Row[] = [];
  const findUnique =
    (rows: Row[]) =>
    ({ where }: { where: Row }) => {
      const found = rows.find((row) => matches(row, where));
      return Promise.resolve(found ? { ...found } : null);
    };
  const updateMany =
    (rows: Row[]) =>
    ({ where, data }: { where: Row; data: Row }) => {
      const found = rows.filter((row) => matches(row, where));
      found.forEach((row) => Object.assign(row, data));
      return Promise.resolve({ count: found.length });
    };
  const fake = {
    users,
    sessions,
    user: { findUnique: findUnique(users), updateMany: updateMany(users) },
    authSession: {
      findUnique: findUnique(sessions),
      updateMany: updateMany(sessions),
      create: ({ data }: { data: Row }) => {
        sessions.push({ revokedAt: null, previousTokenHash: null, ...data });
        return Promise.resolve({ id: data.id });
      },
    },
    $transaction: (fn: (tx: unknown) => unknown) => fn(fake),
  };
  return fake;
}

const OLD = 'mat-khau-cu';
const NEW = 'mat-khau-moi';
const GENERIC =
  'Nếu email này có tài khoản, chúng tôi đã gửi liên kết đặt lại mật khẩu. Vui lòng kiểm tra hộp thư.';

describe('Quên mật khẩu (e2e)', () => {
  let app: INestApplication<App>;
  let prisma: ReturnType<typeof createFakePrisma>;
  let queue: FakeEmailQueueService;
  let oldHash: string;
  let counter = 0;
  const nextIp = () => `203.0.113.${++counter}`;
  const sent: { to: string; text: string; html: string }[] = [];

  const post = (path: string, body: object, ip = nextIp()) =>
    request(app.getHttpServer())
      .post(path)
      .set('X-Forwarded-For', ip)
      .send(body);
  const forgot = (email: string, ip?: string) =>
    post('/auth/forgot-password', { email }, ip);
  const reset = (token: string, password = NEW, ip?: string) =>
    post('/auth/reset-password', { token, password }, ip);
  const login = (email: string, password: string, ip?: string) =>
    post('/auth/login', { email, password }, ip);

  // Mỗi test một email riêng vì giới hạn theo email là 1 lần/phút
  const addUser = (isActive = true) => {
    const user = {
      id: prisma.users.length + 1,
      email: `user${prisma.users.length + 1}@example.com`,
      name: 'Lan Anh',
      password: oldHash,
      role: 'CUSTOMER',
      isActive,
      passwordResetTokenHash: null as string | null,
      passwordResetExpiresAt: null as Date | null,
    };
    prisma.users.push(user);
    return user;
  };

  const runWorker = (data: unknown) =>
    new EmailProcessor(
      prisma as never,
      {
        send: (mail: (typeof sent)[number]) => {
          sent.push(mail);
          return Promise.resolve({});
        },
      } as never,
      { get: (key: string) => process.env[key] } as never,
    ).process({ name: 'password-reset', data } as Job);

  const jobData = () => {
    const job = queue.jobs.at(-1);
    if (job?.type !== 'password-reset') throw new Error('Không có job');
    return {
      userId: job.data.userId,
      requestedAt: job.data.requestedAt.toISOString(),
    };
  };

  // Đi hết luồng xin link, trả về token nằm trong thư
  const issueToken = async (email: string) => {
    await forgot(email).expect(200);
    await runWorker(jobData());
    return /#token=([\w-]+)/.exec(sent.at(-1)!.text)![1];
  };

  beforeAll(async () => {
    oldHash = await bcrypt.hash(OLD, 4);
    prisma = createFakePrisma();

    const { AppModule } = await import('../src/app.module');
    const moduleRef = await Test.createTestingModule({ imports: [AppModule] })
      .overrideProvider(PrismaService)
      .useValue(prisma)
      .overrideProvider(PaymentExpiryCron)
      .useValue({})
      .overrideProvider(MediaCleanupCron)
      .useValue({})
      .overrideProvider(SessionCleanupCron)
      .useValue({})
      .overrideProvider(SECURITY_REDIS)
      .useValue(null)
      .overrideModule(QueueModule)
      .useModule(FakeQueueModule)
      .overrideModule(QueueWorkerModule)
      .useModule(NoopQueueWorkerModule)
      .compile();

    app = moduleRef.createNestApplication();
    app.use(cookieParser());
    configureApp(app);
    applySecurity(app, 'http://localhost:5173', {});
    await app.init();
    queue = moduleRef.get(FakeEmailQueueService);
  });

  beforeEach(() => {
    queue.jobs.length = 0;
    sent.length = 0;
  });

  afterAll(async () => {
    await app.close();
  });

  it('email có, không có hay bị khóa đều trả y hệt nhau; chỉ tài khoản hoạt động có job', async () => {
    const active = addUser();
    const locked = addUser(false);

    const results: unknown[] = [];
    for (const email of [active.email, 'khong-co@example.com', locked.email]) {
      const res = await forgot(email).expect(200);
      results.push(res.body);
    }

    expect(results[0]).toEqual({ success: true, data: { message: GENERIC } });
    expect(results[1]).toEqual(results[0]);
    expect(results[2]).toEqual(results[0]);
    expect(queue.jobs).toHaveLength(1);
    expect(jobData().userId).toBe(active.id);
  });

  it('hàng đợi lỗi vẫn trả 200', async () => {
    const user = addUser();
    const spy = jest
      .spyOn(queue, 'addPasswordReset')
      .mockRejectedValueOnce(new Error('redis down'));
    await forgot(user.email).expect(200);
    expect(spy).toHaveBeenCalledTimes(1);
    spy.mockRestore();
  });

  it('DB chỉ giữ bản băm, hạn đúng 15 phút kể từ lúc yêu cầu; token không nằm trong job', async () => {
    const user = addUser();
    const token = await issueToken(user.email);

    expect(user.passwordResetTokenHash).toBe(hashToken(token));
    expect(user.passwordResetTokenHash).not.toContain(token);
    expect(JSON.stringify(queue.jobs)).not.toContain(token);
    const requestedAt = new Date(jobData().requestedAt).getTime();
    expect(user.passwordResetExpiresAt!.getTime() - requestedAt).toBe(
      15 * 60_000,
    );
    expect(sent[0].to).toBe(user.email);
  });

  it('đặt lại: đổi mật khẩu, thu hồi mọi phiên, token chỉ dùng một lần', async () => {
    const user = addUser();
    const first = await login(user.email, OLD).expect(200);
    const second = await login(user.email, OLD).expect(200);
    const token = await issueToken(user.email);
    // Chỉ lấy phần "tên=giá trị" như trình duyệt gửi lại
    const refreshCookie = String(first.headers['set-cookie']).split(';')[0];
    expect(refreshCookie).toMatch(/^refresh_token=.+/);

    await reset(token).expect(200);

    for (const res of [first, second]) {
      await request(app.getHttpServer())
        .get('/auth/me')
        .set('Authorization', `Bearer ${res.body.data.accessToken}`)
        .expect(401);
    }
    await post('/auth/refresh', {}).set('Cookie', refreshCookie).expect(401);
    await login(user.email, OLD).expect(401);
    await login(user.email, NEW).expect(200);

    const again = await reset(token, 'mat-khau-khac').expect(400);
    expect(again.body.code).toBe('RESET_TOKEN_INVALID');
    expect(user.passwordResetTokenHash).toBeNull();
  });

  it('token hết hạn hoặc bịa ra: 400, mật khẩu giữ nguyên', async () => {
    const user = addUser();
    const token = await issueToken(user.email);
    user.passwordResetExpiresAt = new Date(Date.now() - 1000);

    for (const value of [token, 'token-bia-ra']) {
      const res = await reset(value).expect(400);
      expect(res.body.code).toBe('RESET_TOKEN_INVALID');
    }
    expect(user.password).toBe(oldHash);
  });

  it('link mới làm link cũ mất hiệu lực', async () => {
    const user = addUser();
    const oldToken = await issueToken(user.email);
    await runWorker(jobData()); // lần thử lại của cùng job sinh token mới
    await reset(oldToken).expect(400);
  });

  it('tài khoản bị khóa SAU khi xin link: 403, mật khẩu giữ nguyên', async () => {
    const user = addUser();
    const token = await issueToken(user.email);
    user.isActive = false;

    await reset(token).expect(403);
    expect(user.password).toBe(oldHash);
  });

  it('tài khoản bị khóa giữa lúc kiểm và lúc ghi: không đổi mật khẩu', async () => {
    const user = addUser();
    const token = await issueToken(user.email);
    const original = prisma.$transaction;
    prisma.$transaction = (fn) => {
      user.isActive = false;
      return original(fn);
    };

    await reset(token).expect(400);
    prisma.$transaction = original;
    expect(user.password).toBe(oldHash);
  });

  it('worker bỏ qua job quá hạn hoặc tài khoản vừa bị khóa', async () => {
    const user = addUser();
    const old = new Date(Date.now() - 16 * 60_000).toISOString();
    await expect(
      runWorker({ userId: user.id, requestedAt: old }),
    ).resolves.toEqual({ skipped: 'EXPIRED' });
    user.isActive = false;
    await expect(
      runWorker({ userId: user.id, requestedAt: new Date().toISOString() }),
    ).resolves.toEqual({ skipped: 'USER_GONE' });
    expect(sent).toHaveLength(0);
  });

  it('đặt lại xong thì gỡ khóa đăng nhập do nhập sai của IP đó', async () => {
    const user = addUser();
    const ip = nextIp();
    for (let i = 0; i < 5; i++) await login(user.email, 'sai-roi', ip);
    await login(user.email, OLD, ip).expect(429);

    await reset(await issueToken(user.email), NEW, ip).expect(200);
    await login(user.email, NEW, ip).expect(200);
  });

  it('giới hạn theo email: lần 2 trong một phút vẫn 200 nhưng không gửi (kể cả đổi IP)', async () => {
    const user = addUser();
    const first = await forgot(user.email).expect(200);
    const second = await forgot(user.email.toUpperCase()).expect(200);

    expect(second.body).toEqual(first.body);
    expect(queue.jobs).toHaveLength(1);
  });

  it('giới hạn theo IP: xin link lần 6 trong một giờ → 429', async () => {
    const ip = nextIp();
    for (let i = 0; i < 5; i++) {
      await forgot(`a${i}@example.com`, ip).expect(200);
    }
    const res = await forgot('a6@example.com', ip).expect(429);
    expect(res.body.code).toBe('RATE_LIMITED');
  });

  it('giới hạn theo IP: đặt lại lần 11 trong một phút → 429', async () => {
    const ip = nextIp();
    for (let i = 0; i < 10; i++) await reset('sai', NEW, ip).expect(400);
    await reset('sai', NEW, ip).expect(429);
  });

  it('validate: email sai, mật khẩu ngắn, thiếu token → 400', async () => {
    await forgot('khong-phai-email').expect(400);
    await reset('abc', '123').expect(400);
    await reset('').expect(400);
  });
});
