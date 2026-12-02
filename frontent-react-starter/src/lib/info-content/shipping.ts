import { ACCOUNT_ORDERS_PATH } from "@/lib/account-paths"
import type { StoreContact, StorePolicies } from "@/lib/store-info"
import { filled, pruneSections, section, supportFromContact, vndText, type InfoPage } from "./model"

export interface ShippingPageInput {
  /** `SHIPPING_FEE` (khớp backend). */
  fee: number
  /** `FREE_SHIPPING_THRESHOLD`: tạm tính TRƯỚC giảm giá từ mức này trở lên thì miễn phí (backend so `>=`). */
  freeThreshold: number
  shipping: StorePolicies["shipping"]
  contact: Pick<StoreContact, "phone" | "email">
}

/**
 * /thong-tin/van-chuyen. Chỉ nói điều hệ thống làm thật: phí cố định cho mọi tỉnh, ngưỡng miễn phí tính trên tạm tính trước giảm giá,
 * phí hiện ở bước thanh toán, theo dõi đơn trong "Đơn hàng của tôi". Không hứa thời gian giao; "Thời gian giao hàng dự kiến" và
 * "Khu vực giao hàng" chỉ hiện khi chủ shop đã điền.
 */
export function buildShippingPage({ fee, freeThreshold, shipping, contact }: ShippingPageInput): InfoPage {
  const feeText = vndText(fee)
  const thresholdText = vndText(freeThreshold)

  return {
    slug: "van-chuyen",
    title: "Chính sách vận chuyển",
    updatedAt: "2026-11-28",
    intro: "Thông tin về chi phí và cách theo dõi đơn hàng khi mua sắm tại MONO STUDIO.",
    sections: pruneSections([
      section(
        "Phí vận chuyển",
        {
          type: "bullets",
          items: [
            [`Phí vận chuyển là ${feeText} cho mỗi đơn hàng, như nhau ở mọi tỉnh thành.`],
            [`Miễn phí vận chuyển cho đơn hàng từ ${thresholdText}.`],
            ["Điều kiện miễn phí tính trên tổng tiền hàng trước khi áp mã giảm giá."],
          ],
        },
        {
          type: "table",
          label: "Bảng phí vận chuyển",
          columns: ["Tổng tiền hàng", "Phí vận chuyển"],
          rows: [
            [`Dưới ${thresholdText}`, feeText],
            [`Từ ${thresholdText}`, "Miễn phí"],
          ],
        },
        {
          type: "note",
          title: "Lưu ý",
          content: ["Phí vận chuyển và tổng tiền được hiển thị rõ ở bước thanh toán, trước khi bạn đặt hàng."],
        },
      ),
      section("Theo dõi đơn hàng", {
        type: "paragraph",
        content: [
          "Sau khi đăng nhập, bạn có thể theo dõi trạng thái đơn trong mục ",
          { text: "Đơn hàng của tôi", to: ACCOUNT_ORDERS_PATH },
          ".",
        ],
      }),
      section("Thời gian giao hàng dự kiến", {
        type: "table",
        label: "Thời gian giao hàng dự kiến",
        columns: ["Khu vực", "Thời gian dự kiến"],
        rows: shipping.deliveryTimes
          .filter((row) => filled(row.area) && filled(row.time))
          .map((row) => [row.area.trim(), row.time.trim()]),
      }),
      section(
        "Khu vực giao hàng",
        filled(shipping.deliveryArea) && { type: "paragraph", content: [shipping.deliveryArea.trim()] },
      ),
    ]),
    support: supportFromContact(contact),
  }
}
