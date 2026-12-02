import { ArrowUpRight, Clock, MapPin, Phone, type LucideIcon } from "lucide-react"
import type { ReactNode } from "react"
import { buttonVariants } from "@/components/ui/button"
import { telHref } from "@/lib/info-content/model"
import type { StoreLocation } from "@/lib/store-info"
import { cn } from "@/lib/utils"

const PHONE_LINK =
  "inline-flex min-h-control items-center underline decoration-ink decoration-1 underline-offset-4 transition-colors duration-(--motion-fast) ease-smooth hover:decoration-transparent"

/** Chỉ cho phép http/https: dữ liệu cấu hình sai thì không dựng liên kết thay vì dẫn tới `javascript:`. */
function isHttpUrl(value: string): boolean {
  return /^https?:\/\//i.test(value)
}

/** Một dòng của thẻ: biểu tượng trang trí + nội dung; `label` đọc cho trình đọc màn hình thay cho biểu tượng. */
function Detail({ icon: Icon, label, children }: { icon: LucideIcon; label: string; children: ReactNode }) {
  return (
    <li className="flex min-h-control items-center gap-3">
      <Icon aria-hidden="true" className="size-4 shrink-0 text-ink-muted" />
      <span className="min-w-0 wrap-anywhere">
        <span className="sr-only">{label}: </span>
        {children}
      </span>
    </li>
  )
}

/**
 * Thẻ một cửa hàng: tên (h2), địa chỉ, và chỉ những dòng có dữ liệu (điện thoại bấm gọi được, giờ mở cửa). "Xem bản đồ" là liên kết ngoài từ
 * `mapUrl` (mở tab mới), chỉ dựng khi là http/https; không tự sinh URL, không nhúng bản đồ. Điện thoại: nút rộng toàn dòng.
 */
function StoreEntry({ store }: { store: StoreLocation }) {
  return (
    <article className="flex min-w-0 flex-col items-start gap-4 rounded-card bg-surface-sunken/50 p-6 sm:p-8">
      <h2 className="text-h3 text-ink">{store.name}</h2>
      <ul className="flex w-full flex-col gap-1 text-body-sm text-ink">
        <Detail icon={MapPin} label="Địa chỉ">
          {store.address}
        </Detail>
        {store.phone ? (
          <Detail icon={Phone} label="Điện thoại">
            <a href={telHref(store.phone)} className={PHONE_LINK}>
              {store.phone}
            </a>
          </Detail>
        ) : null}
        {store.hours ? (
          <Detail icon={Clock} label="Giờ mở cửa">
            {store.hours}
          </Detail>
        ) : null}
      </ul>
      {store.mapUrl && isHttpUrl(store.mapUrl) ? (
        <a
          href={store.mapUrl}
          target="_blank"
          rel="noopener noreferrer"
          className={cn(buttonVariants({ variant: "secondary" }), "max-sm:w-full")}
        >
          Xem bản đồ
          <ArrowUpRight aria-hidden="true" />
          <span className="sr-only"> của {store.name} (mở tab mới)</span>
        </a>
      ) : null}
    </article>
  )
}

export { StoreEntry }
