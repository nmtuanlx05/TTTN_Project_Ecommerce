// Mức giới hạn số request theo IP (thời gian tính bằng mili giây).
const MINUTE = 60_000;
const HOUR = 60 * MINUTE;

// Mức chung: MỘT bộ đếm cho mỗi IP, cộng dồn mọi đường dẫn không có mức riêng
export const DEFAULT_RATE_LIMIT = { limit: 300, ttl: MINUTE };
export const LOGIN_RATE_LIMIT = { limit: 10, ttl: MINUTE };
export const REGISTER_RATE_LIMIT = { limit: 10, ttl: HOUR };
export const REFRESH_RATE_LIMIT = { limit: 30, ttl: MINUTE };

export const FORGOT_PASSWORD_RATE_LIMIT = { limit: 5, ttl: HOUR };
export const RESET_PASSWORD_RATE_LIMIT = { limit: 10, ttl: MINUTE };
// Theo EMAIL (không theo IP): áp dụng cả cho email không tồn tại, vượt thì im lặng không gửi
export const FORGOT_PASSWORD_EMAIL_LIMITS = [
  { name: 'forgot-email-minute', limit: 1, ttl: MINUTE },
  { name: 'forgot-email-hour', limit: 5, ttl: HOUR },
];

export const MSG_RATE_LIMITED = 'Bạn thao tác quá nhanh, vui lòng thử lại sau';
