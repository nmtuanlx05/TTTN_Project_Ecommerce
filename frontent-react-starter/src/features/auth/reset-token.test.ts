import { describe, expect, it } from "vitest"
import { readResetToken } from "./reset-token"
import { forgotPasswordSchema, resetPasswordSchema } from "./schemas"

describe("readResetToken", () => {
  it("lấy token sau dấu #", () => {
    expect(readResetToken("#token=abc_-123")).toBe("abc_-123")
  })

  it("thiếu hoặc sai dạng thì null", () => {
    expect(readResetToken("")).toBeNull()
    expect(readResetToken("#token=")).toBeNull()
    expect(readResetToken("#khac=1")).toBeNull()
    expect(readResetToken("#token=<script>")).toBeNull()
  })
})

describe("schema quên mật khẩu", () => {
  it("email phải đúng dạng", () => {
    expect(forgotPasswordSchema.safeParse({ email: "a@b.com" }).success).toBe(true)
    expect(forgotPasswordSchema.safeParse({ email: "abc" }).success).toBe(false)
  })

  it("mật khẩu mới đủ dài và nhập lại phải khớp", () => {
    const check = (password: string, confirmPassword: string) =>
      resetPasswordSchema.safeParse({ password, confirmPassword }).success
    expect(check("123456", "123456")).toBe(true)
    expect(check("123", "123")).toBe(false)
    expect(check("123456", "654321")).toBe(false)
  })
})
