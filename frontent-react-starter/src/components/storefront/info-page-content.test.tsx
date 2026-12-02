import { renderToStaticMarkup } from "react-dom/server"
import { MemoryRouter } from "react-router-dom"
import { describe, expect, it } from "vitest"
import type { InfoPage } from "@/lib/info-content/model"
import { InfoPageContent } from "./info-page-content"

/** Trang mẫu dùng đủ mọi loại khối (chỉ cho test, không phải nội dung website). */
const PAGE: InfoPage = {
  slug: "thu",
  title: "Trang thử",
  updatedAt: "2026-11-28",
  intro: "Mở đầu.",
  sections: [
    {
      blocks: [
        {
          type: "steps",
          items: [
            { title: "Bước một", content: ["Nội dung một."] },
            { title: "Bước hai", content: ["Gọi ", { text: "0901", href: "tel:0901" }, "."] },
          ],
        },
      ],
    },
    {
      heading: "Mục có bảng",
      blocks: [
        { type: "paragraph", content: ["Xem ", { text: "Đơn hàng của tôi", to: "/tai-khoan/don-hang" }, "."] },
        { type: "bullets", items: [["Ý một."], ["Ý hai."]] },
        { type: "table", label: "Bảng rộng", columns: ["Size", "Ngực"], rows: [["S", "86 cm"]], scrollHint: true },
        { type: "table", label: "Bảng hẹp", columns: ["A", "B"], rows: [["1", "2"]] },
        { type: "note", title: "Lưu ý", content: ["Ghi chú."] },
        {
          type: "steps",
          items: [{ title: "Bước lồng", content: ["x"] }],
        },
      ],
    },
    {
      heading: "Cách tự đo",
      blocks: [
        {
          type: "sizeFigure",
          label: "Hình áo",
          points: [
            { key: "A", title: "Ngực", description: "Đo ngực." },
            { key: "B", title: "Eo", description: "Đo eo." },
            { key: "C", title: "Dài áo", description: "Đo dài." },
          ],
        },
        { type: "action", label: "Xem sản phẩm", to: "/products" },
      ],
    },
  ],
  support: { title: "Cần hỗ trợ?", content: ["Liên hệ ", { text: "hi@shop.vn", href: "mailto:hi@shop.vn" }, "."] },
}

function render(page: InfoPage = PAGE): string {
  return renderToStaticMarkup(
    <MemoryRouter>
      <InfoPageContent page={page} />
    </MemoryRouter>,
  )
}

/** Thẻ mở đầu tiên chứa `marker` (để kiểm class của đúng phần tử). */
function tagWith(html: string, marker: string): string {
  const index = html.indexOf(marker)
  expect(index, marker).toBeGreaterThan(-1)
  return html.slice(html.lastIndexOf("<", index), html.indexOf(">", index) + 1)
}

const count = (html: string, pattern: RegExp) => html.match(pattern)?.length ?? 0

describe("InfoPageContent — khung trang", () => {
  const html = render()

  it("breadcrumb, nhãn THÔNG TIN, đúng một h1, ngày cập nhật cố định", () => {
    expect(html).toContain('aria-label="Đường dẫn trang"')
    expect(html).toContain('href="/"')
    expect(html).toContain("Thông tin")
    expect(count(html, /<h1[\s>]/g)).toBe(1)
    expect(html).toContain('<time dateTime="2026-11-28">28/11/2026</time>')
  })

  it("cột chữ một cột, hẹp, căn giữa trong PageContainer (lề px-gutter)", () => {
    expect(html).toContain("px-gutter")
    expect(tagWith(html, "max-w-2xl")).toContain("mx-auto")
  })

  it("tiêu đề in hoa được xuống dòng cân (text-balance)", () => {
    expect(tagWith(html, "<h1")).toMatch(/uppercase/)
    expect(tagWith(html, "<h1")).toMatch(/text-balance/)
  })
})

