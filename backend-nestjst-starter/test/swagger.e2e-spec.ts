import { Controller, Get, INestApplication, Post } from '@nestjs/common';
import { ApiQuery } from '@nestjs/swagger';
import type { OpenAPIObject } from '@nestjs/swagger';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { App } from 'supertest/types';
import { configureApp } from '../src/app.setup';
import { Public } from '../src/auth/decorators/public.decorator';
import { MediaCleanupCron } from '../src/media/media-cleanup.cron';
import { PaymentExpiryCron } from '../src/payments/payment-expiry.cron';
import { PrismaService } from '../src/prisma/prisma.service';
import { EmailQueueService } from '../src/queue/email-queue.service';
import { QueueModule } from '../src/queue/queue.module';
import { QueueWorkerModule } from '../src/queue/queue-worker.module';
import { ApiEnvelope, ApiErrors } from '../src/swagger/api-envelope.decorator';
import { collectRouteAccess } from '../src/swagger/apply-access-docs';
import { buildOpenApiDocument } from '../src/swagger/build-document';
import { PaginationMeta } from '../src/swagger/schemas';
import { setupSwagger } from '../src/swagger/setup-swagger';
import {
  FakeEmailQueueService,
  FakeQueueModule,
  NoopQueueWorkerModule,
} from './shims/fake-queue.module';

// Tài liệu API trên AppModule THẬT, hạ tầng giả (như app.e2e-spec.ts).
// ts-jest KHÔNG chạy plugin @nestjs/swagger nên ở đây không kiểm thuộc tính DTO; phần đó kiểm trên bản build.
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
  // Đặt rỗng để file env của máy dev không bật Swagger trong test
  SWAGGER_ENABLED: '',
});

const TAGS = [
  'Auth',
  'Users',
  'Categories',
  'Products',
  'Inventory',
  'Cart',
  'Orders',
  'Admin Orders',
  'Payments',
  'Vouchers',
  'Wishlist',
  'Locations',
  'Dashboard',
  'Uploads',
];

const PUBLIC_OPERATIONS = [
  'GET /categories',
  'GET /locations/districts/{districtCode}/wards',
  'GET /locations/provinces',
  'GET /locations/provinces/{provinceCode}/districts',
  'GET /products',
  'GET /products/{slug}',
  'POST /auth/login',
  'POST /auth/logout',
  'POST /auth/refresh',
  'POST /auth/register',
  'POST /payments/webhook/sepay',
];

const PAGINATED_OPERATIONS = [
  'GET /admin/categories',
  'GET /admin/inventory',
  'GET /admin/inventory/{variantId}/movements',
  'GET /admin/orders',
  'GET /admin/payments/transactions',
  'GET /admin/products',
  'GET /admin/vouchers',
  'GET /orders',
  'GET /products',
  'GET /users',
  'GET /wishlist',
];

interface Operation {
  tags?: string[];
  description?: string;
  security?: Record<string, string[]>[];
  parameters?: { name: string; required?: boolean }[];
  responses: Record<
    string,
    {
      content?: Record<
        string,
        {
          schema?: {
            $ref?: string;
            properties?: Record<string, { $ref?: string; type?: string }>;
          };
        }
      >;
    }
  >;
}

const operationsOf = (document: OpenAPIObject) =>
  new Map(
    Object.entries(document.paths).flatMap(([path, item]) =>
      Object.entries(item as Record<string, Operation>).map(
        ([method, operation]) =>
          [`${method.toUpperCase()} ${path}`, operation] as const,
      ),
    ),
  );

const schemaOf = (operation: Operation, status: string) =>
  operation.responses[status]?.content?.['application/json']?.schema;

const successStatus = (operation: Operation) =>
  Object.keys(operation.responses).find((status) => status.startsWith('2'))!;

async function createApp() {
  // Nạp động để biến môi trường ở trên có hiệu lực trước khi ConfigModule.forRoot chạy
  const { AppModule } = await import('../src/app.module');
  const moduleRef = await Test.createTestingModule({ imports: [AppModule] })
    .overrideProvider(PrismaService)
    .useValue({})
    .overrideProvider(PaymentExpiryCron)
    .useValue({})
    .overrideProvider(MediaCleanupCron)
    .useValue({})
    .overrideModule(QueueModule)
    .useModule(FakeQueueModule)
    .overrideModule(QueueWorkerModule)
    .useModule(NoopQueueWorkerModule)
    .compile();
  const app = moduleRef.createNestApplication<INestApplication<App>>();
  // Chốt chặn: override hỏng thì dừng, không lặng lẽ nối Redis thật
  if (
    moduleRef.get<unknown>(EmailQueueService) !==
    moduleRef.get(FakeEmailQueueService)
  ) {
    throw new Error('EmailQueueService phải là bản giả');
  }
  configureApp(app);
  return app;
}

