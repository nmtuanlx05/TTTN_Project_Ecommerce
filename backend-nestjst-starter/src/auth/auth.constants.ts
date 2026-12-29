// Tên và path của cookie refresh token. Path /auth: trình duyệt chỉ gửi cookie này tới các endpoint /auth/*.
export const REFRESH_COOKIE_NAME = 'refresh_token';
export const REFRESH_COOKIE_PATH = '/auth';

// Thông điệp 401/403 dùng chung
export const MSG_INVALID_CREDENTIALS = 'Email hoặc mật khẩu không đúng';
export const MSG_ACCOUNT_LOCKED = 'Tài khoản đã bị khóa';
export const MSG_UNAUTHORIZED =
  'Bạn chưa đăng nhập hoặc phiên đăng nhập không hợp lệ';
export const MSG_TOKEN_EXPIRED = 'Phiên đăng nhập đã hết hạn';

// Khóa tạm khi đăng nhập sai nhiều lần (theo email + IP)
export const LOGIN_MAX_FAILURES = 5;
export const LOGIN_WINDOW_MS = 15 * 60_000;
export const LOGIN_LOCK_MS = 15 * 60_000;
export const MSG_LOGIN_LOCKED =
  'Bạn đã nhập sai quá nhiều lần, vui lòng thử lại sau';

// Quên mật khẩu
export const PASSWORD_RESET_TTL_MINUTES = 15;
export const PASSWORD_RESET_TTL_MS = PASSWORD_RESET_TTL_MINUTES * 60_000;
export const PASSWORD_RESET_PATH = '/reset-password';
// Một câu duy nhất cho mọi trường hợp, để không lộ email nào có tài khoản
export const MSG_PASSWORD_RESET_REQUESTED =
  'Nếu email này có tài khoản, chúng tôi đã gửi liên kết đặt lại mật khẩu. Vui lòng kiểm tra hộp thư.';
export const MSG_PASSWORD_RESET_DONE =
  'Đặt lại mật khẩu thành công, vui lòng đăng nhập lại';
export const MSG_RESET_TOKEN_INVALID =
  'Liên kết đặt lại mật khẩu không hợp lệ hoặc đã hết hạn';

// Phiên đăng nhập sống tối đa 30 ngày kể từ lúc đăng nhập, dùng liên tục cũng không gia hạn thêm
export const SESSION_MAX_AGE_MS = 30 * 24 * 60 * 60_000;
// Refresh token vừa bị thay còn được cấp access token trong khoảng này (nhiều tab refresh cùng lúc)
export const REFRESH_REUSE_GRACE_MS = 10_000;
// Giữ phiên đã hủy thêm 7 ngày trước khi xóa hẳn
export const REVOKED_SESSION_KEEP_MS = 7 * 24 * 60 * 60_000;
