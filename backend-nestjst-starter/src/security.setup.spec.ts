import { Controller, Get, INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { App } from 'supertest/types';
import { applySecurity, getCorsOrigin } from './security.setup';

@Controller()
class PingController {
  @Get('ping')
  ping() {
    return 'ok';
  }
}

async function createApp(frontendUrl: string): Promise<INestApplication<App>> {
  const moduleRef = await Test.createTestingModule({
    controllers: [PingController],
  }).compile();
  const app = moduleRef.createNestApplication<INestApplication<App>>();
  applySecurity(app, frontendUrl);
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
