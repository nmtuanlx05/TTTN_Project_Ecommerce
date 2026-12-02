import { describe, expect, it } from "vitest"
import { INFO_PAGES } from "@/lib/info-pages"

describe("trang bảo mật: dữ liệu giao dịch chuyển khoản", () => {
  it("mục thu thập nêu thông tin giao dịch do ngân hàng hoặc cổng thanh toán gửi về", () => {
    const collected = INFO_PAGES["bao-mat"].sections.find((item) => item.heading === "Thông tin chúng tôi thu thập")
    expect(JSON.stringify(collected)).toContain(
      "Thông tin giao dịch chuyển khoản do ngân hàng hoặc cổng thanh toán gửi về (số tiền, nội dung chuyển khoản, và thông tin tài khoản người chuyển nếu có).",
    )
  })
})
