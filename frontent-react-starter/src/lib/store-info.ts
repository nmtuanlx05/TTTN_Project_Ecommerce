import { ACCOUNT_ORDERS_PATH } from "@/lib/account-paths"
import { formatNumber } from "@/lib/format"
import type { InfoPageSlug } from "@/lib/info-pages"

/**
 * Mức đơn hàng (VND, theo `subtotal`) được miễn phí vận chuyển. Một nguồn duy nhất cho thanh thông báo và dải tiến trình ở giỏ hàng.
 * Backend tính phí theo cùng quy tắc (`tạm tính >= ngưỡng` thì miễn phí). Đây là BẢN SAO TAY của `FREE_SHIPPING_THRESHOLD` ở
 * `backend-nestjst-starter/src/orders/orders.constants.ts`; đổi một bên thì đổi cả bên kia.
 */
export const FREE_SHIPPING_THRESHOLD = 500_000

/**
 * Phí vận chuyển (VND) cho đơn có tạm tính dưới `FREE_SHIPPING_THRESHOLD`, như nhau ở mọi tỉnh thành. Chỉ dùng để VIẾT chính sách
 * (trang /thong-tin/van-chuyen); số tiền ở bước thanh toán luôn lấy từ backend (`POST /orders/preview`).
 * PHẢI KHỚP backend `backend-nestjst-starter/src/orders/orders.constants.ts` (`SHIPPING_FEE`); đổi một bên thì đổi cả bên kia.
 */
export const SHIPPING_FEE = 30_000

/** Số ngày khách được yêu cầu đổi trả, tính từ ngày nhận hàng (chủ shop đã xác nhận 30 ngày). Đổi trả xử lý thủ công qua liên hệ. */
export const RETURN_WINDOW_DAYS = 30

/** Các thông điệp của thanh chạy chữ, dựng từ ngưỡng miễn phí và số ngày đổi trả (không gõ số vào câu). */
export function buildAnnouncements(freeThreshold: number, returnWindowDays: number): string[] {
  return [
    `MIỄN PHÍ VẬN CHUYỂN CHO ĐƠN HÀNG TỪ ${formatNumber(freeThreshold)}₫`,
    `ĐỔI TRẢ TRONG ${returnWindowDays} NGÀY`,
  ]
}

/**
 * Nội dung cửa hàng: MỘT file duy nhất. Header, footer, tiêu đề tab, logo chữ đều đọc từ đây,
 * không viết lại tên hay khẩu hiệu ở nơi khác. Nội dung riêng của trang chủ (slide hero, khối, cam kết, đường dẫn ảnh) ở `lib/home-content.ts`.
 *
 * DỮ LIỆU CHỦ SHOP ĐIỀN nằm ở file này (`STORE.contact`, `STORE.stores`, `STORE.policies`) và bảng size ở `lib/size-chart.ts`.
 * Quy tắc: chưa có dữ liệu thật thì để `null` / `[]` / `false` — câu hoặc mục tương ứng trên website TỰ ẨN, không bao giờ bịa hay để chữ chờ.
 */

export interface StoreContact {
  email: string | null
  phone: string | null
  address: string | null
  /** Giờ làm việc, vd. "8:00 – 21:00 hằng ngày". */
  hours: string | null
}

/**
 * Mục điều hướng của header và ngăn kéo, theo thứ tự hiển thị. Hoặc là liên kết thường (`href`), hoặc gắn với một danh mục
 * bằng `categorySlug`: mục danh mục chỉ hiện khi slug đó có trong cây danh mục (không tạo liên kết chết), nhãn luôn lấy từ `label`.
 */
export type StoreNavItem = { label: string; href: string } | { label: string; categorySlug: string }

/** Một cửa hàng ở trang /dia-chi. Không bịa dữ liệu: chưa có thì để thiếu hoặc để mảng `stores` rỗng. */
export interface StoreLocation {
  name: string
  address: string
  phone?: string
  /** Giờ làm việc, vd. "8:00 – 21:00 hằng ngày". */
  hours?: string
  /** Liên kết bản đồ (http/https), vd. đường dẫn chia sẻ của Google Maps. */
  mapUrl?: string
}

