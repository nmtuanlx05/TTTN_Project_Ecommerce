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
