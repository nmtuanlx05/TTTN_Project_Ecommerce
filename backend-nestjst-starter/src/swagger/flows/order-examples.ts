import type { AdminOrdersService } from '../../orders/admin-orders.service';
import type { OrdersService } from '../../orders/orders.service';
import type { Json } from './flow-docs';

// Dữ liệu ví dụ VIẾT TAY (không lấy từ database thật). Kiểu bám theo giá trị trả về của service.

export type CustomerOrder = Json<Awaited<ReturnType<OrdersService['create']>>>;
export type AdminOrder = Json<
  Awaited<ReturnType<AdminOrdersService['updateStatus']>>
>;

export const EXAMPLE_ORDER_CODE = 'MS-261202-K7QH';
const CREATED_AT = '2026-12-02T03:00:00.000Z';

const ITEM = {
  productName: 'Áo thun basic',
  sku: 'AT-BASIC-M-DEN',
  size: 'M',
  color: 'Đen',
  colorHex: '#000000',
  imageUrl: 'https://example.com/ao-thun.jpg',
  quantity: 2,
  price: 199_000,
  lineTotal: 398_000,
};

// 398.000 - 10% (39.800) + phí ship 30.000 (tạm tính dưới 500.000)
export const EXAMPLE_PRICING = {
  subtotal: 398_000,
  discountAmount: 39_800,
  shippingFee: 30_000,
  totalAmount: 388_200,
};

export const EXAMPLE_ADDRESS_INPUT = {
  receiverName: 'Nguyễn Văn A',
  phone: '0912345678',
  provinceCode: '01',
  districtCode: '001',
  wardCode: '00001',
  addressLine: 'Số 1 đường Ví Dụ',
};

const ORDER_BASE = {
  id: 101,
  code: EXAMPLE_ORDER_CODE,
  status: 'PENDING' as const,
  paymentMethod: 'COD' as const,
  paymentStatus: 'UNPAID' as const,
  paidAt: null,
  paymentExpiresAt: null,
  items: [ITEM],
  ...EXAMPLE_PRICING,
  voucherCode: 'MONO10',
  shippingAddress: {
    receiverName: EXAMPLE_ADDRESS_INPUT.receiverName,
    phone: EXAMPLE_ADDRESS_INPUT.phone,
    province: { code: '01', name: 'Thành phố Hà Nội' },
    district: { code: '001', name: 'Quận Ba Đình' },
    ward: { code: '00001', name: 'Phường Phúc Xá' },
    addressLine: EXAMPLE_ADDRESS_INPUT.addressLine,
    fullAddress:
      'Số 1 đường Ví Dụ, Phường Phúc Xá, Quận Ba Đình, Thành phố Hà Nội',
    note: null,
  },
  cancelReason: null,
  createdAt: CREATED_AT,
  updatedAt: CREATED_AT,
};

const CREATED_HISTORY = {
  fromStatus: null,
  toStatus: 'PENDING' as const,
  reason: null,
  createdAt: CREATED_AT,
};

export const COD_ORDER: CustomerOrder = {
  ...ORDER_BASE,
  history: [{ ...CREATED_HISTORY, byRole: 'CUSTOMER' }],
};

export const ONLINE_ORDER: CustomerOrder = {
  ...ORDER_BASE,
  status: 'PENDING_PAYMENT',
  paymentMethod: 'ONLINE',
  paymentExpiresAt: '2026-12-02T03:30:00.000Z',
  history: [
    { ...CREATED_HISTORY, toStatus: 'PENDING_PAYMENT', byRole: 'CUSTOMER' },
  ],
};

export const CANCELLED_ORDER: CustomerOrder = {
  ...ORDER_BASE,
  status: 'CANCELLED',
  cancelReason: 'Đặt nhầm size',
  updatedAt: '2026-12-02T03:10:00.000Z',
  history: [
    { ...CREATED_HISTORY, byRole: 'CUSTOMER' },
    {
      fromStatus: 'PENDING',
      toStatus: 'CANCELLED',
      reason: 'Đặt nhầm size',
      createdAt: '2026-12-02T03:10:00.000Z',
      byRole: 'CUSTOMER',
    },
  ],
};

const STAFF = { id: 2, name: 'Nhân viên ví dụ' };
const CUSTOMER = {
  id: 7,
  email: 'khach@example.com',
  name: 'Nguyễn Văn A',
};

export const CONFIRMED_ADMIN_ORDER: AdminOrder = {
  ...ORDER_BASE,
  status: 'CONFIRMED',
  updatedAt: '2026-12-02T04:00:00.000Z',
  customer: CUSTOMER,
  customerEmail: CUSTOMER.email,
  handledBy: STAFF,
  history: [
    {
      ...CREATED_HISTORY,
      actor: { id: CUSTOMER.id, name: CUSTOMER.name, role: 'CUSTOMER' },
    },
    {
      fromStatus: 'PENDING',
      toStatus: 'CONFIRMED',
      reason: null,
      createdAt: '2026-12-02T04:00:00.000Z',
      actor: { ...STAFF, role: 'STAFF' },
    },
  ],
};
