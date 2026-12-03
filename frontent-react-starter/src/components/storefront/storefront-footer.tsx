import { infoPageHref, infoPageTitle } from "@/lib/info-pages"
import type { NavItem } from "@/lib/nav-items"
import { STORE } from "@/lib/store-info"
import { cn } from "@/lib/utils"
import { FooterBottomBar } from "./footer-bottom-bar"
import { FooterBrand } from "./footer-brand"
import { FooterLinkColumn } from "./footer-link-column"
import { FooterMemberCard } from "./footer-member-card"

/**
 * Chân trang: giới thiệu + liên hệ, đường dẫn nhanh, chính sách khách hàng, thẻ "Thành viên mới"; dưới cùng là dòng bản quyền.
 * Dưới 768px xếp dọc, từ 768px hai cột, từ 1024px bốn cột (cột đầu và cuối rộng hơn), ba cột khi không có thẻ. Nền tối cố định nhờ class `dark`
 * (vùng tối cố định: dùng bộ token tối trong phạm vi chân trang, không thêm token mới). `soft-ui`: nút trong thẻ bo theo `control`, đảo màu khi hover.
 *
 * `quickLinks` là các mục điều hướng đã đối chiếu với cây danh mục (cùng nguồn với header, nên mục danh mục chỉ hiện khi danh mục
 * tồn tại). `showMemberOffer` do nơi dựng khung quyết định theo phiên (chỉ khách chưa đăng nhập; components/ không đọc phiên).
 */
function StorefrontFooter({ quickLinks = [], showMemberOffer }: { quickLinks?: NavItem[]; showMemberOffer: boolean }) {
  const { footer, memberOffer } = STORE
  const showCard = showMemberOffer && memberOffer !== null
  const quickLinkItems = [footer.quickLinksLead, ...quickLinks.map(({ label, href }) => ({ label, href }))]
  const policyLinks = [
    footer.ordersLink,
    ...footer.policySlugs.map((slug) => ({ label: infoPageTitle(slug), href: infoPageHref(slug) })),
  ]

  return (
    <footer className="dark soft-ui border-t border-border-strong bg-surface-sunken text-ink">
      <div className="mx-auto w-full max-w-7xl px-gutter pt-12 pb-8 lg:pt-16">
        <div
          className={cn(
            "grid gap-10 md:grid-cols-2",
            showCard ? "lg:grid-cols-[5fr_4fr_4fr_5fr]" : "lg:grid-cols-[5fr_4fr_4fr]",
          )}
        >
          <FooterBrand />
          <FooterLinkColumn title={footer.quickLinksTitle} links={quickLinkItems} />
          <FooterLinkColumn title={footer.policiesTitle} links={policyLinks} />
          {showCard ? <FooterMemberCard offer={memberOffer} /> : null}
        </div>
        <FooterBottomBar />
      </div>
    </footer>
  )
}

export { StorefrontFooter }