describe('Swagger (e2e, hạ tầng giả)', () => {
  describe('cờ tắt', () => {
    let app: INestApplication<App>;
    afterAll(async () => {
      await app.close();
    });

    beforeAll(async () => {
      app = await createApp();
      for (const flag of [undefined, '', 'false', 'TRUE', '1']) {
        expect(setupSwagger(app, flag)).toBe(false);
      }
      await app.init();
    });

    it.each(['/docs', '/docs-json', '/docs/swagger-ui-init.js'])(
      '%s trả 404',
      async (path) => {
        await request(app.getHttpServer()).get(path).expect(404);
      },
    );
  });

  describe('cờ bật', () => {
    let app: INestApplication<App>;
    let document: OpenAPIObject;
    let operations: Map<string, Operation>;

    beforeAll(async () => {
      app = await createApp();
      expect(setupSwagger(app, 'true')).toBe(true);
      await app.init();
      const response = await request(app.getHttpServer())
        .get('/docs-json')
        .expect(200);
      document = response.body as OpenAPIObject;
      operations = operationsOf(document);
    });

    afterAll(async () => {
      await app.close();
    });

    it('phục vụ giao diện ở /docs, không phục vụ YAML', async () => {
      const page = await request(app.getHttpServer()).get('/docs').expect(200);
      expect(page.text).toContain('Mono Studio API');
      await request(app.getHttpServer()).get('/docs-yaml').expect(404);
      const init = await request(app.getHttpServer())
        .get('/docs/swagger-ui-init.js')
        .expect(200);
      expect(init.text).toContain('"persistAuthorization": true');
    });

    it('có tiêu đề, phiên bản và đủ các đường dẫn chính', () => {
      expect(document.info).toMatchObject({
        title: 'Mono Studio API',
        version: '1.0',
      });
      expect(operations.size).toBe(68);
      for (const key of [
        'POST /auth/login',
        'GET /products',
        'POST /cart/items',
        'POST /orders/preview',
        'POST /orders',
        'GET /orders/{code}/payment',
        'POST /orders/{code}/cancel',
        'POST /admin/orders/{id}/confirm-payment',
        'PATCH /admin/orders/{id}/status',
        'POST /admin/inventory/{variantId}/import',
        'POST /uploads/products',
      ]) {
        expect(operations.has(key)).toBe(true);
      }
    });

    it('đủ 14 tag đúng thứ tự; mỗi endpoint (trừ GET /) thuộc đúng một tag', () => {
      expect(document.tags?.map((tag) => tag.name)).toEqual(TAGS);
      const used = new Set<string>();
      for (const [key, operation] of operations) {
        if (key === 'GET /') continue;
        expect([key, operation.tags?.length]).toEqual([key, 1]);
        used.add(operation.tags![0]);
      }
      expect([...used].sort()).toEqual([...TAGS].sort());
    });

    it('khai security scheme bearer và cookie refresh', () => {
      expect(document.components?.securitySchemes).toMatchObject({
        bearer: { type: 'http', scheme: 'bearer' },
        'refresh-cookie': {
          type: 'apiKey',
          in: 'cookie',
          name: 'refresh_token',
        },
      });
    });

    it('yêu cầu bearer khi và chỉ khi endpoint không công khai', () => {
      const withoutBearer = [...operations]
        .filter(([, op]) => !op.security?.some((item) => 'bearer' in item))
        .map(([key]) => key)
        .sort();
      expect(withoutBearer).toEqual([...PUBLIC_OPERATIONS].sort());
    });

    it('ghi quyền truy cập theo @Roles/@Public thật', () => {
      const text = (key: string) => operations.get(key)!.description;
      expect(text('GET /cart')).toContain('**Quyền:** CUSTOMER.');
      expect(text('POST /admin/categories')).toContain('**Quyền:** ADMIN.');
      expect(text('GET /admin/categories')).toContain(
        '**Quyền:** ADMIN, STAFF.',
      );
      expect(text('GET /auth/me')).toContain('mọi tài khoản đã đăng nhập');
      expect(text('GET /products')).toContain('công khai');
    });

    it('gắn mã lỗi theo route, trỏ về schema lỗi chung', () => {
      const errors = (key: string) =>
        Object.keys(operations.get(key)!.responses)
          .filter((status) => !status.startsWith('2'))
          .sort();
      expect(errors('POST /cart/items')).toEqual([
        '400',
        '401',
        '403',
        '404',
        '409',
      ]);
      expect(errors('GET /auth/me')).toEqual(['401']);
      expect(errors('GET /categories')).toEqual([]);
      expect(errors('GET /products/{slug}')).toEqual(['400', '404']);
      expect(schemaOf(operations.get('POST /cart/items')!, '409')?.$ref).toBe(
        '#/components/schemas/ErrorResponse',
      );
    });

    it('mọi phản hồi thành công đều có lớp bọc { success, data }', () => {
      for (const [key, operation] of operations) {
        const schema = schemaOf(operation, successStatus(operation));
        expect([key, Object.keys(schema?.properties ?? {})]).toEqual([
          key,
          expect.arrayContaining(['success', 'data']),
        ]);
      }
    });

    it('đúng 11 endpoint phân trang có meta', () => {
      const paginated = [...operations]
        .filter(
          ([, op]) => schemaOf(op, successStatus(op))?.properties?.meta?.$ref,
        )
        .map(([key]) => key)
        .sort();
      expect(paginated).toEqual([...PAGINATED_OPERATIONS].sort());
    });

    it('có schema chung cho phân trang và lỗi', () => {
      const schemas = document.components?.schemas as Record<
        string,
        { properties: Record<string, unknown> }
      >;
      expect(Object.keys(schemas.PaginationMeta.properties)).toEqual([
        'page',
        'limit',
        'total',
        'totalPages',
      ]);
      expect(Object.keys(schemas.ErrorResponse.properties)).toEqual([
        'success',
        'statusCode',
        'message',
        'code',
        'errors',
      ]);
      expect(schemas.FieldErrorItem).toBeDefined();
    });

    // Chốt chặn phụ thuộc nội bộ: Nest đổi cấu trúc container thì phải báo lỗi, không lặng lẽ sinh tài liệu thiếu
    it('đọc được đủ route từ container nội bộ của Nest', () => {
      expect(collectRouteAccess(app).size).toBe(68);
      expect(() => collectRouteAccess({} as INestApplication)).toThrow(
        /container nội bộ/,
      );
    });
  });

  describe('decorator dùng lại', () => {
    @Public()
    @Controller('probe')
    class ProbeController {
      @Get()
      @ApiQuery({
        name: 'page',
        required: true,
        schema: { type: 'integer', default: 1 },
      })
      @ApiQuery({ name: 'from', required: true, type: String })
      @ApiEnvelope({ model: PaginationMeta, isArray: true })
      list() {
        return [];
      }

      // Chỉ khai lỗi: phản hồi thành công vẫn phải có mặt
      @Post()
      @ApiErrors(409)
      create() {
        return {};
      }
    }

    let app: INestApplication;
    let operations: Map<string, Operation>;

    beforeAll(async () => {
      const moduleRef = await Test.createTestingModule({
        controllers: [ProbeController],
      }).compile();
      app = moduleRef.createNestApplication();
      operations = operationsOf(buildOpenApiDocument(app));
    });

    afterAll(async () => {
      await app.close();
    });

    it('ApiEnvelope mô tả data theo class, không bị bọc hai lần', () => {
      expect(
        schemaOf(operations.get('GET /probe')!, '200')?.properties?.data,
      ).toEqual({
        type: 'array',
        items: { $ref: '#/components/schemas/PaginationMeta' },
      });
    });

    // Plugin đánh dấu bắt buộc cho thuộc tính DTO có giá trị mặc định (vd page = 1)
    it('tham số query có giá trị mặc định là không bắt buộc', () => {
      const { parameters } = operations.get('GET /probe')!;
      expect(
        Object.fromEntries(parameters!.map((p) => [p.name, p.required])),
      ).toEqual({ page: false, from: true });
    });

    it('route chỉ có ApiErrors vẫn có phản hồi 201 được bọc', () => {
      const operation = operations.get('POST /probe')!;
      expect(Object.keys(operation.responses).sort()).toEqual(['201', '409']);
      expect(schemaOf(operation, '201')?.properties?.data).toEqual({
        type: 'object',
      });
    });
  });
});
