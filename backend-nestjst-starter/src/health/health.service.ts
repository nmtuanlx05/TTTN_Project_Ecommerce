import { Injectable, Logger } from '@nestjs/common';
import { serviceUnavailable } from '../common/errors/coded-errors';
import { PrismaService } from '../prisma/prisma.service';
import { safeErrorCode } from '../queue/safe-error-code';

// Thời gian tối đa chờ database trả lời câu SELECT 1
export const READY_TIMEOUT_MS = 3000;
// Mã ghi vào log khi quá hạn, để phân biệt với lỗi kết nối (vd ECONNREFUSED). KHÔNG trả cho client.
export const DB_TIMEOUT_CODE = 'DB_TIMEOUT';
export const NOT_READY_CODE = 'NOT_READY';
export const NOT_READY_MESSAGE = 'Dịch vụ chưa sẵn sàng';

@Injectable()
export class HealthService {
  private readonly logger = new Logger(HealthService.name);

  constructor(private readonly prisma: PrismaService) {}

  // Chạy SELECT 1 qua Prisma, chờ tối đa READY_TIMEOUT_MS. Lỗi hoặc quá hạn đều ném 503 với thông báo chung;
  // nguyên nhân thật chỉ ghi log dưới dạng mã an toàn (safeErrorCode), không ghi message thô vì có thể chứa địa chỉ/mật khẩu DB.
  async assertDatabaseReady(): Promise<void> {
    let timer: NodeJS.Timeout | undefined;
    const timeout = new Promise<never>((_, reject) => {
      timer = setTimeout(
        () =>
          reject(
            Object.assign(new Error('Database timeout'), {
              code: DB_TIMEOUT_CODE,
            }),
          ),
        READY_TIMEOUT_MS,
      );
    });
    try {
      // Promise.race gắn xử lý lỗi cho CẢ HAI bên: nếu truy vấn thua cuộc rồi báo lỗi muộn thì không thành unhandled rejection.
      // Truy vấn thua cuộc vẫn chạy nền tới khi driver trả lời hoặc bỏ cuộc (có thể giữ một kết nối của pool trong lúc đó).
      await Promise.race([this.prisma.$queryRaw`SELECT 1`, timeout]);
    } catch (error) {
      this.logger.warn(`Kiểm tra database thất bại: ${safeErrorCode(error)}`);
      throw serviceUnavailable(NOT_READY_CODE, NOT_READY_MESSAGE);
    } finally {
      // Luôn dọn timer, dù thành công hay lỗi, để không giữ tiến trình sống
      clearTimeout(timer);
    }
  }
}
