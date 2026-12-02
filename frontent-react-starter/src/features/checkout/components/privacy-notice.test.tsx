import { renderToStaticMarkup } from "react-dom/server"
import { MemoryRouter } from "react-router-dom"
import { describe, expect, it } from "vitest"
import { findInfoPage } from "@/lib/info-pages"
import { PrivacyNotice } from "./privacy-notice"

describe("PrivacyNotice (dưới nút Đặt hàng)", () => {
  const html = renderToStaticMarkup(
    <MemoryRouter>
      <PrivacyNotice />
    </MemoryRouter>,
  )
  const text = html.replace(/<[^>]+>/g, "")

  it("đúng câu đã duyệt, chỉ một liên kết tới Chính sách bảo mật", () => {
    expect(text).toBe("Thông tin của bạn được dùng để xử lý và giao đơn hàng theo Chính sách bảo mật.")
    expect(html.match(/<a /g)).toHaveLength(1)
    expect(html).toContain('href="/thong-tin/bao-mat"')
  })

  it("mọi liên kết trỏ tới trang có thật", () => {
    for (const [, slug] of html.matchAll(/href="\/thong-tin\/([^"]+)"/g))
      expect(findInfoPage(slug), slug).not.toBeNull()
  })
})
