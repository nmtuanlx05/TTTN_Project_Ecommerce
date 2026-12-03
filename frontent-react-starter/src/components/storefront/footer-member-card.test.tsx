import { renderToStaticMarkup } from "react-dom/server"
import { MemoryRouter } from "react-router-dom"
import { describe, expect, it } from "vitest"
import { STORE } from "@/lib/store-info"
import { FooterMemberCard } from "./footer-member-card"
import { StorefrontFooter } from "./storefront-footer"

const render = (node: React.ReactNode) => renderToStaticMarkup(<MemoryRouter>{node}</MemoryRouter>)
const footer = (showMemberOffer: boolean) => render(<StorefrontFooter showMemberOffer={showMemberOffer} />)

describe("thẻ thành viên mới ở chân trang", () => {
  it("khách chưa đăng nhập: có tiêu đề, câu ưu đãi đúng điều kiện và nút tới /register cao tối thiểu 44px", () => {
    const html = footer(true)
    expect(html).toContain("Thành viên mới")
    expect(html).toContain("Tạo tài khoản để nhận mã giảm 10% (tối đa 100.000₫) cho đơn từ 300.000₫.")
    const anchor = /<a[^>]*href="\/register"[^>]*>/.exec(html)?.[0]
    expect(anchor).toContain("h-control")
    expect(html).toContain("TẠO TÀI KHOẢN")
  })

  it("không hứa 'đơn đầu tiên' (mã dùng được nhiều lần)", () => {
    expect(footer(true)).not.toMatch(/đầu tiên/i)
  })

  it("đã đăng nhập: không có thẻ, lưới còn ba cột", () => {
    const html = footer(false)
    expect(html).not.toContain("Thành viên mới")
    expect(html).not.toContain('href="/register"')
    expect(html).toContain("lg:grid-cols-[5fr_4fr_4fr]")
  })

  it("không có ưu đãi (null) thì ẩn cả thẻ", () => {
    expect(render(<FooterMemberCard offer={null} />)).toBe("")
  })

  it.each([true, false])("không còn form nhận tin (showMemberOffer=%s)", (show) => {
    const html = footer(show)
    expect(html).not.toMatch(/nhận tin|đang được hoàn thiện/i)
    expect(html).not.toContain("<input")
    expect(html).not.toContain("<form")
  })

  it("chữ lấy từ STORE.memberOffer", () => {
    const html = render(<FooterMemberCard offer={{ title: "T thử", description: "D thử", ctaLabel: "N thử" }} />)
    for (const text of ["T thử", "D thử", "N thử"]) expect(html).toContain(text)
    expect(STORE.memberOffer).not.toBeNull()
  })
})