/** Liên kết "Trang chủ" đứng đầu cột đường dẫn nhanh (header không có mục này vì logo đã về trang chủ). */
interface StoreFooterLink {
  label: string
  href: string
}

/** Liên kết nhỏ ở dòng cuối chân trang: nhãn riêng, trỏ tới một trang thông tin. */
interface StoreLegalLink {
  label: string
  slug: InfoPageSlug
}

/** Nội dung chân trang. Các cột đường dẫn nhanh lấy từ `navItems`; cột chính sách lấy tiêu đề từ `lib/info-pages.ts`. */
interface StoreFooter {
  /** NỘI DUNG MẪU, chờ xác nhận — có cam kết về chất liệu và form (xem bảng cam kết ở docs/storefront-design.md mục 13). */
  description: string
  quickLinksTitle: string
  quickLinksLead: StoreFooterLink
  /** Liên kết "Đơn hàng của tôi", đứng ĐẦU cột chính sách. */
  ordersLink: StoreFooterLink
  policiesTitle: string
  /** Slug các trang chính sách ở cột 3, theo thứ tự hiển thị. */
  policySlugs: InfoPageSlug[]
  legalLinks: StoreLegalLink[]
}

/**
 * Thẻ "Thành viên mới" ở chân trang (chỉ khách chưa đăng nhập). Câu ưu đãi là BẢN CHÉP TAY của voucher `MONO10`
 * (`backend-nestjst-starter/prisma/seed.ts`: giảm 10%, tối đa 100.000₫, tiền hàng từ 300.000₫, hết 30/06/2027; thư chào mừng gửi mã này).
 * Mã dùng được nhiều lần nên KHÔNG viết "đơn đầu tiên". Mã chỉ có khi đã seed hoặc Admin tạo; Admin sửa, tắt hoặc mã hết hạn thì
 * sửa câu ở đây hoặc đặt `STORE.memberOffer = null`.
 */
export interface StoreMemberOffer {
  title: string
  description: string
  ctaLabel: string
}

/** Một dòng thời gian giao dự kiến, vd. `{ area: "Nội thành Hà Nội", time: "1–2 ngày" }`. */
export interface DeliveryTime {
  area: string
  time: string
}

/**
 * Tham số các trang chính sách (/thong-tin/*). CHỦ SHOP ĐIỀN; để `null` / `[]` / `false` thì câu hoặc mục tương ứng ẩn.
 * Mỗi chuỗi là MỘT câu hoàn chỉnh (viết hoa đầu câu, có dấu chấm), hiện nguyên văn.
 */
export interface StorePolicies {
  returns: {
    /** Bước "Điều kiện sản phẩm", vd. "Sản phẩm còn nguyên tem mác, chưa giặt, chưa qua sử dụng." */
    productConditions: string | null
    /** Bước "Chi phí vận chuyển đổi trả", vd. "Cửa hàng chịu phí khi sản phẩm lỗi; các trường hợp khác khách chịu phí." */
    shippingCostBearer: string | null
    /** Mục "Các trường hợp không áp dụng", mỗi phần tử một dòng. */
    exclusions: string[]
  }
  shipping: {
    /** Mục "Khu vực giao hàng", vd. "Toàn quốc." */
    deliveryArea: string | null
    /** Bảng "Thời gian giao hàng dự kiến". */
    deliveryTimes: DeliveryTime[]
    /** Tên đơn vị vận chuyển; hiện ở trang bảo mật (mục "Bên nhận dữ liệu để vận hành"). */
    carrierName: string | null
  }
  privacy: {
    /** `true` khi chủ shop XÁC NHẬN không bán dữ liệu cá nhân: hiện khối "Chúng tôi không bán dữ liệu cá nhân của bạn." */
    noSaleConfirmed: boolean
    /** Câu về xóa dữ liệu ở mục "Quyền của bạn". Hệ thống CHƯA có cơ chế xóa: chỉ điền khi cửa hàng thật sự làm được. */
    deletionPolicy: string | null
    /** Mục "Thời gian lưu trữ", vd. "Dữ liệu đơn hàng được lưu 5 năm để phục vụ đối soát." */
    retentionPeriod: string | null
    /** Email nhận yêu cầu về dữ liệu cá nhân; để `null` thì dùng `contact.email`. */
    email: string | null
  }
}

