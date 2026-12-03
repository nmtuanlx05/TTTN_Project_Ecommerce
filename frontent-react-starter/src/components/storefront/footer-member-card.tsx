import { useId } from "react"
import { ArrowRight } from "lucide-react"
import { Link } from "react-router-dom"
import { buttonVariants } from "@/components/ui/button"
import { STORE, type StoreMemberOffer } from "@/lib/store-info"
import { cn } from "@/lib/utils"

/**
 * Khối "Thành viên mới" ở cột cuối chân trang: một câu ưu đãi và nút tới trang đăng ký. Không có khung hay nền riêng, nằm trên nền
 * chân trang như các cột khác. `offer = null` thì ẩn cả khối.
 */
function FooterMemberCard({ offer = STORE.memberOffer }: { offer?: StoreMemberOffer | null }) {
  const titleId = useId()
  if (!offer) return null

  return (
    <section aria-labelledby={titleId} className="flex flex-col items-start gap-stack">
      <h2 id={titleId} className="text-overline text-ink uppercase">
        {offer.title}
      </h2>
      <p className="max-w-sm text-body-sm text-ink-muted">{offer.description}</p>
      <Link to="/register" className={cn(buttonVariants(), "press")}>
        {offer.ctaLabel}
        <ArrowRight aria-hidden="true" />
      </Link>
    </section>
  )
}

export { FooterMemberCard }
