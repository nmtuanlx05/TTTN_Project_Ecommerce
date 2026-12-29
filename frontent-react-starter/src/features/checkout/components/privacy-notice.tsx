import { Link } from "react-router-dom"
import { infoPageHref } from "@/lib/info-pages"

/** Câu dưới nút "Đặt hàng": dữ liệu khách được dùng theo Chính sách bảo mật. */
function PrivacyNotice() {
  return (
    <p className="text-center text-caption text-ink-muted">
      Thông tin của bạn được dùng để xử lý và giao đơn hàng theo{" "}
      <Link to={infoPageHref("bao-mat")} className="max-sm:py-2 underline underline-offset-4 hover:text-ink">
        Chính sách bảo mật
      </Link>
      .
    </p>
  )
}

export { PrivacyNotice }
