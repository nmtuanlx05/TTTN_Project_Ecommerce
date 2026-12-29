import { useEffect, useState } from "react"
import type { ApiError } from "@/lib/api-error"
import { secondsLeft, type Cooldown } from "@/lib/retry-wait"

/**
 * Đếm ngược sau lỗi 429. Tính theo mốc giờ chứ không trừ dần, nên tab bị trình duyệt làm chậm vẫn đúng.
 * `start` trả `true` nếu lỗi này có thời gian chờ (đã bắt đầu đếm).
 */
function useRetryCooldown(currentEmail = "") {
  const [cooldown, setCooldown] = useState<Cooldown | null>(null)
  const [now, setNow] = useState(() => Date.now())

  useEffect(() => {
    if (!cooldown) return
    const timer = window.setInterval(() => {
      setNow(Date.now())
      if (Date.now() >= cooldown.until) setCooldown(null)
    }, 1000)
    return () => window.clearInterval(timer)
  }, [cooldown])

  const start = (error: ApiError, email: string): boolean => {
    if (error.statusCode !== 429 || !error.retryAfterSeconds) return false
    const startedAt = Date.now()
    setNow(startedAt)
    setCooldown({
      until: startedAt + error.retryAfterSeconds * 1000,
      email: error.code === "LOGIN_LOCKED" ? email.trim().toLowerCase() : null,
    })
    return true
  }

  /** Đếm ngược không do lỗi (vd. chờ trước khi gửi lại thư). */
  const startSeconds = (seconds: number, email: string) => {
    const startedAt = Date.now()
    setNow(startedAt)
    setCooldown({ until: startedAt + seconds * 1000, email: email.trim().toLowerCase() })
  }

  return { waitSeconds: secondsLeft(cooldown, now, currentEmail), start, startSeconds }
}

export { useRetryCooldown }
