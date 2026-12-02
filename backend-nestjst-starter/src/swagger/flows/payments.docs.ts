import { ORDER_ERROR } from '../../orders/orders.constants';
import { ConfirmPaymentDto } from '../../payments/dto/confirm-payment.dto';
import { PAYMENT_ERROR } from '../../payments/payments.constants';
import type {
  ConfirmResult,
  PaymentsService,
} from '../../payments/payments.service';
import {
  buildTransferContent,
  buildVietQrPayload,
} from '../../payments/vietqr';
import { FlowDocs, Json } from './flow-docs';
import { EXAMPLE_ORDER_CODE, EXAMPLE_PRICING } from './order-examples';

type PaymentInfo = Json<
  Awaited<ReturnType<PaymentsService['getOrderPayment']>>
>;

const ORDER_NOT_FOUND = {
  status: 404 as const,
  code: ORDER_ERROR.ORDER_NOT_FOUND,
  message: 'Không tìm thấy đơn hàng',
};

const BASE = {
  orderCode: EXAMPLE_ORDER_CODE,
  amount: EXAMPLE_PRICING.totalAmount,
  expiresAt: '2026-12-02T03:30:00.000Z',
  paidAt: null,
};

// Tài khoản GIẢ, chỉ để minh họa cấu trúc
const EXAMPLE_ACCOUNT = { bin: '970422', accountNo: '0000000000' };
const CONTENT = buildTransferContent(EXAMPLE_ORDER_CODE);

export const OrderPaymentDocs = () =>
  FlowDocs<PaymentInfo>({
    summary: 'Xem thông tin thanh toán của đơn online',
    who: 'CUSTOMER là chủ đơn (đơn của người khác trả 404).',
    conditions: [
      'Đơn có `paymentMethod = ONLINE`.',
      '`state`: `PAID` nếu đã trả; `CANCELLED` nếu đơn không còn chờ thanh toán; `EXPIRED` nếu quá hạn; còn lại `AWAITING_PAYMENT`.',
      'Thông tin tài khoản và chuỗi QR chỉ có ở `AWAITING_PAYMENT`.',
    ],
    effects: [
      'Chỉ đọc. Hết hạn chỉ được tính khi đọc; việc hủy đơn do tác vụ định kỳ.',
    ],
    success: {
      status: 200,
      examples: {
        choThanhToan: {
          summary: 'Đang chờ chuyển khoản',
          value: {
            state: 'AWAITING_PAYMENT',
            ...BASE,
            transfer: {
              content: CONTENT,
              bank: { bin: EXAMPLE_ACCOUNT.bin, code: 'MB', name: 'MB Bank' },
              accountNo: EXAMPLE_ACCOUNT.accountNo,
              accountName: 'TAI KHOAN VI DU',
              qrPayload: buildVietQrPayload({
                bankBin: EXAMPLE_ACCOUNT.bin,
                accountNo: EXAMPLE_ACCOUNT.accountNo,
                amount: BASE.amount,
                content: CONTENT,
              }),
            },
          },
        },
        daThanhToan: {
          summary: 'Đã thanh toán',
          value: {
            state: 'PAID',
            ...BASE,
            paidAt: '2026-12-02T03:05:00.000Z',
          },
        },
      },
    },
    errors: [
      ORDER_NOT_FOUND,
      {
        status: 409,
        code: PAYMENT_ERROR.ORDER_NOT_ONLINE,
        message: 'Đơn hàng này không thanh toán online',
      },
      {
        status: 409,
        code: ORDER_ERROR.PAYMENT_METHOD_NOT_SUPPORTED,
        message:
          'Thanh toán chuyển khoản tạm thời chưa khả dụng, vui lòng liên hệ cửa hàng',
        summary: 'Đơn đang chờ nhưng chuyển khoản bị tắt cấu hình',
      },
    ],
  });

export const ConfirmPaymentDocs = () =>
  FlowDocs<Json<ConfirmResult>>({
    summary: 'Xác nhận thủ công đã nhận chuyển khoản',
    who: 'Chỉ ADMIN.',
    conditions: [
      'Đơn online đang `PENDING_PAYMENT` và chưa thanh toán (đã quá hạn nhưng chưa bị hủy vẫn xác nhận được).',
      '`note` bắt buộc (bằng chứng đối soát).',
      '`transactionId` tùy chọn: giao dịch đang chờ xử lý được gắn vào đơn và đánh dấu đã xử lý.',
    ],
    effects: [
      '**Ghi nhận tiền thật:** tạo `PaymentTransaction` với số tiền bằng tổng đơn; đơn chuyển `PENDING_PAYMENT → PENDING`, `paymentStatus = PAID`; ghi lịch sử.',
      'Sau commit đặt job thư "Đã nhận thanh toán".',
      'Không đổi tồn kho (hàng đã được giữ lúc đặt đơn). Không có thao tác hoàn tác.',
    ],
    request: {
      type: ConfirmPaymentDto,
      examples: {
        thuCong: {
          summary: 'Xác nhận theo sao kê',
          value: { note: 'Đã đối chiếu sao kê, mã giao dịch FT-VI-DU' },
        },
        ganGiaoDich: {
          summary: 'Gắn giao dịch đang chờ xử lý',
          value: { note: 'Khách chuyển sai nội dung', transactionId: 12 },
        },
      },
    },
    success: {
      status: 200,
      examples: {
        thanhCong: {
          summary: 'Đã xác nhận',
          value: {
            result: 'CONFIRMED',
            transactionId: 13,
            orderCode: EXAMPLE_ORDER_CODE,
            overpaid: false,
          },
        },
      },
    },
    errors: [
      {
        status: 400,
        code: PAYMENT_ERROR.PAYMENT_TXN_ORDER_MISMATCH,
        message: 'Giao dịch đang gắn với một đơn khác',
      },
      ORDER_NOT_FOUND,
      {
        status: 404,
        code: PAYMENT_ERROR.PAYMENT_TXN_NOT_FOUND,
        message: 'Không tìm thấy giao dịch',
      },
      {
        status: 409,
        code: PAYMENT_ERROR.ORDER_NOT_AWAITING_PAYMENT,
        message: 'Đơn hàng đã được thanh toán trước đó',
        summary: 'Đã trả, đã hủy, hết hạn hoặc không phải đơn online',
      },
      {
        status: 409,
        code: PAYMENT_ERROR.PAYMENT_TXN_NOT_REVIEWABLE,
        message: 'Giao dịch này không nằm trong danh sách cần xử lý',
      },
      {
        status: 409,
        code: PAYMENT_ERROR.PAYMENT_TXN_ALREADY_RESOLVED,
        message: 'Giao dịch này đã được xử lý trước đó',
      },
      {
        status: 409,
        code: ORDER_ERROR.SYSTEM_BUSY,
        message: 'Hệ thống đang bận, vui lòng thử lại sau ít phút',
      },
    ],
  });
