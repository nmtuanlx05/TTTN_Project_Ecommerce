import { Test } from '@nestjs/testing';
import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { App } from 'supertest/types';
import { configureApp } from '../src/app.setup';
import { PrismaService } from '../src/prisma/prisma.service';
import { PaymentExpiryCron } from '../src/payments/payment-expiry.cron';
import { MediaCleanupCron } from '../src/media/media-cleanup.cron';
import { QueueModule } from '../src/queue/queue.module';
import { QueueWorkerModule } from '../src/queue/queue-worker.module';
import {
  FakeQueueModule,
  NoopQueueWorkerModule,
} from './shims/fake-queue.module';

// Health check: nạp AppModule THẬT (kể cả JwtAuthGuard toàn cục) nhưng KHÔNG chạm database:
//  1) biến môi trường giả, đặt TRƯỚC khi nạp AppModule (ép ghi đè, không phụ thuộc shell/.env);
//  2) PrismaService thay bằng bản giả -> constructor thật không chạy, không $connect;
//  3) hai cron thay bằng {} -> không đăng ký tác vụ định kỳ;
//  4) test khẳng định PrismaService đang là bản giả.
const JWT_SECRET = 'test-access-secret';
Object.assign(process.env, {
  DATABASE_URL: 'mysql://test:test@127.0.0.1:1/unreachable',
  // REDIS_URL bắt buộc để qua validateEnv; cổng 1 không ai nghe (KHÔNG dùng 6379 để lỡ nối nhầm Redis thật)
  REDIS_URL: 'redis://127.0.0.1:1',
  // Không chạy worker hàng đợi trong test (ngoài ra QueueModule còn bị thay bằng bản giả ở dưới)
  QUEUE_WORKER_ENABLED: 'false',
  JWT_ACCESS_SECRET: JWT_SECRET,
  JWT_ACCESS_EXPIRES_IN: '15m',
  JWT_REFRESH_SECRET: 'test-refresh-secret',
  JWT_REFRESH_EXPIRES_IN: '7d',
  // Mail: giá trị giả, trỏ cổng 1 (không ai nghe) nên lỡ có gọi gửi cũng không ra ngoài được
  MAIL_HOST: '127.0.0.1',
  MAIL_PORT: '1',
  MAIL_FROM: 'no-reply@example.com',
  FRONTEND_URL: 'http://localhost:5173',
});

describe('Health check (e2e, Prisma giả)', () => {
  let app: INestApplication<App>;
  const fakePrisma = {
    __isFake: true,
    $queryRaw: jest.fn(),
  };

  beforeAll(async () => {
    const { AppModule } = await import('../src/app.module');
    const moduleFixture = await Test.createTestingModule({
      imports: [AppModule],
    })
      .overrideProvider(PrismaService)
      .useValue(fakePrisma)
      .overrideProvider(PaymentExpiryCron)
      .useValue({})
      .overrideProvider(MediaCleanupCron)
      .useValue({})
      .overrideModule(QueueModule)
      .useModule(FakeQueueModule)
      .overrideModule(QueueWorkerModule)
      .useModule(NoopQueueWorkerModule)
      .compile();

    app = moduleFixture.createNestApplication();
    configureApp(app);
    await app.init();
  });

  afterAll(async () => {
    await app.close();
  });

  beforeEach(() => {
    fakePrisma.$queryRaw.mockReset();
  });

  it('PrismaService là bản giả (không kết nối database)', () => {
    expect(app.get(PrismaService)).toBe(fakePrisma);
  });

  it('GET /health không cần token, trả 200 và KHÔNG gọi database', async () => {
    const res = await request(app.getHttpServer()).get('/health').expect(200);
    expect(res.body).toEqual({ success: true, data: { status: 'ok' } });
    expect(fakePrisma.$queryRaw).not.toHaveBeenCalled();
  });

  it('GET /health/ready: database tốt → 200', async () => {
    fakePrisma.$queryRaw.mockResolvedValue([{ 1: 1 }]);
    const res = await request(app.getHttpServer())
      .get('/health/ready')
      .expect(200);
    expect(res.body).toEqual({ success: true, data: { status: 'ready' } });
    expect(fakePrisma.$queryRaw).toHaveBeenCalledTimes(1);
  });

  it('GET /health/ready: database lỗi → 503 chung, không lộ lỗi gốc', async () => {
    fakePrisma.$queryRaw.mockRejectedValue(
      new Error('connect ECONNREFUSED mysql://user:SECRET@db-host:3306/shop'),
    );
    const res = await request(app.getHttpServer())
      .get('/health/ready')
      .expect(503);
    expect(res.body).toEqual({
      success: false,
      statusCode: 503,
      message: 'Dịch vụ chưa sẵn sàng',
      code: 'NOT_READY',
    });
    const text = JSON.stringify(res.body);
    expect(text).not.toContain('SECRET');
    expect(text).not.toContain('ECONNREFUSED');
    expect(text).not.toContain('db-host');
  });
});
