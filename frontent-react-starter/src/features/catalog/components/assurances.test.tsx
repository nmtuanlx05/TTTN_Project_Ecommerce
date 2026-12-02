import { renderToStaticMarkup } from "react-dom/server"
import { describe, expect, it, vi } from "vitest"
import { AssuranceStrip } from "@/components/storefront/home/assurance-strip"
import { HOME } from "@/lib/home-content"
import type { CatalogProductDetail } from "../types"
import { ProductInfoCard } from "./product-info-card"

// Hàng thao tác mua cần giỏ hàng, phiên đăng nhập...: không liên quan tới dòng cam kết.
vi.mock("./purchase-panel", () => ({ PurchasePanel: () => null }))

const PRODUCT = {
  id: 1,
  name: "Áo thử",
  price: 100_000,
  inStock: true,
  description: null,
  category: { name: "Áo", slug: "ao" },
} as unknown as CatalogProductDetail

const TITLES = ["Miễn phí vận chuyển từ 500.000₫", "Đổi trả trong 30 ngày", "Thanh toán linh hoạt"]

describe("dải cam kết", () => {
  it("đúng 3 ô: truck, return, payment", () => {
    expect(HOME.assurances.map((item) => item.icon)).toEqual(["truck", "return", "payment"])
    expect(HOME.assurances.map((item) => item.title)).toEqual(TITLES)
    expect(HOME.assurances.map((item) => item.description)).toEqual([
      "Phí vận chuyển hiện rõ ở bước thanh toán, trước khi đặt hàng.",
      "Liên hệ cửa hàng để được hỗ trợ đổi size hoặc trả hàng.",
      "Thanh toán khi nhận hàng hoặc chuyển khoản qua mã QR.",
    ])
  })

  it("không còn lời hứa 24/7, giao nhanh hay chính hãng", () => {
    const text = JSON.stringify(HOME.assurances)
    for (const phrase of ["24/7", "chính hãng", "Giao hàng nhanh"]) expect(text).not.toContain(phrase)
  })

  it("trang chủ: 3 ô có biểu tượng, lưới 3 cột từ md", () => {
    const html = renderToStaticMarkup(<AssuranceStrip />)
    expect(html.match(/<li/g)).toHaveLength(3)
    expect(html.match(/<svg/g)).toHaveLength(3)
    expect(html).toContain("md:grid-cols-3")
    expect(html).not.toContain("lg:grid-cols-4")
  })

  it("thẻ ở trang chi tiết sản phẩm vẫn đủ 3 dòng, mỗi dòng có biểu tượng", () => {
    const html = renderToStaticMarkup(<ProductInfoCard product={PRODUCT} barSlot={null} onAddToCart={() => {}} />)
    const list = /<ul[^>]*>.*<\/ul>/.exec(html)?.[0] ?? ""
    expect(list.match(/<li/g)).toHaveLength(3)
    expect(list.match(/<svg/g)).toHaveLength(3)
    for (const title of TITLES) expect(list).toContain(title)
  })
})
