import { useEffect, useState } from "react"
import { useLocation, useNavigate } from "react-router-dom"
import { readResetToken } from "./reset-token"

/**
 * Lấy token từ link rồi XÓA khỏi thanh địa chỉ (thay mục lịch sử hiện tại). Token chỉ còn trong bộ nhớ,
 * nên tải lại trang thì phải mở lại link trong thư.
 */
function useResetToken(): string | null {
  const { pathname, search, hash } = useLocation()
  const navigate = useNavigate()
  const [token, setToken] = useState(() => readResetToken(hash))

  // Dán một link khác vào đúng tab này thì chỉ phần # đổi, trang không tải lại
  const fromHash = readResetToken(hash)
  if (fromHash && fromHash !== token) setToken(fromHash)

  useEffect(() => {
    if (hash) navigate({ pathname, search }, { replace: true })
  }, [hash, pathname, search, navigate])

  return token
}

export { useResetToken }