interface StoreInfo {
  name: string
  /** NỘI DUNG MẪU, dùng tạm — chờ chủ cửa hàng xác nhận. */
  tagline: string
  /** Thanh thông báo chạy chữ phía trên header; mỗi phần tử là một thông điệp. Dựng bằng `buildAnnouncements` từ các hằng số. */
  announcements: string[]
  footer: StoreFooter
  /** `null` thì ẩn thẻ (xem `StoreMemberOffer`). */
  memberOffer: StoreMemberOffer | null
  /** Thứ tự và nội dung thanh điều hướng (header từ `xl`, ngăn kéo dưới `xl`). */
  navItems: StoreNavItem[]
  /** Danh sách cửa hàng cho trang /dia-chi. CHỦ SHOP ĐIỀN; để rỗng thì trang hiện trạng thái rỗng. */
  stores: StoreLocation[]
  /** Liên hệ ở chân trang và các trang chính sách. CHỦ SHOP ĐIỀN; trường `null` thì ẩn, cả bốn `null` thì ẩn khối liên hệ. */
  contact: StoreContact
  /** Tham số trang chính sách. CHỦ SHOP ĐIỀN (xem `StorePolicies`). */
  policies: StorePolicies
}

export const STORE: StoreInfo = {
  name: "MONO STUDIO",
  tagline: "Thời trang tối giản cho mọi ngày",
  announcements: buildAnnouncements(FREE_SHIPPING_THRESHOLD, RETURN_WINDOW_DAYS),
  footer: {
    description: "Thời trang tối giản cho mọi ngày. Chất liệu thoáng mát, form chuẩn, dễ phối.",
    quickLinksTitle: "Đường dẫn nhanh",
    quickLinksLead: { label: "Trang chủ", href: "/" },
    ordersLink: { label: "Đơn hàng của tôi", href: ACCOUNT_ORDERS_PATH },
    policiesTitle: "Chính sách khách hàng",
    policySlugs: ["doi-tra", "van-chuyen", "huong-dan-chon-size", "bao-mat"],
    legalLinks: [{ label: "Bảo mật", slug: "bao-mat" }],
  },
  memberOffer: {
    title: "Thành viên mới",
    description: "Tạo tài khoản để nhận mã giảm 10% (tối đa 100.000₫) cho đơn từ 300.000₫.",
    ctaLabel: "TẠO TÀI KHOẢN",
  },
  // Slug "phu-kien" và "qua-tang" là slug mà backend sẽ sinh từ tên danh mục; mục chỉ hiện khi danh mục đó có trong GET /categories.
  navItems: [
    { label: "Tất cả sản phẩm", href: "/products" },
    { label: "Áo", categorySlug: "ao" },
    { label: "Quần", categorySlug: "quan" },
    { label: "Phụ kiện", categorySlug: "phu-kien" },
    { label: "Quà tặng", categorySlug: "qua-tang" },
    { label: "Địa chỉ", href: "/dia-chi" },
  ],
  // Dữ liệu do chủ shop cung cấp, chép nguyên văn.
  stores: [
    {
      name: "MONO STUDIO",
      address: "so nha 5a 236/17/18 Khuong Dinh, Phuong Ha Dinh , Ha Noi",
      phone: "0963688918",
      hours: "08:00 - 21:00",
      mapUrl: "https://maps.app.goo.gl/mzN5SCgdzmdWyCvF8",
    },
  ],
  contact: {
    phone: "0963688918",
    email: "manhtuanlx2005@gmail.com",
    address: "so nha 5a 236/17/18 Khuong Dinh, Phuong Ha Dinh , Ha Noi",
    hours: "08:00 - 21:00, hằng ngày",
  },
  // CHỦ SHOP ĐIỀN. Chưa có thì giữ null / [] / false: mục tương ứng tự ẩn.
  policies: {
    returns: { productConditions: null, shippingCostBearer: null, exclusions: [] },
    shipping: { deliveryArea: null, deliveryTimes: [], carrierName: null },
    privacy: { noSaleConfirmed: false, deletionPolicy: null, retentionPeriod: null, email: null },
  },
}
