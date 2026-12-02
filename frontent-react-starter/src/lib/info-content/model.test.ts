import { describe, expect, it } from "vitest"
import { contactChannels, plainText, pruneSections, section, supportFromContact, telHref, vndText } from "./model"

describe("section / pruneSections — ẩn khi rỗng", () => {
  it("bỏ khối null/false, đoạn rỗng, bảng 0 dòng, danh sách 0 mục", () => {
    const result = section(
      "Mục",
      null,
      false,
      { type: "paragraph", content: ["   "] },
      { type: "table", label: "B", columns: ["A"], rows: [] },
      { type: "bullets", items: [[""], []] },
      { type: "steps", items: [] },
      { type: "paragraph", content: ["Có chữ."] },
    )
    expect(result).toEqual({ heading: "Mục", blocks: [{ type: "paragraph", content: ["Có chữ."] }] })
  })

  it("danh sách giữ dòng có chữ, bỏ dòng rỗng", () => {
    const result = section("Mục", { type: "bullets", items: [["Một."], [], ["  "], ["Hai."]] })
    expect(result.blocks).toEqual([{ type: "bullets", items: [["Một."], ["Hai."]] }])
  })

  it("mục không còn khối nào bị bỏ hẳn (không để tiêu đề trơ trọi)", () => {
    const sections = pruneSections([section("Rỗng", null), section("Có", { type: "paragraph", content: ["x"] })])
    expect(sections.map((item) => item.heading)).toEqual(["Có"])
  })

  it("mục không tiêu đề không có khóa heading", () => {
    expect(section(undefined, { type: "paragraph", content: ["x"] })).not.toHaveProperty("heading")
  })
})

describe("định dạng", () => {
  it("vndText giống cách viết của thanh thông báo", () => {
    expect(vndText(500_000)).toBe("500.000₫")
    expect(vndText(30_000)).toBe("30.000₫")
  })

  it("telHref chỉ giữ chữ số và +", () => {
    expect(telHref("0901 234 567")).toBe("tel:0901234567")
    expect(telHref("+84 (90) 123-4567")).toBe("tel:+84901234567")
  })
})

describe("liên hệ", () => {
  it("không có kênh nào: rỗng, khối hỗ trợ ẩn (null)", () => {
    expect(contactChannels(null, null)).toEqual([])
    expect(contactChannels("  ", "")).toEqual([])
    expect(supportFromContact({ phone: null, email: null })).toBeNull()
  })

  it("chỉ có SĐT: chỉ hiện SĐT, liên kết tel:", () => {
    const support = supportFromContact({ phone: "0901 234 567", email: null })
    expect(support?.content).toEqual(["Liên hệ ", { text: "0901 234 567", href: "tel:0901234567" }, "."])
  })

  it("chỉ có email: chỉ hiện email, liên kết mailto:", () => {
    const support = supportFromContact({ phone: null, email: "hi@shop.vn" })
    expect(support?.content).toEqual(["Liên hệ ", { text: "hi@shop.vn", href: "mailto:hi@shop.vn" }, "."])
  })

  it("có cả hai: SĐT trước, nối bằng 'hoặc'", () => {
    expect(plainText(supportFromContact({ phone: "0901", email: "hi@shop.vn" })!.content)).toBe(
      "Liên hệ 0901 hoặc hi@shop.vn.",
    )
  })
})
