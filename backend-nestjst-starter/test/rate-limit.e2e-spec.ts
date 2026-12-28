// res.body của supertest có kiểu any; test chỉ đọc để so sánh nên tắt các rule unsafe-* cho file này.
/* eslint-disable @typescript-eslint/no-unsafe-member-access */
import { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import * as bcrypt from 'bcryptjs';
import request from 'supertest';
import { App } from 'supertest/types';
import { configureApp } from '../src/app.setup';
import { MediaCleanupCron } from '../src/media/media-cleanup.cron';
import { PaymentExpiryCron } from '../src/payments/payment-expiry.cron';
import { PrismaService } from '../src/prisma/prisma.service';
import { QueueModule } from '../src/queue/queue.module';
import { QueueWorkerModule } from '../src/queue/queue-worker.module';
import { SECURITY_REDIS } from '../src/rate-limit/security-redis';
import { applySecurity } from '../src/security.setup';
import {
  FakeQueueModule,
  NoopQueueWorkerModule,
} from './shims/fake-queue.module';

// Rate limit và khóa đăng nhập trên AppModule THẬT, không DB, không Redis (đếm trong bộ nhớ).
// Mỗi test dùng một IP riêng qua X-Forwarded-For (app đặt trust proxy = 1 như production) nên bộ đếm không lẫn nhau.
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

const PASSWORD = 'secret123';

describe('Rate limit và khóa đăng nhập (e2e)', () => {
  let app: INestApplication<App>;
  let ipCounter = 0;
  const nextIp = () => `198.51.100.${++ipCounter}`;

  const users = new Map<string, { isActive: boolean; password: string }>();
  const fakePrisma = {
    user: {
      findUnique: ({ where }: { where: { email?: string } }) => {
        const user = users.get(where.email ?? '');
        return Promise.resolve(
          user
            ? { id: 1, email: where.email, role: 'CUSTOMER', ...user }
            : null,
        );
      },
    },
  };

  const post = (path: string, ip: string, body: object = {}) =>
    request(app.getHttpServer())
      .post(path)
      .set('X-Forwarded-For', ip)
      .send(body);
  const login = (ip: string, email: string, password = 'wrong-password') =>
    post('/auth/login', ip, { email, password });

  const repeat = async (times: number, send: () => request.Test) => {
    const result: number[] = [];
    for (let i = 0; i < times; i++) result.push((await send()).status);
    return result;
  };

  beforeAll(async () => {
    const password = await bcrypt.hash(PASSWORD, 4);
    users.set('ok@example.com', { isActive: true, password });
    users.set('locked@example.com', { isActive: false, password });

    const { AppModule } = await import('../src/app.module');
    const moduleRef = await Test.createTestingModule({ imports: [AppModule] })
      .overrideProvider(PrismaService)
      .useValue(fakePrisma)
      .overrideProvider(PaymentExpiryCron)
      .useValue({})
      .overrideProvider(MediaCleanupCron)
      .useValue({})
      .overrideProvider(SECURITY_REDIS)
      .useValue(null)
      .overrideModule(QueueModule)
      .useModule(FakeQueueModule)
      .overrideModule(QueueWorkerModule)
      .useModule(NoopQueueWorkerModule)
      .compile();

    app = moduleRef.createNestApplication();
    configureApp(app);
    applySecurity(app, 'http://localhost:5173', {});
    await app.init();
  });

  afterAll(async () => {
    await app.close();
  });

  it('login: lần thứ 11 trong một phút từ cùng IP → 429 RATE_LIMITED', async () => {
    const ip = nextIp();
    let n = 0;
    const first = await repeat(10, () => login(ip, `u${n++}@example.com`));
    expect(first).toEqual(Array(10).fill(401));

    const blocked = await login(ip, 'other@example.com').expect(429);
    expect(blocked.body).toMatchObject({
      success: false,
      statusCode: 429,
      code: 'RATE_LIMITED',
    });
    expect(blocked.body.retryAfterSeconds).toBeGreaterThan(0);
    // Có header CORS để trình duyệt đọc được lỗi
    expect(blocked.headers['access-control-allow-origin']).toBe(
      'http://localhost:5173',
    );
    // IP khác không bị ảnh hưởng
    await login(nextIp(), 'other@example.com').expect(401);
  });

  it('khách tự thêm X-Forwarded-For không đổi được IP bị đếm (chỉ lấy giá trị do proxy ghi ở cuối)', async () => {
    const ip = nextIp();
    let n = 0;
    await repeat(10, () =>
      login(`10.0.0.${n}, ${ip}`, `spoof${n++}@example.com`),
    );
    await login(`10.9.9.9, ${ip}`, 'spoof@example.com').expect(429);
  });

  it('sai 5 lần cùng email + IP → lần 6 bị khóa, kể cả khi nhập đúng; IP khác vẫn vào được', async () => {
    const ip = nextIp();
    const first = await repeat(5, () => login(ip, 'ok@example.com'));
    expect(first).toEqual(Array(5).fill(401));

    const locked = await login(ip, 'ok@example.com', PASSWORD).expect(429);
    expect(locked.body.code).toBe('LOGIN_LOCKED');
    expect(locked.body.retryAfterSeconds).toBeGreaterThan(800);

    await login(nextIp(), 'ok@example.com').expect(401);
  });

  it('email không tồn tại cũng bị khóa y hệt (không lộ email nào có thật)', async () => {
    const ip = nextIp();
    await repeat(5, () => login(ip, 'ghost@example.com'));
    const locked = await login(ip, 'ghost@example.com').expect(429);
    expect(locked.body.code).toBe('LOGIN_LOCKED');
  });

  it('tài khoản bị admin khóa mà đúng mật khẩu (403) không tính là nhập sai', async () => {
    const ip = nextIp();
    const result = await repeat(7, () =>
      login(ip, 'locked@example.com', PASSWORD),
    );
    expect(result).toEqual(Array(7).fill(403));
  });

  it('register: lần thứ 11 trong một giờ → 429', async () => {
    const ip = nextIp();
    const first = await repeat(10, () => post('/auth/register', ip));
    expect(first).toEqual(Array(10).fill(400));
    const blocked = await post('/auth/register', ip).expect(429);
    expect(blocked.body.retryAfterSeconds).toBeGreaterThan(3500);
  });

  it('refresh: lần thứ 31 trong một phút → 429', async () => {
    const ip = nextIp();
    const first = await repeat(30, () => post('/auth/refresh', ip));
    expect(first).toEqual(Array(30).fill(401));
    await post('/auth/refresh', ip).expect(429);
  });

  it('mức chung: 300 request/phút cộng dồn mọi đường dẫn, chặn TRƯỚC khi xác thực token', async () => {
    const ip = nextIp();
    const get = () =>
      request(app.getHttpServer()).get('/').set('X-Forwarded-For', ip);
    expect(await repeat(150, get)).toEqual(Array(150).fill(401));
    expect(await repeat(150, () => post('/auth/logout', ip))).toEqual(
      Array(150).fill(200),
    );
    await get().expect(429);
    await post('/auth/logout', ip).expect(429);
    // Đường dẫn có mức riêng đếm riêng
    await login(ip, 'separate@example.com').expect(401);
  });

  it.each(['/health', '/payments/webhook/sepay'])(
    '%s được miễn rate limit',
    async (path) => {
      const ip = nextIp();
      const send = () =>
        path === '/health'
          ? request(app.getHttpServer()).get(path).set('X-Forwarded-For', ip)
          : post(path, ip);
      expect(await repeat(310, send)).not.toContain(429);
    },
  );
});
