import { renderToStaticMarkup } from "react-dom/server"
import { MemoryRouter, Route, Routes } from "react-router-dom"
import { describe, expect, it } from "vitest"
import { formatNumber } from "@/lib/format"
import { FREE_SHIPPING_THRESHOLD, RETURN_WINDOW_DAYS, SHIPPING_FEE } from "@/lib/store-info"
import StorefrontInfoPage from "./index"

/** Dựng /thong-tin/:slug như router thật (cùng pattern với storefront-routes.tsx). */
function renderAt(path: string): string {
  return renderToStaticMarkup(
    <MemoryRouter initialEntries={[path]}>
      <Routes>
        <Route path="/thong-tin/:slug" element={<StorefrontInfoPage />} />
      </Routes>
    </MemoryRouter>,
  )
}

/** Chữ hiển thị (bỏ thẻ, gộp khoảng trắng) để so khớp câu. */
function textOf(html: string): string {
  return html
    .replace(/<[^>]+>/g, " ")
    .replace(/\s+/g, " ")
    .trim()
}

// Mọi trang thông tin đang được liên kết (chân trang, bước thanh toán, nút size ở trang chi tiết).
const LINKED_SLUGS = ["doi-tra", "van-chuyen", "huong-dan-chon-size", "bao-mat"]

// Ghi chú thiết kế và chữ chờ nội dung: không bao giờ được tới tay khách.
const FORBIDDEN = ["[ĐIỀN", "ĐIỀN:", "Số liệu mẫu", "Bản nháp", "Nội dung đang được cập nhật", "đang được cập nhật"]

describe("trang thông tin /thong-tin/:slug", () => {
  it.each(LINKED_SLUGS)("%s có nội dung thật, không có chữ chờ hay ghi chú thiết kế", (slug) => {
    const html = renderAt(`/thong-tin/${slug}`)
    expect(html).toContain("<h1")
    expect(html).not.toContain("Không tìm thấy trang")
    for (const phrase of FORBIDDEN) expect(textOf(html)).not.toContain(phrase)
  })

  it("slug không có trong danh sách là 404 trong khung storefront", () => {
    expect(textOf(renderAt("/thong-tin/khong-co-trang-nay"))).toContain("Không tìm thấy trang")
  })

  it("trang vận chuyển dùng đúng ngưỡng miễn phí của FREE_SHIPPING_THRESHOLD và phí SHIPPING_FEE", () => {
    const text = textOf(renderAt("/thong-tin/van-chuyen"))
    expect(text).toContain(`Miễn phí vận chuyển cho đơn hàng từ ${formatNumber(FREE_SHIPPING_THRESHOLD)}₫.`)
    expect(text).toContain(`Phí vận chuyển là ${formatNumber(SHIPPING_FEE)}₫ cho mỗi đơn hàng`)
  })

  it("trang đổi trả dùng RETURN_WINDOW_DAYS và nói rõ xử lý qua liên hệ", () => {
    const text = textOf(renderAt("/thong-tin/doi-tra"))
    expect(text).toContain(`trong ${RETURN_WINDOW_DAYS} ngày kể từ ngày nhận hàng`)
    expect(text).toContain("xử lý trực tiếp qua liên hệ với cửa hàng")
  })

  it("trang size: bảng size áo (đứng trước Cách tự đo), gợi ý vuốt ngang, nút Xem sản phẩm", () => {
    const html = renderAt("/thong-tin/huong-dan-chon-size")
    const text = textOf(html)
    expect(html).toContain("<table")
    expect(text).toContain("Đối chiếu số đo của bạn với bảng size")
    expect(text.indexOf("Bảng size áo")).toBeLessThan(text.indexOf("Cách tự đo"))
    expect(text).toContain("Vuốt ngang để xem thêm")
    expect(html).toContain('href="/products"')
  })
})
