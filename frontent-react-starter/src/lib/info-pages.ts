import { buildPrivacyPage } from "@/lib/info-content/privacy"
import { buildReturnsPage } from "@/lib/info-content/returns"
import { buildShippingPage } from "@/lib/info-content/shipping"
import { buildSizeGuidePage } from "@/lib/info-content/size-guide"
import type { InfoPage } from "@/lib/info-content/model"
import { SIZE_CHART } from "@/lib/size-chart"
import { FREE_SHIPPING_THRESHOLD, RETURN_WINDOW_DAYS, SHIPPING_FEE, STORE } from "@/lib/store-info"

export type { InfoPage } from "@/lib/info-content/model"

/**
 * Các trang thông tin (/thong-tin/:slug). Nội dung dựng từ dữ liệu chủ shop (`STORE`, `SIZE_CHART`) bằng các hàm ở `lib/info-content/`:
 * trường chưa có dữ liệu thì mục tương ứng TỰ ẨN. Slug không có trong danh sách là 404.
 * Thêm trang mới: thêm slug vào `INFO_PAGE_SLUGS` rồi TypeScript buộc khai báo nội dung ở `INFO_PAGES`.
 */
export const INFO_PAGE_SLUGS = ["doi-tra", "van-chuyen", "huong-dan-chon-size", "bao-mat"] as const

export type InfoPageSlug = (typeof INFO_PAGE_SLUGS)[number]

export const INFO_PAGES: Record<InfoPageSlug, InfoPage> = {
  "doi-tra": buildReturnsPage({
    windowDays: RETURN_WINDOW_DAYS,
    returns: STORE.policies.returns,
    contact: STORE.contact,
  }),
  "van-chuyen": buildShippingPage({
    fee: SHIPPING_FEE,
    freeThreshold: FREE_SHIPPING_THRESHOLD,
    shipping: STORE.policies.shipping,
    contact: STORE.contact,
  }),
  "huong-dan-chon-size": buildSizeGuidePage({ chart: SIZE_CHART, contact: STORE.contact }),
  "bao-mat": buildPrivacyPage({
    privacy: STORE.policies.privacy,
    carrierName: STORE.policies.shipping.carrierName,
    contact: STORE.contact,
  }),
}

function isInfoPageSlug(slug: string | undefined): slug is InfoPageSlug {
  return (INFO_PAGE_SLUGS as readonly string[]).includes(slug ?? "")
}

/** Tra trang theo slug trên URL; slug lạ trả `null` (trang hiện 404 trong khung). */
export function findInfoPage(slug: string | undefined): InfoPage | null {
  return isInfoPageSlug(slug) ? INFO_PAGES[slug] : null
}

/** Đường dẫn tới một trang thông tin. Nhận slug đã khai báo nên không tạo được liên kết chết. */
export function infoPageHref(slug: InfoPageSlug): string {
  return `/thong-tin/${slug}`
}

/** Tiêu đề trang theo slug (dùng cho nhãn liên kết ở chân trang). */
export function infoPageTitle(slug: InfoPageSlug): string {
  return INFO_PAGES[slug].title
}
