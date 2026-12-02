import { CancelOrderDto } from '../../orders/dto/cancel-order.dto';
import { CreateOrderDto } from '../../orders/dto/create-order.dto';
import { PreviewOrderDto } from '../../orders/dto/preview-order.dto';
import { UpdateOrderStatusDto } from '../../orders/dto/update-order-status.dto';
import {
  DEFAULT_CUSTOMER_CANCEL_REASON,
  FREE_SHIPPING_THRESHOLD,
  ORDER_ERROR,
  SHIPPING_FEE,
} from '../../orders/orders.constants';
import type { OrdersService } from '../../orders/orders.service';
import { formatVnd } from '../../orders/vouchers.rules';
import { PAYMENT_ERROR } from '../../payments/payments.constants';
import { ErrorExample, FlowDocs, Json } from './flow-docs';
import {
  AdminOrder,
  CANCELLED_ORDER,
  COD_ORDER,
  CONFIRMED_ADMIN_ORDER,
  CustomerOrder,
  EXAMPLE_ADDRESS_INPUT,
  EXAMPLE_PRICING,
  ONLINE_ORDER,
} from './order-examples';

type Preview = Json<Awaited<ReturnType<OrdersService['preview']>>>;

const CUSTOMER_ONLY = 'Chỉ CUSTOMER (ADMIN/STAFF nhận 403).';
const SHIPPING_RULE = `Phí ship: miễn phí khi tạm tính (trước giảm giá) từ ${formatVnd(FREE_SHIPPING_THRESHOLD)}, còn lại ${formatVnd(SHIPPING_FEE)}.`;

const CART_EMPTY: ErrorExample = {
  status: 409,
  code: ORDER_ERROR.CART_EMPTY,
  message: 'Giỏ hàng trống, hãy thêm sản phẩm trước khi đặt hàng',
};
const SYSTEM_BUSY: ErrorExample = {
  status: 409,
  code: ORDER_ERROR.SYSTEM_BUSY,
  message: 'Hệ thống đang bận, vui lòng thử lại sau ít phút',
};
const ORDER_NOT_FOUND: ErrorExample = {
  status: 404,
  code: ORDER_ERROR.ORDER_NOT_FOUND,
  message: 'Không tìm thấy đơn hàng',
};

const VOUCHER_ERRORS: ErrorExample[] = [
  {
    status: 400,
    code: ORDER_ERROR.VOUCHER_NOT_FOUND,
    message: 'Mã giảm giá không tồn tại',
  },
  {
    status: 400,
    code: ORDER_ERROR.VOUCHER_INACTIVE,
    message: 'Mã giảm giá đã bị tắt',
  },
  {
    status: 400,
    code: ORDER_ERROR.VOUCHER_NOT_STARTED,
    message: 'Mã giảm giá chưa đến thời gian áp dụng',
  },
  {
    status: 400,
    code: ORDER_ERROR.VOUCHER_EXPIRED,
    message: 'Mã giảm giá đã hết hạn',
  },
  {
    status: 400,
    code: ORDER_ERROR.VOUCHER_MIN_ORDER,
    message: 'Đơn hàng cần tối thiểu 500.000đ để dùng mã này',
    summary: 'Tạm tính chưa đạt đơn tối thiểu của mã',
  },
  {
    status: 400,
    code: ORDER_ERROR.VOUCHER_USAGE_LIMIT,
    message: 'Mã giảm giá đã hết lượt sử dụng',
  },
];

