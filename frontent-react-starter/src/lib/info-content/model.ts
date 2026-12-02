import { formatNumber } from "@/lib/format"
import type { StoreContact } from "@/lib/store-info"

/**
 * Mô hình nội dung của trang thông tin (/thong-tin/:slug): dữ liệu thuần, KHÔNG có JSX, nên dựng và kiểm được bằng test Node.
 * Giao diện ở `components/storefront/info/`. Mỗi trang do một hàm `build…Page(dữ liệu chủ shop)` dựng: trường chưa có dữ liệu thì
 * hàm trả `null` cho khối đó, rồi `section()` bỏ khối rỗng và `pruneSections()` bỏ mục không còn khối nào — không bao giờ có mục rỗng.
 */

/** Liên kết nội bộ (React Router). */
export interface InternalLink {
  text: string
  to: string
}

/** Liên kết `tel:` / `mailto:` (không mở tab mới). */
export interface ExternalLink {
  text: string
  href: string
}

/** Một đoạn chữ có thể chứa liên kết. */
export type Inline = string | InternalLink | ExternalLink
export type RichText = readonly Inline[]

export interface InfoStep {
  title: string
  content: RichText
}

/** Điểm đo trên hình áo (A/B/C khớp vị trí vẽ trong `SizeMeasureFigure`). */
export interface SizePoint {
  key: "A" | "B" | "C"
  title: string
  description: string
}

export type InfoBlock =
  | { type: "paragraph"; content: RichText }
  | { type: "bullets"; items: RichText[] }
  /** Danh sách đánh số 01, 02…: số tính theo vị trí nên ẩn một bước thì số vẫn liền nhau. */
  | { type: "steps"; items: InfoStep[] }
  /** `label`: nhãn vùng cuộn cho trình đọc màn hình. `scrollHint`: hiện "Vuốt ngang để xem thêm" ở điện thoại. */
  | { type: "table"; label: string; columns: string[]; rows: string[][]; scrollHint?: boolean }
  /** Khối ghi chú nổi bật ("Lưu ý", "Cam kết"). */
  | { type: "note"; title: string; content: RichText }
  | { type: "sizeFigure"; label: string; points: SizePoint[] }
  /** Nút liên kết nội bộ (vd. "Xem sản phẩm"). */
  | { type: "action"; label: string; to: string }

export interface InfoSection {
  /** Có thì là `h2` của mục; không có thì khối nằm thẳng dưới phần mở đầu. */
  heading?: string
  blocks: InfoBlock[]
}

/** Khối liên hệ cuối trang ("Cần hỗ trợ?" / "Liên hệ về quyền riêng tư"). */
export interface InfoSupport {
  title: string
  content: RichText
}

export interface InfoPage {
  slug: string
  title: string
  /** Ngày cập nhật nội dung, dạng YYYY-MM-DD, CỐ ĐỊNH (sửa nội dung thì sửa ngày). */
  updatedAt: string
  intro: string
  sections: InfoSection[]
  /** `null` khi không có kênh liên hệ nào: ẩn cả khối. */
  support: InfoSupport | null
}

type MaybeBlock = InfoBlock | null | false | undefined

/** Khối có gì để hiện không (bảng 0 dòng, danh sách 0 mục, đoạn chỉ có chuỗi rỗng đều là rỗng). */
export function isBlockEmpty(block: InfoBlock): boolean {
  switch (block.type) {
    case "paragraph":
    case "note":
      return !hasText(block.content)
    case "bullets":
      return block.items.filter(hasText).length === 0
    case "steps":
      return block.items.length === 0
    case "table":
      return block.rows.length === 0
    case "sizeFigure":
      return block.points.length === 0
    case "action":
      return false
  }
}

/** Dựng một mục: bỏ khối `null`/`false` và khối rỗng; danh sách bỏ dòng rỗng. */
export function section(heading: string | undefined, ...blocks: MaybeBlock[]): InfoSection {
  const kept = blocks
    .filter((block): block is InfoBlock => Boolean(block))
    .map((block) => (block.type === "bullets" ? { ...block, items: block.items.filter(hasText) } : block))
    .filter((block) => !isBlockEmpty(block))
  return heading ? { heading, blocks: kept } : { blocks: kept }
}

/** Bỏ mục không còn khối nào (không để lại tiêu đề trơ trọi). */
export function pruneSections(sections: InfoSection[]): InfoSection[] {
  return sections.filter((item) => item.blocks.length > 0)
}

function inlineText(item: Inline): string {
  return typeof item === "string" ? item : item.text
}

/** Có chữ thật (không chỉ khoảng trắng). */
export function hasText(content: RichText): boolean {
  return content.some((item) => inlineText(item).trim().length > 0)
}

/** Chuỗi thuần của một đoạn (dùng cho test và nhãn). */
export function plainText(content: RichText): string {
  return content.map(inlineText).join("")
}

/** Chuỗi cấu hình có giá trị thật không (`null`, rỗng, toàn khoảng trắng đều là không). */
export function filled(value: string | null | undefined): value is string {
  return typeof value === "string" && value.trim().length > 0
}

/** `tel:` chỉ giữ chữ số và dấu +, vd. "0901 234 567" → "tel:0901234567". */
export function telHref(phone: string): string {
  return `tel:${phone.replace(/[^\d+]/g, "")}`
}

/**
 * Các kênh liên hệ có dữ liệu (SĐT trước, email sau), dạng liên kết, nối bằng " hoặc ". Rỗng khi chưa có kênh nào.
 * `email` tách riêng để trang bảo mật dùng email quyền riêng tư.
 */
export function contactChannels(phone: string | null, email: string | null): Inline[] {
  const links: Inline[] = []
  if (filled(phone)) links.push({ text: phone.trim(), href: telHref(phone) })
  if (filled(email)) links.push({ text: email.trim(), href: `mailto:${email.trim()}` })
  return links.flatMap((link, index) => (index === 0 ? [link] : [" hoặc ", link]))
}

/** Khối "Cần hỗ trợ?" theo `STORE.contact`: chỉ hiện kênh có dữ liệu; không có kênh nào thì `null` (ẩn cả khối). */
export function supportFromContact(contact: Pick<StoreContact, "phone" | "email">): InfoSupport | null {
  const channels = contactChannels(contact.phone, contact.email)
  return channels.length > 0 ? { title: "Cần hỗ trợ?", content: ["Liên hệ ", ...channels, "."] } : null
}

/** "500.000₫" — cùng cách viết với thanh thông báo (`formatNumber` + "₫"). */
export function vndText(amount: number): string {
  return `${formatNumber(amount)}₫`
}
