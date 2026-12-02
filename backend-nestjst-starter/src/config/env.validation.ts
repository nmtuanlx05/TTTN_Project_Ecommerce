import { parseFrontendUrl, readMailConfig } from '../mail/mail.config';
import { assertWorkerFlag, parseRedisUrl } from '../queue/queue.config';
import { assertSwaggerFlag } from '../swagger/swagger.config';
import { ENV_FILE } from './env-file';

const asString = (value: unknown) =>
  typeof value === 'string' ? value : undefined;

// Các biến bắt buộc cho Auth; thiếu biến nào thì app dừng ngay khi khởi động và nói rõ thiếu biến nào.
const REQUIRED_AUTH_ENV = [
  'JWT_ACCESS_SECRET',
  'JWT_ACCESS_EXPIRES_IN',
  'JWT_REFRESH_SECRET',
  'JWT_REFRESH_EXPIRES_IN',
] as const;

export function validateEnv(
  config: Record<string, unknown>,
): Record<string, unknown> {
  const missing = REQUIRED_AUTH_ENV.filter((key) => {
    const value = config[key];
    return typeof value !== 'string' || value.trim() === '';
  });

  if (missing.length > 0) {
    throw new Error(
      `Thiếu biến môi trường: ${missing.join(', ')}. Hãy khai báo trong file ${ENV_FILE} (xem .env.example).`,
    );
  }

  // Hai secret trùng nhau thì access token dùng được như refresh token, làm mất tác dụng tách secret.
  if (config.JWT_ACCESS_SECRET === config.JWT_REFRESH_SECRET) {
    throw new Error('JWT_ACCESS_SECRET và JWT_REFRESH_SECRET phải khác nhau.');
  }

  // Redis là bắt buộc (hàng đợi): thiếu hoặc sai REDIS_URL thì dừng ngay, thông báo nói rõ cách sửa.
  // Chỉ AppModule gọi hàm này; script không dùng Redis (MediaCliModule, seed...) không bị ép có REDIS_URL.
  parseRedisUrl(asString(config.REDIS_URL), asString(config.REDIS_PASSWORD));
  assertWorkerFlag(asString(config.QUEUE_WORKER_ENABLED));

  // Mail (SMTP) + địa chỉ trang web dùng làm link trong mail: bắt buộc, thiếu hoặc sai thì dừng ngay.
  // Thông báo lỗi chỉ nêu TÊN biến, không lộ MAIL_PASSWORD/MAIL_USER/MAIL_FROM.
  readMailConfig((key) => asString(config[key]));
  parseFrontendUrl(asString(config.FRONTEND_URL));

  // Tài liệu API (tùy chọn, mặc định tắt)
  assertSwaggerFlag(asString(config.SWAGGER_ENABLED));

  // Biến Cloudinary đều tùy chọn: thiếu khóa KHÔNG làm dừng app, chỉ tắt tải ảnh (503 STORAGE_NOT_CONFIGURED).

  return config;
}
