import {
  Controller,
  Get,
  INestApplication,
  Logger,
  Post,
  Type,
  ValidationPipe,
} from '@nestjs/common';
import { ApiQuery } from '@nestjs/swagger';
import type { OpenAPIObject } from '@nestjs/swagger';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { App } from 'supertest/types';
import { configureApp } from '../src/app.setup';
import { LoginDto } from '../src/auth/dto/login.dto';
import { Public } from '../src/auth/decorators/public.decorator';
import { LocationsService } from '../src/locations/locations.service';
import { CancelOrderDto } from '../src/orders/dto/cancel-order.dto';
import { CreateOrderDto } from '../src/orders/dto/create-order.dto';
import { PreviewOrderDto } from '../src/orders/dto/preview-order.dto';
import { UpdateOrderStatusDto } from '../src/orders/dto/update-order-status.dto';
import { IDEMPOTENCY_KEY_REGEX } from '../src/orders/orders.constants';
import { calculatePricing } from '../src/orders/orders.pricing';
import { ConfirmPaymentDto } from '../src/payments/dto/confirm-payment.dto';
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
import { UPLOAD_FIELD } from '../src/uploads/upload.config';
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
  'POST /auth/forgot-password',
  'POST /auth/reset-password',
  'POST /auth/logout',
  'POST /auth/refresh',
  'POST /auth/register',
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

interface Schema {
  $ref?: string;
  type?: string;
  format?: string;
  pattern?: string;
  description?: string;
  required?: string[];
  properties?: Record<string, Schema>;
}

interface Content {
  schema?: Schema;
  examples?: Record<string, { value: unknown }>;
}

interface Operation {
  tags?: string[];
  summary?: string;
  description?: string;
  security?: Record<string, string[]>[];
  parameters?: {
    name: string;
    in?: string;
    required?: boolean;
    description?: string;
    schema?: Schema;
  }[];
  requestBody?: { content: Record<string, Content> };
  responses: Record<string, { content?: Record<string, Content> }>;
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

