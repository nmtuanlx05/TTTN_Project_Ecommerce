import type { SizeChart } from "@/lib/size-chart"
import type { StoreContact } from "@/lib/store-info"
import { filled, pruneSections, section, supportFromContact, type InfoPage, type SizePoint } from "./model"

export interface SizeGuidePageInput {
  chart: SizeChart
  contact: Pick<StoreContact, "phone" | "email">
}

/** Ba điểm đo trên hình áo (chữ theo thiết kế). */
export const SIZE_POINTS: SizePoint[] = [
  { key: "A", title: "Ngực", description: "Đo vòng quanh phần đầy nhất của ngực, giữ thước ngang." },
  { key: "B", title: "Eo", description: "Đo vòng quanh phần nhỏ nhất của eo, không siết chặt thước." },
  { key: "C", title: "Dài áo", description: "Đo từ điểm cao nhất của vai xuống gấu áo." },
]

/**
 * /thong-tin/huong-dan-chon-size. Bảng size CHỈ hiện khi `chart.verified` (số đo đã là số thật); chưa xác nhận thì trang chỉ còn phần
 * "Cách tự đo" và câu mở đầu không nhắc tới bảng. Mỗi nhóm của `chart.groups` là một mục có bảng riêng.
 */
export function buildSizeGuidePage({ chart, contact }: SizeGuidePageInput): InfoPage {
  const tables = chart.verified
    ? chart.groups.map((group) =>
        section(group.title, {
          type: "table",
          label: group.title,
          columns: group.columns,
          rows: group.rows,
          scrollHint: true,
        }),
      )
    : []

  return {
    slug: "huong-dan-chon-size",
    title: "Hướng dẫn chọn size",
    updatedAt: "2026-11-28",
    intro: chart.verified
      ? "Đối chiếu số đo của bạn với bảng size để chọn kích thước phù hợp."
      : "Cách tự đo vòng ngực, vòng eo và chiều dài áo để chọn kích thước phù hợp.",
    sections: pruneSections([
      ...tables,
      section(
        "Cách tự đo",
        {
          type: "sizeFigure",
          label: "Hình áo thun đánh dấu ba vị trí đo: A ngực, B eo, C dài áo",
          points: SIZE_POINTS,
        },
        filled(chart.tolerance) && { type: "paragraph", content: [chart.tolerance.trim()] },
        { type: "action", label: "Xem sản phẩm", to: "/products" },
      ),
    ]),
    support: supportFromContact(contact),
  }
}