const PREVIEW: Preview = {
  items: [
    {
      id: 11,
      variantId: 31,
      quantity: 2,
      productId: 5,
      name: 'Áo thun basic',
      slug: 'ao-thun-basic',
      imageUrl: 'https://example.com/ao-thun.jpg',
      size: 'M',
      color: 'Đen',
      colorHex: '#000000',
      unitPrice: 199_000,
      lineTotal: 398_000,
      purchasable: true,
      inStock: true,
      maxQuantity: 10,
    },
  ],
  warnings: [],
  canCheckout: true,
  ...EXAMPLE_PRICING,
  voucher: {
    code: 'MONO10',
    description: 'Giảm 10%, tối đa 50.000đ',
    discountType: 'PERCENT',
    discountValue: 10,
    maxDiscount: 50_000,
    minOrderValue: 0,
  },
  availablePaymentMethods: {
    cod: { enabled: true },
    online: { enabled: true },
  },
};

export const PreviewOrderDocs = () =>
  FlowDocs<Preview>({
    summary: 'Xem trước đơn hàng từ giỏ',
    who: CUSTOMER_ONLY,
    conditions: [
      'Giỏ có ít nhất một dòng.',
      'Dòng không mua được (ngừng bán, hết hàng, vượt tồn khả dụng) nằm trong `warnings`, `canCheckout = false` và không tính vào tạm tính.',
      'Mã giảm giá (nếu gửi) phải dùng được, nếu không thì trả lỗi 400 có `code`.',
      SHIPPING_RULE,
    ],
    effects: [
      'Chỉ đọc: không khóa, không ghi, không giữ hàng, không tăng lượt voucher.',
    ],
    request: {
      type: PreviewOrderDto,
      examples: {
        coMa: { summary: 'Có mã giảm giá', value: { voucherCode: 'MONO10' } },
        khongMa: { summary: 'Không dùng mã', value: {} },
      },
    },
    success: {
      status: 201,
      examples: { thanhCong: { summary: 'Giỏ đặt được', value: PREVIEW } },
    },
    errors: [CART_EMPTY, ...VOUCHER_ERRORS],
  });

const ADDRESS_ERRORS: ErrorExample[] = (
  [
    ['PROVINCE_NOT_FOUND', 'Tỉnh/thành phố không hợp lệ'],
    ['DISTRICT_NOT_FOUND', 'Quận/huyện không hợp lệ'],
    [
      'DISTRICT_NOT_IN_PROVINCE',
      'Quận/huyện không thuộc tỉnh/thành phố đã chọn',
    ],
    ['WARD_REQUIRED', 'Vui lòng chọn phường/xã'],
    [
      'WARD_NOT_ALLOWED',
      'Quận/huyện này không có phường/xã, vui lòng bỏ trống phường/xã',
    ],
    ['WARD_NOT_FOUND', 'Phường/xã không hợp lệ'],
    ['WARD_NOT_IN_DISTRICT', 'Phường/xã không thuộc quận/huyện đã chọn'],
  ] as const
).map(([code, message]) => ({ status: 400, code, message }));

