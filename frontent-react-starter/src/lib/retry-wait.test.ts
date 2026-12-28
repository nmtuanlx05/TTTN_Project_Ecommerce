import { describe, expect, it } from "vitest"
import { formatWait, secondsLeft } from "./retry-wait"

const NOW = 1_000_000

describe("secondsLeft", () => {
  it("không có khóa thì bằng 0", () => {
    expect(secondsLeft(null, NOW)).toBe(0)
  })

  it("làm tròn lên và không âm", () => {
    expect(secondsLeft({ until: NOW + 1500, email: null }, NOW)).toBe(2)
    expect(secondsLeft({ until: NOW - 1, email: null }, NOW)).toBe(0)
  })

  it("chặn theo IP áp cho mọi email", () => {
    expect(secondsLeft({ until: NOW + 5000, email: null }, NOW, "b@x.com")).toBe(5)
  })

  it("khóa đăng nhập chỉ áp cho đúng email (không phân biệt hoa thường, khoảng trắng)", () => {
    const lock = { until: NOW + 5000, email: "a@x.com" }
    expect(secondsLeft(lock, NOW, "  A@X.com ")).toBe(5)
    expect(secondsLeft(lock, NOW, "b@x.com")).toBe(0)
  })
})

describe("formatWait", () => {
  it.each([
    [5, "00:05"],
    [905, "15:05"],
    [3600, "60:00"],
  ])("%i giây → %s", (seconds, text) => {
    expect(formatWait(seconds)).toBe(text)
  })
})
