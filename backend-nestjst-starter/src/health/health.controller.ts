import { Controller, Get } from '@nestjs/common';
import { ApiExcludeEndpoint } from '@nestjs/swagger';
import { SkipThrottle } from '@nestjs/throttler';
import { Public } from '../auth/decorators/public.decorator';
import { HealthService } from './health.service';

// Hai endpoint cho hệ thống triển khai (Docker, reverse proxy) hỏi trạng thái; không cần đăng nhập, ẩn khỏi Swagger.
// Lưu ý: Docker Compose chỉ ĐÁNH DẤU container healthy/unhealthy, không tự khởi động lại container unhealthy;
// việc khởi động lại do chính sách restart hoặc công cụ điều phối khác quyết định.
@Public()
@SkipThrottle() // Docker và script deploy hỏi liên tục
@Controller('health')
export class HealthController {
  constructor(private readonly health: HealthService) {}

  // "Còn sống": trả ngay, KHÔNG chạm DB hay Redis
  @Get()
  @ApiExcludeEndpoint()
  live() {
    return { status: 'ok' };
  }

  // "Sẵn sàng nhận request": cần DB trả lời SELECT 1 trong 3 giây, nếu không thì 503
  @Get('ready')
  @ApiExcludeEndpoint()
  async ready() {
    await this.health.assertDatabaseReady();
    return { status: 'ready' };
  }
}
