import { renderToStaticMarkup } from "react-dom/server"
import { MemoryRouter } from "react-router-dom"
import { describe, expect, it } from "vitest"
import type { StoreLocation } from "@/lib/store-info"
import { StoreList } from "./store-list"

/** Cửa hàng mẫu CHỈ cho test (không phải dữ liệu của shop). */
const STORE_A: StoreLocation = {
  name: "Cửa hàng thử",
  address: "1 Đường Thử, Hà Nội",
  phone: "(090) 123-4567",
  hours: "09:00 - 18:00",
  mapUrl: "https://maps.example.com/a",
}

const render = (stores: StoreLocation[]) =>
  renderToStaticMarkup(
    <MemoryRouter>
      <StoreList stores={stores} />
    </MemoryRouter>,
  )

const count = (html: string, pattern: RegExp) => html.match(pattern)?.length ?? 0

describe("StoreList", () => {
  it("0 cửa hàng: trạng thái rỗng, không có thẻ", () => {
    const html = render([])
    expect(html).toContain("Thông tin cửa hàng đang được cập nhật")
    expect(html).not.toContain("<article")
  })

  it("1 cửa hàng: một thẻ trong lưới 1 cột, 2 cột từ lg", () => {
    const html = render([STORE_A])
    expect(count(html, /<article/g)).toBe(1)
    expect(html).toMatch(/<div class="[^"]*grid gap-6 lg:grid-cols-2/)
    expect(html).toMatch(/<article class="[^"]*rounded-card[^"]*bg-surface-sunken/)
    expect(html).toMatch(/<h2[^>]*>Cửa hàng thử<\/h2>/)
    for (const text of ["1 Đường Thử, Hà Nội", "09:00 - 18:00"]) expect(html).toContain(text)
  })

  it("SĐT là liên kết tel: đã bỏ ký tự lạ, vùng bấm đủ cao", () => {
    const anchor = /<a[^>]*href="tel:0901234567"[^>]*>/.exec(render([STORE_A]))?.[0]
    expect(anchor).toContain("min-h-control")
  })

  it("Xem bản đồ: nút viền mở tab mới, có biểu tượng, rộng toàn dòng ở điện thoại", () => {
    const html = render([STORE_A])
    const anchor = /<a[^>]*href="https:\/\/maps\.example\.com\/a"[^>]*>.*?<\/a>/.exec(html)?.[0] ?? ""
    expect(anchor).toContain('target="_blank"')
    expect(anchor).toContain('rel="noopener noreferrer"')
    expect(anchor).toContain("h-control")
    expect(anchor).toContain("border-border-strong")
    expect(anchor).toContain("max-sm:w-full")
    expect(anchor).toContain("lucide-arrow-up-right")
  })

  it.each([undefined, "javascript:alert(1)", "maps.example.com"])("mapUrl = %s: không có Xem bản đồ", (mapUrl) => {
    const html = render([{ ...STORE_A, mapUrl }])
    expect(html).not.toContain("Xem bản đồ")
    expect(html).not.toContain("javascript:")
  })

  it("thiếu SĐT và giờ mở cửa thì ẩn dòng đó", () => {
    const html = render([{ name: "A", address: "B" }])
    expect(html).not.toContain("tel:")
    expect(count(html, /<li/g)).toBe(1)
  })
})
