import { describe, expect, it } from "vitest"
import { colorSizeLabel, hasSize, NO_SIZE, sizeColorLabel } from "./variant-label"

describe("variant-label", () => {
  it("size FREE (không phân biệt hoa thường, khoảng trắng) = không phân size", () => {
    expect(NO_SIZE).toBe("FREE")
    for (const size of ["FREE", "free", " Free "]) expect(hasSize(size)).toBe(false)
    for (const size of ["M", "30", "Freesize"]) expect(hasSize(size)).toBe(true)
  })

  it("không phân size thì chỉ ghi màu", () => {
    expect(colorSizeLabel({ color: "Đen", size: "FREE" })).toBe("Đen")
    expect(sizeColorLabel({ color: "Đen", size: "FREE" })).toBe("Đen")
  })

  it("có size thì giữ đúng thứ tự và dấu phân cách", () => {
    expect(colorSizeLabel({ color: "Đen", size: "M" })).toBe("Đen · M")
    expect(sizeColorLabel({ color: "Đen", size: "M" })).toBe("M · Đen")
    expect(sizeColorLabel({ color: "Đen", size: "M" }, ", ")).toBe("M, Đen")
  })
})
