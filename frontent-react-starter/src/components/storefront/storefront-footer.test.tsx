import { renderToStaticMarkup } from "react-dom/server"
import { MemoryRouter } from "react-router-dom"
import { describe, expect, it } from "vitest"
import { findInfoPage } from "@/lib/info-pages"
import { StorefrontFooter } from "./storefront-footer"

function renderFooter(): string {
  return renderToStaticMarkup(
    <MemoryRouter>
      <StorefrontFooter showMemberOffer />
    </MemoryRouter>,
  )
}

/** Các đường dẫn /thong-tin/<slug> có trong HTML. */
function infoSlugs(html: string): string[] {
  return [...html.matchAll(/href="\/thong-tin\/([^"]+)"/g)].map((match) => match[1])
}

describe("chân trang", () => {
  it("mọi liên kết trang thông tin (cột chính sách và dòng cuối) trỏ tới trang có thật", () => {
    const slugs = infoSlugs(renderFooter())
    expect(slugs.length).toBeGreaterThan(0)
    for (const slug of slugs) expect(findInfoPage(slug), slug).not.toBeNull()
  })
})
