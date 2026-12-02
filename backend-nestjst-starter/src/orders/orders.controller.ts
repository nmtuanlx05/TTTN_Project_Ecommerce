import {
  Body,
  Controller,
  Get,
  Headers,
  Param,
  Post,
  Query,
  UseGuards,
} from '@nestjs/common';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import { Roles, RolesMessage } from '../auth/decorators/roles.decorator';
import { RolesGuard } from '../auth/guards/roles.guard';
import type { AuthUser } from '../auth/auth.types';
import { CancelOrderDto } from './dto/cancel-order.dto';
import { CreateOrderDto } from './dto/create-order.dto';
import { PreviewOrderDto } from './dto/preview-order.dto';
import { QueryMyOrdersDto } from './dto/query-orders.dto';
import { OrdersService } from './orders.service';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import {
  ApiErrors,
  ApiPaginatedEnvelope,
} from '../swagger/api-envelope.decorator';
import { ApiIdempotencyKey } from '../swagger/flows/idempotency-key.decorator';
import {
  CancelOrderDocs,
  CreateOrderDocs,
  PreviewOrderDocs,
} from '../swagger/flows/orders.docs';
import { OrderPaymentDocs } from '../swagger/flows/payments.docs';

// Đơn của khách: chỉ CUSTOMER, id luôn lấy từ token. Route cố định (preview) đặt trước route có :code.
@ApiTags('Orders')
@ApiBearerAuth()
@Controller('orders')
@UseGuards(RolesGuard)
@Roles('CUSTOMER')
@RolesMessage('Tài khoản quản trị không dùng để mua hàng')
export class OrdersController {
  constructor(private readonly ordersService: OrdersService) {}

  @Post('preview')
  @PreviewOrderDocs()
  preview(@Body() dto: PreviewOrderDto, @CurrentUser() user: AuthUser) {
    return this.ordersService.preview(user.id, dto);
  }

  // Header Idempotency-Key tùy chọn: gửi lại cùng key trả đúng đơn đã tạo
  @Post()
  @CreateOrderDocs()
  @ApiIdempotencyKey()
  create(
    @Body() dto: CreateOrderDto,
    @CurrentUser() user: AuthUser,
    @Headers('idempotency-key') idempotencyKey?: string,
  ) {
    return this.ordersService.create(user, dto, idempotencyKey);
  }

  @Get()
  @ApiPaginatedEnvelope()
  findAll(@Query() query: QueryMyOrdersDto, @CurrentUser() user: AuthUser) {
    return this.ordersService.findMine(user.id, query);
  }

  // Đặt trước ':code' để 'summary' không bị hiểu là mã đơn
  @Get('summary')
  summary(@CurrentUser() user: AuthUser) {
    return this.ordersService.summaryMine(user.id);
  }

  @Get(':code')
  @ApiErrors(404)
  findOne(@Param('code') code: string, @CurrentUser() user: AuthUser) {
    return this.ordersService.findMineByCode(user.id, code);
  }

  // Thông tin chuyển khoản + chuỗi QR cho đơn online (state: AWAITING_PAYMENT | PAID | EXPIRED | CANCELLED)
  @Get(':code/payment')
  @OrderPaymentDocs()
  payment(@Param('code') code: string, @CurrentUser() user: AuthUser) {
    return this.ordersService.getPaymentInfo(user.id, code);
  }

  // Đưa các dòng của đơn vào giỏ (cùng quy tắc giỏ hàng); dòng không thêm được nằm trong `skipped`
  @Post(':code/reorder')
  @ApiErrors(404, 409)
  reorder(@Param('code') code: string, @CurrentUser() user: AuthUser) {
    return this.ordersService.reorderMine(user.id, code);
  }

  @Post(':code/cancel')
  @CancelOrderDocs()
  cancel(
    @Param('code') code: string,
    @Body() dto: CancelOrderDto,
    @CurrentUser() user: AuthUser,
  ) {
    return this.ordersService.cancelMine(user.id, code, dto);
  }
}