export const CreateOrderDocs = () =>
  FlowDocs<CustomerOrder>({
    summary: 'Đặt đơn từ giỏ hàng',
    who: CUSTOMER_ONLY,
    conditions: [
      'Giỏ có hàng và mọi dòng đều mua được tại thời điểm đặt (kiểm lại tồn và giá trong transaction).',
      'Địa chỉ 3 cấp hợp lệ; quận/huyện có phường/xã thì bắt buộc `wardCode`.',
      '`ONLINE` chỉ dùng được khi đã cấu hình chuyển khoản và tổng đơn lớn hơn 0.',
      'Giá, giảm giá, phí ship do server tính; client không được gửi.',
      SHIPPING_RULE,
    ],
    effects: [
      'Trong một transaction: tạo đơn, dòng hàng (chụp tên, SKU, giá) và lịch sử; tăng `reserved` của từng biến thể (chưa trừ `stock`); tăng `usedCount` của voucher; xóa các dòng trong giỏ.',
      'COD: đơn ở `PENDING`. ONLINE: đơn ở `PENDING_PAYMENT`, có `paymentExpiresAt`, quá hạn thì tác vụ định kỳ hủy.',
      'Sau commit đặt job thư "Đã nhận đơn hàng" (lỗi hàng đợi không làm hỏng đặt đơn).',
      'Gửi lại cùng `idempotency-key` trả đúng đơn cũ: không tạo đơn mới, không giữ thêm hàng, không đặt thêm job.',
    ],
    request: {
      type: CreateOrderDto,
      examples: {
        cod: {
          summary: 'Thanh toán khi nhận hàng',
          value: {
            ...EXAMPLE_ADDRESS_INPUT,
            voucherCode: 'MONO10',
            paymentMethod: 'COD',
          },
        },
        online: {
          summary: 'Chuyển khoản VietQR',
          value: {
            ...EXAMPLE_ADDRESS_INPUT,
            voucherCode: 'MONO10',
            paymentMethod: 'ONLINE',
          },
        },
      },
    },
    success: {
      status: 201,
      examples: {
        cod: { summary: 'Đơn COD', value: COD_ORDER },
        online: { summary: 'Đơn chờ chuyển khoản', value: ONLINE_ORDER },
      },
    },
    errors: [
      {
        status: 400,
        code: ORDER_ERROR.IDEMPOTENCY_KEY_INVALID,
        message: 'Idempotency-Key phải gồm 8-64 ký tự chữ, số hoặc . _ : -',
      },
      {
        status: 400,
        code: ORDER_ERROR.PAYMENT_METHOD_NOT_SUPPORTED,
        message:
          'Thanh toán chuyển khoản hiện chưa khả dụng, vui lòng chọn thanh toán khi nhận hàng (COD)',
      },
      {
        status: 400,
        code: PAYMENT_ERROR.PAYMENT_NOT_REQUIRED,
        message:
          'Đơn hàng 0đ không cần thanh toán online, vui lòng chọn thanh toán khi nhận hàng (COD)',
      },
      ...ADDRESS_ERRORS,
      ...VOUCHER_ERRORS,
      CART_EMPTY,
      {
        status: 409,
        code: ORDER_ERROR.CART_ITEMS_UNAVAILABLE,
        message:
          'Giỏ hàng có 1 sản phẩm không thể đặt: Áo thun basic (M, Đen) chỉ còn 1 sản phẩm, vui lòng giảm số lượng trong giỏ hàng',
        errors: [
          {
            field: 'items.11',
            message:
              'Áo thun basic (M, Đen) chỉ còn 1 sản phẩm, vui lòng giảm số lượng trong giỏ hàng',
          },
        ],
        summary: 'Có dòng trong giỏ không đặt được',
      },
      SYSTEM_BUSY,
    ],
  });

export const CancelOrderDocs = () =>
  FlowDocs<CustomerOrder>({
    summary: 'Khách hủy đơn của mình',
    who: `${CUSTOMER_ONLY} Chỉ hủy được đơn của chính mình.`,
    conditions: [
      'Đơn đang `PENDING` hoặc `PENDING_PAYMENT` và chưa thanh toán.',
      `\`reason\` tùy chọn; bỏ trống thì ghi "${DEFAULT_CUSTOMER_CANCEL_REASON}".`,
    ],
    effects: [
      'Trong một transaction: đơn thành `CANCELLED`, nhả `reserved`, hoàn một lượt voucher (`usedCount - 1`), ghi lịch sử.',
      'Không gửi mail, không đặt job.',
    ],
    request: {
      type: CancelOrderDto,
      examples: {
        coLyDo: { summary: 'Có lý do', value: { reason: 'Đặt nhầm size' } },
        khongLyDo: { summary: 'Không nhập lý do', value: {} },
      },
    },
    success: {
      status: 201,
      examples: { thanhCong: { summary: 'Đã hủy', value: CANCELLED_ORDER } },
    },
    errors: [
      ORDER_NOT_FOUND,
      {
        status: 409,
        code: ORDER_ERROR.ORDER_INVALID_TRANSITION,
        message: 'Đơn hàng đã được hủy trước đó',
      },
      {
        status: 409,
        code: ORDER_ERROR.ORDER_NOT_CANCELLABLE_BY_CUSTOMER,
        message:
          'Đơn hàng đã được xác nhận hoặc đang xử lý, không thể tự hủy. Vui lòng liên hệ cửa hàng',
        summary: 'Đơn đã xác nhận trở đi, hoặc đã thanh toán',
      },
      {
        status: 409,
        message:
          'Dữ liệu tồn kho không nhất quán, không thể hủy đơn. Vui lòng liên hệ quản trị',
      },
      SYSTEM_BUSY,
    ],
  });

