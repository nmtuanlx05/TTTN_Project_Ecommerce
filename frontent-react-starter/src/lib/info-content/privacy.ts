import type { StoreContact, StorePolicies } from "@/lib/store-info"
import { contactChannels, filled, pruneSections, section, type InfoPage } from "./model"

export interface PrivacyPageInput {
  privacy: StorePolicies["privacy"]
  /** Tên đơn vị vận chuyển (`policies.shipping.carrierName`). */
  carrierName: string | null
  contact: Pick<StoreContact, "email">
}

/**
 * /thong-tin/bao-mat. Chỉ nói điều hệ thống làm thật (dữ liệu thu thập, mục đích, bên nhận để vận hành, cookie đăng nhập).
 * KHÔNG hứa xóa dữ liệu: hệ thống chưa có cơ chế xóa, câu về xóa chỉ hiện khi chủ shop điền `deletionPolicy`.
 * Câu "không bán dữ liệu" chỉ hiện khi chủ shop xác nhận (`noSaleConfirmed`). Bên nhận dữ liệu viết chung, không nêu tên nhà cung cấp.
 */
export function buildPrivacyPage({ privacy, carrierName, contact }: PrivacyPageInput): InfoPage {
  const privacyChannels = contactChannels(null, filled(privacy.email) ? privacy.email : contact.email)

  return {
    slug: "bao-mat",
    title: "Chính sách bảo mật",
    updatedAt: "2026-12-02",
    intro: "Chính sách này mô tả thông tin MONO STUDIO thu thập và cách thông tin được sử dụng.",
    sections: pruneSections([
      section("Thông tin chúng tôi thu thập", {
        type: "bullets",
        items: [
          ["Họ tên, email, số điện thoại."],
          ["Ảnh đại diện (nếu bạn tải lên)."],
          ["Địa chỉ giao hàng."],
          ["Lịch sử đơn hàng."],
          [
            "Thông tin giao dịch chuyển khoản do ngân hàng hoặc cổng thanh toán gửi về (số tiền, nội dung chuyển khoản, và thông tin tài khoản người chuyển nếu có).",
          ],
        ],
      }),
      section("Mục đích sử dụng", {
        type: "bullets",
        items: [
          ["Xử lý và giao đơn hàng."],
          ["Xác nhận thanh toán."],
          ["Gửi email liên quan đến tài khoản và đơn hàng (chào mừng, xác nhận đơn hàng, xác nhận thanh toán)."],
        ],
      }),
      section(
        "Bên nhận dữ liệu để vận hành",
        { type: "paragraph", content: ["Để vận hành cửa hàng, dữ liệu cần thiết có thể được chuyển tới:"] },
        {
          type: "bullets",
          items: [
            ["Dịch vụ gửi email."],
            ["Dịch vụ lưu ảnh."],
            ["Cổng hoặc ngân hàng xác nhận thanh toán."],
            filled(carrierName) ? [`Đơn vị vận chuyển: ${carrierName.trim()}.`] : [],
          ],
        },
        privacy.noSaleConfirmed && {
          type: "note",
          title: "Cam kết",
          content: ["Chúng tôi không bán dữ liệu cá nhân của bạn."],
        },
      ),
      section("Cookie", { type: "paragraph", content: ["Chúng tôi dùng cookie để duy trì đăng nhập."] }),
      section(
        "Quyền của bạn",
        { type: "paragraph", content: ["Bạn có thể liên hệ cửa hàng để yêu cầu xem hoặc chỉnh sửa thông tin."] },
        filled(privacy.deletionPolicy) && { type: "paragraph", content: [privacy.deletionPolicy.trim()] },
      ),
      section(
        "Thời gian lưu trữ",
        filled(privacy.retentionPeriod) && { type: "paragraph", content: [privacy.retentionPeriod.trim()] },
      ),
    ]),
    support:
      privacyChannels.length > 0
        ? {
            title: "Liên hệ về quyền riêng tư",
            content: ["Gửi yêu cầu về dữ liệu cá nhân tới ", ...privacyChannels, "."],
          }
        : null,
  }
}