describe("InfoPageContent — các khối", () => {
  const html = render()

  it("mục có h2; danh sách bước thẳng dưới mở đầu dùng h2, bước trong mục dùng h3", () => {
    expect(html).toMatch(/<h2[^>]*>Mục có bảng<\/h2>/)
    expect(html).toMatch(/<h2[^>]*>Bước một<\/h2>/)
    expect(html).toMatch(/<h3[^>]*>Bước lồng<\/h3>/)
  })

  it("danh sách đánh số 01, 02 (số chỉ để nhìn), bố cục số bên trái cố định", () => {
    expect(html).toMatch(/<ol[\s>]/)
    expect(html).toMatch(/aria-hidden="true"[^>]*>01<\/span>/)
    expect(html).toMatch(/aria-hidden="true"[^>]*>02<\/span>/)
    expect(tagWith(html, "grid-cols-[2.5rem_1fr]")).toContain("<li")
  })

  it("liên kết trong câu: nội bộ là đường dẫn, tel:/mailto: giữ nguyên, chữ dài được xuống dòng", () => {
    expect(html).toContain('href="/tai-khoan/don-hang"')
    expect(html).toContain('href="tel:0901"')
    expect(html).toContain('href="mailto:hi@shop.vn"')
    expect(tagWith(html, 'href="mailto:hi@shop.vn"')).toContain("wrap-anywhere")
  })

  it("danh sách gạch đầu dòng", () => {
    expect(html).toMatch(/<ul class="[^"]*list-disc/)
  })

  it("bảng nằm trong khung cuộn ngang riêng có nhãn, focus được; hàng tiêu đề và tiêu đề hàng rõ ràng", () => {
    const frame = tagWith(html, 'aria-label="Bảng rộng"')
    expect(frame).toContain('role="region"')
    expect(frame).toContain('tabindex="0"')
    expect(frame).toContain("overflow-x-auto")
    expect(html).toContain('<th scope="col"')
    expect(html).toContain('<th scope="row"')
    expect(tagWith(html, "<table")).toContain("min-w-max")
  })

  it("gợi ý vuốt ngang: chỉ ở bảng có scrollHint, chỉ ở điện thoại (md:hidden)", () => {
    expect(count(html, /Vuốt ngang để xem thêm/g)).toBe(1)
    expect(tagWith(html, "Vuốt ngang để xem thêm")).toContain("md:hidden")
  })

  it("khối ghi chú rộng toàn cột", () => {
    expect(tagWith(html, 'role="note"')).toContain("w-full")
    expect(html).toContain("Lưu ý")
  })

  it("hình áo: SVG có nhãn, co theo chiều rộng tối đa 320px; chú thích dưới hình ở điện thoại, bên cạnh từ md", () => {
    // Bắt theo nhãn: `<svg` đầu tiên trong trang là icon chevron của breadcrumb.
    const svg = tagWith(html, 'aria-label="Hình áo"')
    expect(svg).toMatch(/^<svg/)
    expect(svg).toContain('role="img"')
    expect(svg).toContain("w-full")
    expect(svg).toContain("max-w-80")
    const figure = tagWith(html, "<figure")
    expect(figure).toContain("flex-col")
    expect(figure).toContain("md:flex-row")
    expect(html).toContain("<figcaption")
    expect(count(html, /<dt/g)).toBe(3)
  })

  it("nút Xem sản phẩm: liên kết /products, cao đủ 44px (h-control), rộng toàn dòng ở điện thoại", () => {
    const action = tagWith(html, 'href="/products"')
    expect(action).toContain("h-control")
    expect(action).toContain("max-sm:w-full")
  })

  it("khối Cần hỗ trợ? rộng toàn cột", () => {
    expect(html).toContain("Cần hỗ trợ?")
    expect(html).toMatch(/<section[^>]*class="[^"]*w-full[^"]*border-t/)
  })

  it("không có khối liên hệ khi support = null", () => {
    expect(render({ ...PAGE, support: null })).not.toContain("Cần hỗ trợ?")
  })
})
