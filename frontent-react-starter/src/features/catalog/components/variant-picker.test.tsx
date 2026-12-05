import { renderToStaticMarkup } from "react-dom/server"
import { MemoryRouter } from "react-router-dom"
import { describe, expect, it } from "vitest"
import { findInfoPage } from "@/lib/info-pages"
import type { CatalogVariant } from "../types"
import { VariantPicker } from "./variant-picker"

const VARIANTS: CatalogVariant[] = [
  { id: 1, sku: "A-S", size: "S", color: "Đen", colorHex: "#000000", inStock: true },
  { id: 2, sku: "A-M", size: "M", color: "Đen", colorHex: "#000000", inStock: true },
]

function renderPicker(compact: boolean): string {
  return renderToStaticMarkup(
    <MemoryRouter>
      <VariantPicker variants={VARIANTS} choice={{ size: "S", color: "Đen" }} onChange={() => {}} compact={compact} />
    </MemoryRouter>,
  )
}

describe("VariantPicker — Hướng dẫn chọn size", () => {
  it("là liên kết tới trang hướng dẫn chọn size, mở tab mới an toàn", () => {
    const anchor = /<a[^>]*href="\/thong-tin\/huong-dan-chon-size"[^>]*>/.exec(renderPicker(false))?.[0]
    expect(anchor).toBeDefined()
    expect(anchor).toContain('target="_blank"')
    expect(anchor).toContain('rel="noopener noreferrer"')
    expect(findInfoPage("huong-dan-chon-size")).not.toBeNull()
  })

  it("báo cho trình đọc màn hình là mở tab mới", () => {
    expect(renderPicker(false)).toContain("(mở tab mới)")
  })

  it("không hiện ở chế độ compact (ngăn kéo yêu thích)", () => {
    expect(renderPicker(true)).not.toContain("Hướng dẫn chọn size")
  })
})

const variant = (id: number, size: string, color: string): CatalogVariant => ({
  id,
  sku: `B-${id}`,
  size,
  color,
  colorHex: "#000000",
  inStock: true,
})

function renderVariants(variants: CatalogVariant[], inStockOnly = false): string {
  const [first] = variants
  return renderToStaticMarkup(
    <MemoryRouter>
      <VariantPicker
        variants={variants}
        choice={{ size: first.size, color: first.color }}
        onChange={() => {}}
        inStockOnly={inStockOnly}
      />
    </MemoryRouter>,
  )
}

describe("VariantPicker — sản phẩm không phân size (FREE)", () => {
  const FREE_ONLY = [variant(1, "FREE", "Be"), variant(2, "FREE", "Đen")]

  it("mọi biến thể FREE: không có link hướng dẫn, không có nhóm Kích thước, vẫn chọn được màu", () => {
    for (const html of [renderVariants(FREE_ONLY), renderVariants(FREE_ONLY, true)]) {
      expect(html).not.toContain("Hướng dẫn chọn size")
      expect(html).not.toContain("/thong-tin/huong-dan-chon-size")
      expect(html).not.toContain("Kích thước")
      expect(html).not.toContain("FREE")
      expect(html).toContain("Màu sắc")
    }
  })

  it("chỉ một size thật vẫn giữ nhóm Kích thước và link", () => {
    const html = renderVariants([variant(1, "M", "Đen")])
    expect(html).toContain("Kích thước")
    expect(html).toContain("Hướng dẫn chọn size")
  })

  it("lẫn FREE với size thật vẫn giữ nhóm Kích thước và link", () => {
    const html = renderVariants([variant(1, "FREE", "Đen"), variant(2, "L", "Đen")])
    expect(html).toContain("Kích thước")
    expect(html).toContain("Hướng dẫn chọn size")
  })
})
