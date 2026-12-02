import { describe, expect, it } from "vitest"
import { buildAssurances } from "@/lib/home-content"
import { buildReturnsPage } from "@/lib/info-content/returns"
import { buildAnnouncements, FREE_SHIPPING_THRESHOLD, RETURN_WINDOW_DAYS, STORE } from "@/lib/store-info"

const returnsText = (windowDays: number) =>
  JSON.stringify(
    buildReturnsPage({ windowDays, returns: STORE.policies.returns, contact: { phone: null, email: null } }),
  )

describe("số ngày đổi trả và ngưỡng miễn phí đi từ một nguồn", () => {
  it.each([30, 14])("%i ngày: thanh chữ chạy, dải cam kết và trang đổi trả đổi cùng", (days) => {
    expect(buildAnnouncements(500_000, days)).toContain(`ĐỔI TRẢ TRONG ${days} NGÀY`)
    expect(buildAssurances(500_000, days).map((item) => item.title)).toContain(`Đổi trả trong ${days} ngày`)
    expect(returnsText(days)).toContain(`trong ${days} ngày kể từ ngày nhận hàng`)
  })

  it("ngưỡng miễn phí lấy từ tham số", () => {
    expect(buildAnnouncements(700_000, 30)[0]).toBe("MIỄN PHÍ VẬN CHUYỂN CHO ĐƠN HÀNG TỪ 700.000₫")
    expect(buildAssurances(700_000, 30)[0].title).toBe("Miễn phí vận chuyển từ 700.000₫")
  })

  it("thanh chữ chạy đang cấu hình dựng từ đúng hai hằng số", () => {
    expect(STORE.announcements).toEqual(buildAnnouncements(FREE_SHIPPING_THRESHOLD, RETURN_WINDOW_DAYS))
  })
})
