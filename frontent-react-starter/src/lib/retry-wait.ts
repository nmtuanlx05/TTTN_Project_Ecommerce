/**
 * Thời gian chờ sau lỗi 429 (backend trả `retryAfterSeconds`). Hàm thuần, không đọc đồng hồ.
 */
export interface Cooldown {
  /** Mốc (ms) được thử lại. */
  until: number
  /** `null`: chặn theo IP, áp cho mọi email. Có giá trị: khóa đăng nhập chỉ áp cho đúng email đó. */
  email: string | null
}

/** Số giây còn phải chờ cho `email` đang nhập; 0 là được gửi. */
export function secondsLeft(cooldown: Cooldown | null, now: number, email = ""): number {
  if (!cooldown) return 0
  if (cooldown.email !== null && cooldown.email !== email.trim().toLowerCase()) return 0
  return Math.max(0, Math.ceil((cooldown.until - now) / 1000))
}

/** 905 → "15:05". */
export function formatWait(seconds: number): string {
  const minutes = Math.floor(seconds / 60)
  return `${String(minutes).padStart(2, "0")}:${String(seconds % 60).padStart(2, "0")}`
}
