import type { ReactNode } from "react"
import { Outlet, useLocation } from "react-router-dom"
import { AnnouncementBar } from "@/components/storefront/announcement-bar"
import { StorefrontFooter } from "@/components/storefront/storefront-footer"
import { useScrollRestoration } from "@/hooks/use-scroll-restoration"

/** Liên kết đầu tiên của trang: người dùng bàn phím nhảy thẳng tới nội dung. Chỉ hiện khi được focus. */
function SkipLink() {
  return (
    <a
      href="#main-content"
      className="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-60 focus:rounded-xs focus:bg-primary focus:px-4 focus:py-3 focus:text-body-sm focus:text-primary-fg"
    >
      Bỏ qua tới nội dung
    </a>
  )
}

/**
 * Khung của khu khách: liên kết bỏ qua, thanh thông báo chạy chữ (không dính, trượt đi khi cuộn), header và footer (do container nối phiên và danh mục rồi truyền vào),
 * nội dung. Nằm ngoài `.density-admin` nên dùng mật độ storefront.
 *
 * Easing: đặt `--default-transition-timing-function` về `--motion-ease` ngay trên phần tử gốc của khung này, nên mọi `transition-*`
 * không nói rõ easing (kể cả của `ui/Button`, `ui/Select` nằm trong khung) dùng đúng đường cong của storefront mà không đụng `ui/` và
 * không đổi admin. Chỉ phủ phần tử con trực tiếp trong cây; popup render ở Portal (ngăn kéo, danh sách chọn) tự khai báo easing riêng.
 *
 * Phong cách "mềm" (nút/ô nhập bo 10px, hover đảo màu của nút) gắn bằng class `soft-ui` lên `<main>` và `<footer>`, KHÔNG gắn lên header (header giữ nguyên)
 * hay khu admin/auth (xem global.css).
 *
 * Hiệu ứng vào trang gắn `key` theo PATHNAME, không theo query: đổi bộ lọc hay đổi trang trong /products không làm
 * cả trang mờ-trồi lại. `scroll-mt-header` để mục tiêu "bỏ qua tới nội dung" không bị header dính che.
 */
function StorefrontLayout({
  header,
  footer = <StorefrontFooter showMemberOffer={false} />,
}: {
  header: ReactNode
  footer?: ReactNode
}) {
  const { pathname } = useLocation()
  useScrollRestoration()

  return (
    <div className="flex min-h-dvh flex-col bg-canvas [--default-transition-timing-function:var(--motion-ease)]">
      <SkipLink />
      <AnnouncementBar />
      {header}
      <main id="main-content" tabIndex={-1} className="soft-ui flex-1 scroll-mt-header outline-none">
        <div key={pathname} className="motion-safe:animate-page-enter">
          <Outlet />
        </div>
      </main>
      {footer}
    </div>
  )
}

export { StorefrontLayout }