  // 4 trường hợp NODE_ENV x cờ. setupSwagger đọc process.env.NODE_ENV (tham số mặc định) nên test đổi biến thật và PHẢI trả lại.
  describe('theo NODE_ENV', () => {
    const SWAGGER_PATHS = ['/docs', '/docs-json', '/docs/swagger-ui-init.js'];
    // Giá trị NODE_ENV trước mọi test của nhóm này (describe chạy lúc nạp file)
    const initialNodeEnv = process.env.NODE_ENV;
    let originalNodeEnv: string | undefined;
    let warn: jest.SpyInstance;
    let app: INestApplication<App> | undefined;

    beforeEach(() => {
      originalNodeEnv = process.env.NODE_ENV;
      warn = jest.spyOn(Logger.prototype, 'warn').mockImplementation();
    });

    afterEach(async () => {
      // Gán undefined vào process.env sẽ thành chuỗi "undefined", nên phải xóa hẳn khi giá trị cũ là undefined
      if (originalNodeEnv === undefined) delete process.env.NODE_ENV;
      else process.env.NODE_ENV = originalNodeEnv;
      jest.restoreAllMocks();
      await app?.close();
      app = undefined;
    });

    // Chỉ lấy log của Swagger: app.init() còn kéo theo cảnh báo của module khác (Cloudinary tắt, VietQR tắt...)
    const warnings = () =>
      (warn.mock.calls as unknown[][])
        .map((call) => String(call[0]))
        .filter(
          (m) => m.includes('SWAGGER_ENABLED') || m.includes('Tài liệu API'),
        );

    async function run(nodeEnv: string, flag: string) {
      process.env.NODE_ENV = nodeEnv;
      app = await createApp();
      const result = setupSwagger(app, flag);
      await app.init();
      return result;
    }

    it('development + cờ true: bật, /docs-json trả 200', async () => {
      expect(await run('development', 'true')).toBe(true);
      await request(app!.getHttpServer()).get('/docs-json').expect(200);
      expect(warnings().some((m) => m.includes('đang BẬT'))).toBe(true);
    });

    it('development + cờ tắt: không có /docs, không log warn', async () => {
      expect(await run('development', 'false')).toBe(false);
      for (const path of SWAGGER_PATHS) {
        await request(app!.getHttpServer()).get(path).expect(404);
      }
      expect(warnings()).toEqual([]);
    });

    it('production + cờ true: KHÔNG bật, 404 ở mọi đường dẫn tài liệu, có log warn nêu lý do', async () => {
      expect(await run('production', 'true')).toBe(false);
      for (const path of SWAGGER_PATHS) {
        await request(app!.getHttpServer()).get(path).expect(404);
      }
      expect(warnings()).toHaveLength(1);
      expect(warnings()[0]).toContain('NODE_ENV=production');
      expect(warnings()[0]).toContain('KHÔNG được bật');
      expect(warnings().some((m) => m.includes('đang BẬT'))).toBe(false);
    });

    it('production + cờ tắt: 404 và không log warn', async () => {
      expect(await run('production', 'false')).toBe(false);
      for (const path of SWAGGER_PATHS) {
        await request(app!.getHttpServer()).get(path).expect(404);
      }
      expect(warnings()).toEqual([]);
    });

    it('sau mỗi test NODE_ENV được trả lại đúng giá trị cũ', () => {
      expect(process.env.NODE_ENV).toBe(initialNodeEnv);
    });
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

    it('ẩn webhook SePay và GET /, route vẫn còn trong app', async () => {
      expect(operations.has('GET /')).toBe(false);
      expect(operations.has('POST /payments/webhook/sepay')).toBe(false);
      expect(Object.keys(document.paths)).not.toContain('/');
      // Chỉ ẩn khỏi tài liệu: GET / vẫn đòi đăng nhập như trước
      await request(app.getHttpServer()).get('/').expect(401);
      expect(
        collectRouteAccess(app).has('SepayWebhookController_receive'),
      ).toBe(true);
    });

    it('đủ 14 tag đúng thứ tự; mỗi endpoint thuộc đúng một tag', () => {
      expect(document.tags?.map((tag) => tag.name)).toEqual(TAGS);
      const used = new Set<string>();
      for (const [key, operation] of operations) {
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
      expect(operations.size - withoutBearer.length).toBe(56);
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

    it('đăng nhập có body LoginDto; refresh dùng cookie và nói rõ', () => {
      const login = operations.get('POST /auth/login')!;
      expect(login.requestBody?.content['application/json'].schema?.$ref).toBe(
        '#/components/schemas/LoginDto',
      );
      const refresh = operations.get('POST /auth/refresh')!;
      expect(refresh.security).toEqual([{ 'refresh-cookie': [] }]);
      expect(refresh.description).toContain('refresh_token');
      expect(refresh.description).toContain('yêu cầu cookie');
      expect(refresh.description).not.toContain('không cần đăng nhập');
      expect(Object.keys(refresh.responses)).toContain('401');
      expect(operations.get('POST /auth/logout')!.description).toContain(
        'refresh_token',
      );
    });

    it.each([
      ['POST /uploads/products', '5 MB', ['403']],
      ['POST /uploads/avatars', '2 MB', []],
    ])('%s là multipart, một ô file, tối đa %s', (key, limit, extra) => {
      const operation = operations.get(key)!;
      expect(Object.keys(operation.requestBody!.content)).toEqual([
        'multipart/form-data',
      ]);
      const body =
        operation.requestBody!.content['multipart/form-data'].schema!;
      expect(body.required).toEqual([UPLOAD_FIELD]);
      expect(Object.keys(body.properties!)).toEqual([UPLOAD_FIELD]);
      expect(body.properties![UPLOAD_FIELD]).toMatchObject({
        type: 'string',
        format: 'binary',
      });
      expect(body.properties![UPLOAD_FIELD].description).toContain(limit);
      expect(
        Object.keys(operation.responses)
          .filter((status) => !status.startsWith('2'))
          .sort(),
      ).toEqual(['400', '401', ...extra, '413', '415', '429', '502', '503']);
    });

    it('idempotency-key là header tùy chọn duy nhất của POST /orders', () => {
      const headers = operations
        .get('POST /orders')!
        .parameters!.filter((p) => p.in === 'header');
      expect(headers).toHaveLength(1);
      expect(headers[0]).toMatchObject({
        name: 'idempotency-key',
        required: false,
        schema: { pattern: IDEMPOTENCY_KEY_REGEX.source },
      });
      expect(headers[0].description).toContain('không tạo đơn mới');
    });

    describe('7 luồng chính', () => {
      const FLOWS: [string, string, Type | null][] = [
        ['POST /auth/login', '200', LoginDto],
        ['POST /orders/preview', '201', PreviewOrderDto],
        ['POST /orders', '201', CreateOrderDto],
        ['GET /orders/{code}/payment', '200', null],
        ['POST /orders/{code}/cancel', '201', CancelOrderDto],
        ['POST /admin/orders/{id}/confirm-payment', '200', ConfirmPaymentDto],
        ['PATCH /admin/orders/{id}/status', '200', UpdateOrderStatusDto],
      ];
      const examplesOf = (content?: Content) =>
        Object.values(content?.examples ?? {}).map((e) => e.value);

      it.each(FLOWS)(
        '%s có mô tả, ví dụ thành công và ví dụ lỗi',
        (key, status) => {
          const operation = operations.get(key)!;
          expect(operation.summary).toBeTruthy();
          for (const heading of ['Ai gọi', 'Điều kiện', 'Tác dụng phụ']) {
            expect(operation.description).toContain(heading);
          }
          expect(
            Object.keys(operation.responses).filter((s) => s.startsWith('2')),
          ).toEqual([status]);
          const success = examplesOf(
            operation.responses[status].content?.['application/json'],
          );
          expect(success.length).toBeGreaterThan(0);
          for (const value of success) {
            expect(value).toMatchObject({ success: true });
          }
          const errors = Object.entries(operation.responses).flatMap(
            ([code, response]) =>
              examplesOf(response.content?.['application/json']).map(
                (value) => [code, value] as const,
              ),
          );
          const failures = errors.filter(([code]) => !code.startsWith('2'));
          expect(failures.length).toBeGreaterThan(0);
          for (const [code, value] of failures) {
            expect(value).toMatchObject({
              success: false,
              statusCode: Number(code),
            });
          }
        },
      );

      it.each(FLOWS.filter(([, , dto]) => dto !== null))(
        '%s: ví dụ request qua được ValidationPipe thật',
        async (key, _, dto) => {
          const examples = examplesOf(
            operations.get(key)!.requestBody?.content['application/json'],
          );
          expect(examples.length).toBeGreaterThan(0);
          const pipe = new ValidationPipe({
            whitelist: true,
            forbidNonWhitelisted: true,
            transform: true,
          });
          for (const example of examples) {
            await expect(
              pipe.transform(structuredClone(example), {
                type: 'body',
                metatype: dto!,
              }),
            ).resolves.toBeDefined();
          }
        },
      );

      interface OrderExample {
        subtotal: number;
        discountAmount: number;
        shippingFee: number;
        totalAmount: number;
        items: { quantity: number; lineTotal: number }[];
      }

      it('tiền trong ví dụ khớp cách tính thật; địa chỉ ví dụ hợp lệ', () => {
        for (const [key, status] of [
          ['POST /orders/preview', '201'],
          ['POST /orders', '201'],
        ]) {
          const content =
            operations.get(key)!.responses[status].content?.[
              'application/json'
            ];
          expect(examplesOf(content).length).toBeGreaterThan(0);
          for (const value of examplesOf(content)) {
            const data = (value as { data: OrderExample }).data;
            const subtotal = data.items.reduce(
              (sum, i) => sum + i.lineTotal,
              0,
            );
            expect(data.subtotal).toBe(subtotal);
            const rule = data.discountAmount
              ? {
                  discountType: 'PERCENT' as const,
                  discountValue: 10,
                  maxDiscount: 50_000,
                }
              : null;
            expect(calculatePricing(subtotal, rule)).toEqual({
              subtotal: data.subtotal,
              discountAmount: data.discountAmount,
              shippingFee: data.shippingFee,
              totalAmount: data.totalAmount,
            });
          }
        }
        for (const body of examplesOf(
          operations.get('POST /orders')!.requestBody!.content[
            'application/json'
          ],
        )) {
          const dto = body as CreateOrderDto;
          expect(() =>
            new LocationsService().resolveAddress(
              dto.provinceCode,
              dto.districtCode,
              dto.wardCode,
            ),
          ).not.toThrow();
        }
      });
    });

    // Chốt chặn phụ thuộc nội bộ: Nest đổi cấu trúc container thì phải báo lỗi, không lặng lẽ sinh tài liệu thiếu
    it('đọc được đủ route từ container nội bộ của Nest', () => {
      expect(collectRouteAccess(app).size).toBe(72);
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
