import { ACCOUNT_ORDERS_PATH } from "@/lib/account-paths"
import type { StoreContact, StorePolicies } from "@/lib/store-info"
import {
  contactChannels,
  filled,
  pruneSections,
  section,
  supportFromContact,
  type InfoPage,
  type InfoStep,
} from "./model"

export interface ReturnsPageInput {
  /** `RETURN_WINDOW_DAYS`. */
  windowDays: number
  returns: StorePolicies["returns"]
  contact: Pick<StoreContact, "phone" | "email">
}

/**
 * /thong-tin/doi-tra. Website KHÔNG có chức năng đổi trả: mọi yêu cầu xử lý THỦ CÔNG qua liên hệ với cửa hàng (không nút, không quy trình
 * tự động, không hứa hoàn tiền). Bốn bước 01–04 như thiết kế; bước 02 và 04 chỉ hiện khi chủ shop đã điền (số tự đánh lại liền nhau).
 */
export function buildReturnsPage({ windowDays, returns, contact }: ReturnsPageInput): InfoPage {
  const channels = contactChannels(contact.phone, contact.email)
  const steps: Array<InfoStep | null> = [
    {
      title: "Thời hạn đổi trả",
      content: [`Bạn có thể yêu cầu đổi trả trong ${windowDays} ngày kể từ ngày nhận hàng.`],
    },
    filled(returns.productConditions)
      ? { title: "Điều kiện sản phẩm", content: [returns.productConditions.trim()] }
      : null,
    {
      title: "Liên hệ cửa hàng",
      content: [
        // Chưa có kênh nào thì giữ câu chung (điền liên hệ là điều kiện bắt buộc trước khi chạy thật, xem docs/du-lieu-chu-shop.md).
        ...(channels.length > 0 ? ["Liên hệ qua ", ...channels, ", nêu"] : ["Liên hệ cửa hàng, nêu"]),
        " mã đơn hàng và lý do đổi trả. Mã đơn có trong mục ",
        { text: "Đơn hàng của tôi", to: ACCOUNT_ORDERS_PATH },
        ". Việc đổi trả hiện được xử lý trực tiếp qua liên hệ với cửa hàng.",
      ],
    },
    filled(returns.shippingCostBearer)
      ? { title: "Chi phí vận chuyển đổi trả", content: [returns.shippingCostBearer.trim()] }
      : null,
  ]

  return {
    slug: "doi-tra",
    title: "Chính sách đổi trả",
    updatedAt: "2026-12-02",
    intro: "Thông tin về việc đổi trả sản phẩm tại MONO STUDIO.",
    sections: pruneSections([
      section(undefined, { type: "steps", items: steps.filter((step): step is InfoStep => step !== null) }),
      section("Các trường hợp không áp dụng", {
        type: "bullets",
        items: returns.exclusions.map((item) => [item.trim()]),
      }),
    ]),
    support: supportFromContact(contact),
  }
}
