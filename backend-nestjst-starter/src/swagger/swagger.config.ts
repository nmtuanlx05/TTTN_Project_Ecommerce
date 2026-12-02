// Cấu hình tài liệu API, thuần dữ liệu và hàm: không import @nestjs/swagger nên env.validation.ts dùng được.

export const SWAGGER_PATH = 'docs';
export const SWAGGER_JSON_PATH = 'docs-json';
export const API_TITLE = 'Mono Studio API';
export const API_VERSION = '1.0';
export const BEARER_SECURITY = 'bearer';
export const REFRESH_COOKIE_SECURITY = 'refresh-cookie';

export const API_DESCRIPTION = [
  'API của website bán hàng thời trang Mono Studio.',
  '',
  '- Phản hồi thành công được bọc `{ "success": true, "data": ... }`; danh sách phân trang có thêm `meta`.',
  '- Lỗi có dạng `{ "success": false, "statusCode", "message", "code"?, "errors"? }`.',
  '- Endpoint cần đăng nhập: lấy `accessToken` từ `POST /auth/login` rồi bấm **Authorize**.',
  '- **Cảnh báo:** "Try it out" thao tác trên dữ liệu thật của môi trường đang chạy.',
].join('\n');

// Thứ tự ở đây là thứ tự nhóm trên trang tài liệu
export const API_TAGS = {
  Auth: 'Đăng ký, đăng nhập, phiên làm việc',
  Users: 'Quản lý người dùng và ảnh đại diện',
  Categories: 'Danh mục sản phẩm (công khai và quản trị)',
  Products: 'Sản phẩm và biến thể (công khai và quản trị)',
  Inventory: 'Kho: tồn, nhập, xuất, điều chỉnh, lịch sử',
  Cart: 'Giỏ hàng của khách',
  Orders: 'Đơn hàng của khách',
  'Admin Orders': 'Xử lý đơn hàng (quản trị)',
  Payments: 'Thanh toán online và đối soát giao dịch',
  Vouchers: 'Mã giảm giá',
  Wishlist: 'Sản phẩm yêu thích',
  Locations: 'Tỉnh/thành, quận/huyện, phường/xã',
  Dashboard: 'Số liệu tổng quan',
  Uploads: 'Tải ảnh lên',
} as const;

export type ApiTag = keyof typeof API_TAGS;

// Mặc định TẮT; chỉ bật khi giá trị là "true" (không dựa vào NODE_ENV)
export function isSwaggerEnabled(raw: string | undefined): boolean {
  return raw?.trim() === 'true';
}

// Chỉ nhận trống/'true'/'false' để gõ nhầm (vd 'TRUE', '1') bị phát hiện ngay khi khởi động
export function assertSwaggerFlag(raw: string | undefined): void {
  const value = raw?.trim();
  if (value && value !== 'true' && value !== 'false') {
    throw new Error('SWAGGER_ENABLED chỉ nhận true hoặc false.');
  }
}
