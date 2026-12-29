/** Đọc token từ phần `#token=...` của link trong thư đặt lại mật khẩu. Không có thì trả `null`. */
export function readResetToken(hash: string): string | null {
  const token = new URLSearchParams(hash.replace(/^#/, "")).get("token")
  return token && /^[A-Za-z0-9_-]{1,100}$/.test(token) ? token : null
}
