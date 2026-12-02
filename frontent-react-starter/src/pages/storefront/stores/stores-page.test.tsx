import { renderToStaticMarkup } from "react-dom/server"
import { MemoryRouter } from "react-router-dom"
import { describe, expect, it } from "vitest"
import StorefrontStoresPage from "./index"

describe("trang /dia-chi", () => {
  const html = renderToStaticMarkup(
    <MemoryRouter>
      <StorefrontStoresPage />
    </MemoryRouter>,
  )

  it("breadcrumb Trang chủ › Địa chỉ, nhãn Cửa hàng, đúng một h1", () => {
    expect(html).toContain('aria-label="Đường dẫn trang"')
    expect(html).toMatch(/aria-current="page"[^>]*>Địa chỉ</)
    expect(html).toContain("Cửa hàng</p>")
    expect(html.match(/<h1[\s>]/g)).toHaveLength(1)
  })
})
