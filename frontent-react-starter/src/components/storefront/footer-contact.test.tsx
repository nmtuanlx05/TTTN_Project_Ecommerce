import { renderToStaticMarkup } from "react-dom/server"
import { MemoryRouter } from "react-router-dom"
import { describe, expect, it } from "vitest"
import { STORE, type StoreContact } from "@/lib/store-info"
import { FooterBrand } from "./footer-brand"
import { StorefrontFooter } from "./storefront-footer"

const EMPTY: StoreContact = { phone: null, email: null, address: null, hours: null }

const render = (node: React.ReactNode) => renderToStaticMarkup(<MemoryRouter>{node}</MemoryRouter>)

describe("liên hệ ở chân trang", () => {
  it("không còn câu 'đang được cập nhật'", () => {
    expect(render(<StorefrontFooter showMemberOffer />)).not.toContain("đang được cập nhật")
  })

  it("dùng dữ liệu liên hệ đã cấu hình: SĐT tel:, email mailto:, địa chỉ và giờ", () => {
    const html = render(<StorefrontFooter showMemberOffer />)
    expect(html).toContain('href="tel:0963688918"')
    expect(html).toContain('href="mailto:manhtuanlx2005@gmail.com"')
    expect(html).toContain("so nha 5a 236/17/18 Khuong Dinh, Phuong Ha Dinh , Ha Noi")
    expect(html).toContain("08:00 - 21:00, hằng ngày")
  })

  it("liên kết liên hệ cao tối thiểu 44px, email dài được xuống dòng", () => {
    const html = render(<FooterBrand contact={{ ...EMPTY, phone: "090 1", email: "a@b.vn" }} />)
    for (const href of ['href="tel:0901"', 'href="mailto:a@b.vn"']) {
      const anchor = new RegExp(`<a[^>]*${href}[^>]*>`).exec(html)?.[0]
      expect(anchor).toContain("min-h-control")
      expect(anchor).toContain("wrap-anywhere")
    }
  })

  it("không có dữ liệu: ẩn hẳn khối liên hệ", () => {
    const html = render(<FooterBrand contact={EMPTY} />)
    expect(html).not.toContain("<address")
    expect(html).not.toContain("tel:")
    expect(html).not.toContain("mailto:")
    expect(html).toContain(STORE.footer.description)
  })

  it("chỉ có một trường thì chỉ hiện trường đó", () => {
    const html = render(<FooterBrand contact={{ ...EMPTY, hours: "Giờ thử" }} />)
    expect(html).toContain("Giờ thử")
    expect(html).not.toContain('href="tel:')
  })
})
