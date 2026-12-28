import { HttpStatus, INestApplication, RequestMethod } from '@nestjs/common';
import { HTTP_CODE_METADATA, METHOD_METADATA } from '@nestjs/common/constants';
import type { OpenAPIObject } from '@nestjs/swagger';
import type {
  OperationObject,
  ParameterObject,
  ResponseObject,
  SchemaObject,
} from '@nestjs/swagger/dist/interfaces/open-api-spec.interface';
import { REFRESH_COOKIE_NAME } from '../auth/auth.constants';
import { RATE_LIMIT_BUCKET } from '../rate-limit/rate-limit.decorator';
import { IS_PUBLIC_KEY } from '../auth/decorators/public.decorator';
import { ROLES_KEY } from '../auth/decorators/roles.decorator';
import { envelopeSchema, errorResponse, ErrorStatus } from './envelope';
import { REFRESH_COOKIE_SECURITY } from './swagger.config';

// Hậu xử lý tài liệu từ metadata THẬT của route, để không phải chép tay ở từng endpoint (và không lệch với code):
//  - ghi quyền truy cập vào mô tả;
//  - gắn 401 (cần đăng nhập), 403 (giới hạn role), 400 (có body hoặc tham số), 429 (đường dẫn giới hạn chặt);
//  - bọc { success, data } cho phản hồi 2xx chưa khai bằng ApiEnvelope/ApiPaginatedEnvelope;
//  - tham số query có giá trị mặc định thì không bắt buộc.

type Handler = (...args: unknown[]) => unknown;
type Controller = { name: string; prototype: object };

interface RouteAccess {
  isPublic: boolean;
  roles: string[];
  successStatus: number;
  // Có mức rate limit riêng, chặt hơn mức chung (@RateLimit)
  strictRateLimit: boolean;
}

// `container` là phần nội bộ của Nest (SwaggerScanner cũng đọc nó). Dùng thay app.get() vì app dựng ở chế độ
// preview (script xuất tài liệu) không cho gọi get/select.
interface InternalApp {
  container?: {
    getModules(): Map<
      string,
      { controllers: Map<unknown, { metatype?: Controller | null }> }
    >;
  };
}

function read<T>(
  key: string,
  handler: Handler,
  controller: Controller,
): T | undefined {
  return (Reflect.getMetadata(key, handler) ??
    Reflect.getMetadata(key, controller)) as T | undefined;
}

// operationId mặc định của Swagger: <TênController>_<tênHàm>
export function collectRouteAccess(
  app: INestApplication,
): Map<string, RouteAccess> {
  const modules = (app as unknown as InternalApp).container?.getModules();
  const routes = new Map<string, RouteAccess>();

  for (const module of modules?.values() ?? []) {
    for (const { metatype } of module.controllers.values()) {
      if (!metatype) continue;
      const prototype = metatype.prototype as Record<string, unknown>;
      for (const name of Object.getOwnPropertyNames(prototype)) {
        const handler = prototype[name];
        if (typeof handler !== 'function') continue;
        const method = Reflect.getMetadata(METHOD_METADATA, handler) as
          | RequestMethod
          | undefined;
        if (method === undefined) continue;
        const fn = handler as Handler;
        routes.set(`${metatype.name}_${name}`, {
          isPublic: read<boolean>(IS_PUBLIC_KEY, fn, metatype) === true,
          roles: read<string[]>(ROLES_KEY, fn, metatype) ?? [],
          strictRateLimit:
            read<string>(RATE_LIMIT_BUCKET, fn, metatype) !== undefined,
          successStatus:
            (Reflect.getMetadata(HTTP_CODE_METADATA, fn) as
              | number
              | undefined) ??
            (method === RequestMethod.POST
              ? HttpStatus.CREATED
              : HttpStatus.OK),
        });
      }
    }
  }

  if (routes.size === 0) {
    throw new Error(
      'Không đọc được route từ container nội bộ của Nest (phiên bản Nest đã đổi cấu trúc?)',
    );
  }
  return routes;
}

function describeAccess(
  { isPublic, roles }: RouteAccess,
  usesRefreshCookie: boolean,
): string {
  // @Public về mặt access token, nhưng guard riêng vẫn đòi cookie refresh
  if (usesRefreshCookie) {
    return `**Quyền:** không cần access token; yêu cầu cookie \`${REFRESH_COOKIE_NAME}\` còn hiệu lực.`;
  }
  if (isPublic) return '**Quyền:** công khai, không cần đăng nhập.';
  if (roles.length > 0) return `**Quyền:** ${roles.join(', ')}.`;
  return '**Quyền:** mọi tài khoản đã đăng nhập.';
}

export function errorStatuses(
  operation: OperationObject,
  { isPublic, roles, strictRateLimit }: RouteAccess,
): ErrorStatus[] {
  const statuses: ErrorStatus[] = [];
  if (operation.requestBody || operation.parameters?.length) statuses.push(400);
  if (!isPublic) statuses.push(401);
  if (!isPublic && roles.length > 0) statuses.push(403);
  if (strictRateLimit) statuses.push(429);
  return statuses;
}

function wrapSuccess(response: ResponseObject) {
  const schema = response.content?.['application/json']?.schema as
    | SchemaObject
    | undefined;
  if (schema?.properties?.success && schema.properties.data) return;
  response.content = {
    'application/json': {
      schema: envelopeSchema(schema ?? { type: 'object' }),
    },
  };
}

// Plugin coi thuộc tính DTO không có dấu `?` là bắt buộc, kể cả khi đã có mặc định (vd page = 1)
function relaxDefaultedQueries(operation: OperationObject) {
  for (const parameter of (operation.parameters ?? []) as ParameterObject[]) {
    const schema = parameter.schema as SchemaObject | undefined;
    if (parameter.in === 'query' && schema?.default !== undefined) {
      parameter.required = false;
    }
  }
}

function applyToOperation(operation: OperationObject, access: RouteAccess) {
  const usesRefreshCookie = Boolean(
    operation.security?.some((item) => REFRESH_COOKIE_SECURITY in item),
  );
  operation.description = [
    operation.description,
    describeAccess(access, usesRefreshCookie),
  ]
    .filter(Boolean)
    .join('\n\n');
  relaxDefaultedQueries(operation);

  const responses = operation.responses;
  // Chỉ khai lỗi (ApiErrors) thì Swagger không tự thêm phản hồi thành công
  if (!Object.keys(responses).some((status) => status.startsWith('2'))) {
    responses[String(access.successStatus)] = { description: '' };
  }
  for (const [status, response] of Object.entries(responses)) {
    if (!status.startsWith('2')) continue;
    const success = response as ResponseObject;
    success.description ||= 'Thành công';
    wrapSuccess(success);
  }

  for (const status of errorStatuses(operation, access)) {
    const { description, schema } = errorResponse(status);
    responses[String(status)] ??= {
      description,
      content: { 'application/json': { schema } },
    };
  }
}

export function applyAccessDocs(
  app: INestApplication,
  document: OpenAPIObject,
): OpenAPIObject {
  const routes = collectRouteAccess(app);
  for (const [path, item] of Object.entries(document.paths)) {
    for (const [method, value] of Object.entries(item)) {
      const operation = value as OperationObject;
      const access = routes.get(operation.operationId ?? '');
      if (!access) {
        throw new Error(
          `Không tìm thấy route cho ${method.toUpperCase()} ${path} (operationId đã đổi định dạng?)`,
        );
      }
      applyToOperation(operation, access);
    }
  }
  return document;
}
