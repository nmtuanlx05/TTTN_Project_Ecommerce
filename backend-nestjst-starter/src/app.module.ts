import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { ScheduleModule } from '@nestjs/schedule';
import { AppController } from './app.controller';
import { AppService } from './app.service';
import { PrismaModule } from './prisma/prisma.module';
import { QueueModule } from './queue/queue.module';
import { QueueWorkerModule } from './queue/queue-worker.module';
import { parseWorkerEnabled } from './queue/queue.config';
import { UsersModule } from './users/users.module';
import { AuthModule } from './auth/auth.module';
import { SessionsSchedulerModule } from './auth/sessions-scheduler.module';
import { CategoriesModule } from './categories/categories.module';
import { ProductsModule } from './products/products.module';
import { InventoryModule } from './inventory/inventory.module';
import { CartModule } from './cart/cart.module';
import { LocationsModule } from './locations/locations.module';
import { OrdersModule } from './orders/orders.module';
import { VouchersModule } from './vouchers/vouchers.module';
import { UploadModule } from './uploads/upload.module';
import { DashboardModule } from './dashboard/dashboard.module';
import { WishlistModule } from './wishlist/wishlist.module';
import { HealthModule } from './health/health.module';
import { PaymentsModule } from './payments/payments.module';
import { PaymentsSchedulerModule } from './payments/payments-scheduler.module';
import { MediaSchedulerModule } from './media/media-scheduler.module';
import { ENV_FILE } from './config/env-file';
import { validateEnv } from './config/env.validation';
import { JwtAuthGuard } from './auth/guards/jwt-auth.guard';
import { AppThrottlerGuard } from './rate-limit/app-throttler.guard';
import { RateLimitModule } from './rate-limit/rate-limit.module';

@Module({
  imports: [
    // Đọc .env.development hoặc .env.production theo NODE_ENV; biến đã có trong process.env được ưu tiên
    ConfigModule.forRoot({
      isGlobal: true,
      envFilePath: ENV_FILE,
      validate: validateEnv,
    }),
    // Một nơi duy nhất nạp bộ lập lịch cho mọi tác vụ định kỳ (thanh toán hết hạn, dọn ảnh)
    ScheduleModule.forRoot(),
    PrismaModule,
    // Rate limit theo IP + kết nối Redis cho khóa đăng nhập
    RateLimitModule,
    // Hàng đợi (Redis bắt buộc). Worker xử lý job chạy chung tiến trình, tắt bằng QUEUE_WORKER_ENABLED=false.
    QueueModule,
    UsersModule,
    AuthModule,
    CategoriesModule,
    ProductsModule,
    InventoryModule,
    CartModule,
    LocationsModule,
    OrdersModule,
    VouchersModule,
    UploadModule,
    DashboardModule,
    WishlistModule,
    PaymentsModule,
    PaymentsSchedulerModule,
    MediaSchedulerModule,
    SessionsSchedulerModule,
    HealthModule,
    // Phần tử mảng được tính theo thứ tự, nên dòng này chạy SAU ConfigModule.forRoot() ở đầu mảng
    // (forRoot đã nạp file .env vào process.env). Điều kiện là tĩnh: quyết định lúc nạp file, không đổi khi chạy.
    ...(parseWorkerEnabled(process.env.QUEUE_WORKER_ENABLED)
      ? [QueueWorkerModule]
      : []),
  ],
  controllers: [AppController],
  providers: [
    AppService,
    // Thứ tự quan trọng: chặn quá tải TRƯỚC khi xác thực token (guard toàn cục chạy theo thứ tự khai báo)
    {
      provide: 'APP_GUARD',
      useClass: AppThrottlerGuard,
    },
    {
      provide: 'APP_GUARD',
      useClass: JwtAuthGuard,
    },
  ],
})
export class AppModule {}