export const UpdateOrderStatusDocs = () =>
  FlowDocs<AdminOrder>({
    summary: 'Đổi trạng thái đơn (quản trị)',
    who: 'ADMIN hoặc STAFF.',
    conditions: [
      'Chỉ theo chiều `PENDING → CONFIRMED → SHIPPING → COMPLETED`; hủy được khi `PENDING_PAYMENT`, `PENDING` hoặc `CONFIRMED`.',
      '`PENDING_PAYMENT → PENDING` chỉ do hệ thống thực hiện khi nhận tiền. `RETURNED` chưa triển khai.',
      'Hủy bắt buộc có `reason`. Đơn đã thanh toán chỉ ADMIN được hủy (hoàn tiền xử lý ngoài hệ thống).',
    ],
    effects: [
      '`CONFIRMED`: gán người phụ trách (`handledBy`).',
      '`SHIPPING`: trừ kho thật (giảm `stock` và `reserved`), ghi `StockMovement` loại `SALE`.',
      '`COMPLETED`: đơn COD chưa trả được đánh dấu `PAID`.',
      '`CANCELLED`: nhả `reserved`, hoàn một lượt voucher.',
      'Mọi bước ghi lịch sử. Không gửi mail, không đặt job.',
    ],
    request: {
      type: UpdateOrderStatusDto,
      examples: {
        xacNhan: { summary: 'Xác nhận đơn', value: { status: 'CONFIRMED' } },
        huy: {
          summary: 'Hủy đơn (bắt buộc lý do)',
          value: {
            status: 'CANCELLED',
            reason: 'Khách yêu cầu hủy qua điện thoại',
          },
        },
      },
    },
    success: {
      status: 200,
      examples: {
        xacNhan: { summary: 'Đã xác nhận', value: CONFIRMED_ADMIN_ORDER },
      },
    },
    errors: [
      {
        status: 400,
        code: ORDER_ERROR.ORDER_CANCEL_REASON_REQUIRED,
        message: 'Vui lòng nhập lý do hủy đơn',
      },
      {
        status: 403,
        code: ORDER_ERROR.ORDER_PAID_ADMIN_ONLY,
        message:
          'Đơn hàng đã thanh toán, chỉ quản trị viên được hủy (cần hoàn tiền cho khách)',
      },
      ORDER_NOT_FOUND,
      {
        status: 404,
        message: 'Không tìm thấy biến thể với ID #31',
        summary: 'Khi giao hàng: biến thể của đơn không còn',
      },
      {
        status: 409,
        code: ORDER_ERROR.ORDER_INVALID_TRANSITION,
        message: 'Không thể chuyển đơn từ "Đang giao" sang "Đã hủy"',
        summary: 'Bước chuyển không hợp lệ',
      },
      {
        status: 409,
        message:
          'Không đủ tồn kho hoặc hàng giữ để xuất cho đơn MS-261202-K7QH (biến thể #31)',
        summary: 'Khi giao hàng: không đủ tồn hoặc hàng giữ',
      },
      {
        status: 409,
        message:
          'Dữ liệu tồn kho không nhất quán, không thể hủy đơn. Vui lòng liên hệ quản trị',
        summary: 'Khi hủy: hàng giữ không khớp',
      },
      SYSTEM_BUSY,
    ],
  });
