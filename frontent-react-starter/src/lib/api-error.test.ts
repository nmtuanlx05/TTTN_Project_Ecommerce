import { describe, expect, it } from "vitest"
import { isSessionRejected } from "./api-error"

describe("isSessionRejected", () => {
  it.each([401, 403])("%i: máy chủ từ chối phiên, phải đăng xuất", (status) => {
    expect(isSessionRejected(status)).toBe(true)
  })

  it.each([0, 429, 500, 503])("%i: giữ phiên", (status) => {
    expect(isSessionRejected(status)).toBe(false)
  })
})
