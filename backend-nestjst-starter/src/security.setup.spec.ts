import { Controller, Get, INestApplication, Req } from '@nestjs/common';
import type { Request } from 'express';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { App } from 'supertest/types';
import { applySecurity, getCorsOrigin } from './security.setup';
import { setupSwagger } from './swagger/setup-swagger';

@Controller()
class PingController {
  @Get('ping')
  ping() {
    return 'ok';
  }

  @Get('ip')
  ip(@Req() req: Request) {
    return req.ip;
  }
}

type Env = Record<string, string | undefined>;

async function createApp(
  frontendUrl: string,
  env: Env = {},
  withSwagger = false,
): Promise<INestApplication<App>> {
  const moduleRef = await Test.createTestingModule({
    controllers: [PingController],
  }).compile();
  const app = moduleRef.createNestApplication<INestApplication<App>>();
  applySecurity(app, frontendUrl, env);
  if (withSwagger) setupSwagger(app, env.SWAGGER_ENABLED, env.NODE_ENV);
  await app.init();
  return app;
}

describe('getCorsOrigin', () => {
  it('chỉ giữ giao thức, tên miền và cổng', () => {
    expect(getCorsOrigin('http://localhost:5173')).toBe(
      'http://localhost:5173',
    );
    expect(getCorsOrigin('https://shop.vn/app/')).toBe('https://shop.vn');
  });

  it('ném lỗi khi FRONTEND_URL sai', () => {
    expect(() => getCorsOrigin('không phải url')).toThrow();
  });
});

describe('applySecurity (CORS)', () => {
  let app: INestApplication<App> | undefined;

  afterEach(async () => {
    await app?.close();
    app = undefined;
  });

  it('trả origin đúng theo FRONTEND_URL kèm Allow-Credentials: true', async () => {
    app = await createApp('http://localhost:5173');
    const res = await request(app.getHttpServer())
      .get('/ping')
      .set('Origin', 'http://localhost:5173')
      .expect(200);
    expect(res.headers['access-control-allow-origin']).toBe(
      'http://localhost:5173',
    );
    expect(res.headers['access-control-allow-credentials']).toBe('true');
  });

  it('FRONTEND_URL có đường dẫn thì chỉ trả phần origin', async () => {
    app = await createApp('https://shop.vn/app/');
    const res = await request(app.getHttpServer())
      .get('/ping')
      .set('Origin', 'https://shop.vn');
    expect(res.headers['access-control-allow-origin']).toBe('https://shop.vn');
  });

  it('origin lạ không được phản chiếu và không bao giờ là *', async () => {
    app = await createApp('http://localhost:5173');
    const res = await request(app.getHttpServer())
      .get('/ping')
      .set('Origin', 'https://evil.example');
    const allowed = res.headers['access-control-allow-origin'];
    expect(allowed).not.toBe('*');
    expect(allowed).not.toBe('https://evil.example');
  });

  it('preflight OPTIONS trả đúng origin và Allow-Credentials', async () => {
    app = await createApp('http://localhost:5173');
    const res = await request(app.getHttpServer())
      .options('/ping')
      .set('Origin', 'http://localhost:5173')
      .set('Access-Control-Request-Method', 'GET');
    expect(res.headers['access-control-allow-origin']).toBe(
      'http://localhost:5173',
    );
    expect(res.headers['access-control-allow-credentials']).toBe('true');
  });
});

describe('applySecurity (helmet)', () => {
  let app: INestApplication<App> | undefined;

  afterEach(async () => {
    await app?.close();
    app = undefined;
  });

  it('có các header bảo mật của helmet và không lộ X-Powered-By', async () => {
    app = await createApp('http://localhost:5173');
    const res = await request(app.getHttpServer()).get('/ping').expect(200);
    expect(res.headers['x-content-type-options']).toBe('nosniff');
    expect(res.headers['x-frame-options']).toBeDefined();
    expect(res.headers['strict-transport-security']).toBeDefined();
    expect(res.headers['referrer-policy']).toBeDefined();
    expect(res.headers['x-powered-by']).toBeUndefined();
  });

  it('Swagger tắt: có Content-Security-Policy', async () => {
    app = await createApp('http://localhost:5173', {
      SWAGGER_ENABLED: 'false',
      NODE_ENV: 'development',
    });
    const res = await request(app.getHttpServer()).get('/ping');
    expect(res.headers['content-security-policy']).toBeDefined();
  });

  it('Swagger bật: không có CSP và /docs trả 200', async () => {
    app = await createApp(
      'http://localhost:5173',
      { SWAGGER_ENABLED: 'true', NODE_ENV: 'development' },
      true,
    );
    const ping = await request(app.getHttpServer()).get('/ping');
    expect(ping.headers['content-security-policy']).toBeUndefined();
    const docs = await request(app.getHttpServer()).get('/docs').expect(200);
    expect(docs.headers['content-security-policy']).toBeUndefined();
  });

  it('production có cờ true: Swagger không chạy nên CSP vẫn bật', async () => {
    app = await createApp(
      'http://localhost:5173',
      { SWAGGER_ENABLED: 'true', NODE_ENV: 'production' },
      true,
    );
    const ping = await request(app.getHttpServer()).get('/ping');
    expect(ping.headers['content-security-policy']).toBeDefined();
    await request(app.getHttpServer()).get('/docs').expect(404);
  });

  it('CORS vẫn đúng khi có helmet (kể cả khi Swagger bật)', async () => {
    app = await createApp('http://localhost:5173', {
      SWAGGER_ENABLED: 'true',
      NODE_ENV: 'development',
    });
    const res = await request(app.getHttpServer())
      .get('/ping')
      .set('Origin', 'http://localhost:5173');
    expect(res.headers['access-control-allow-origin']).toBe(
      'http://localhost:5173',
    );
    expect(res.headers['access-control-allow-credentials']).toBe('true');
  });
});

describe('applySecurity (trust proxy = 1)', () => {
  let app: INestApplication<App> | undefined;

  afterEach(async () => {
    await app?.close();
    app = undefined;
  });

  it('X-Forwarded-For "1.1.1.1, 2.2.2.2" thì req.ip là 2.2.2.2', async () => {
    app = await createApp('http://localhost:5173');
    const res = await request(app.getHttpServer())
      .get('/ip')
      .set('X-Forwarded-For', '1.1.1.1, 2.2.2.2')
      .expect(200);
    expect(res.text).toBe('2.2.2.2');
  });

  it('không có X-Forwarded-For thì req.ip là địa chỉ kết nối, không phải giá trị tự khai', async () => {
    app = await createApp('http://localhost:5173');
    const res = await request(app.getHttpServer()).get('/ip').expect(200);
    expect(res.text).toMatch(/(127\.0\.0\.1|::1)$/);
  });
});
