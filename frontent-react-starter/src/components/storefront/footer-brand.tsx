import { BrandLogo } from "@/components/shared/brand-logo"
import { contactChannels, filled, type ExternalLink } from "@/lib/info-content/model"
import { STORE, type StoreContact } from "@/lib/store-info"
import { cn } from "@/lib/utils"
import { FOOTER_LINK } from "./footer-link-styles"

/**
 * Cột đầu của chân trang: tên, mô tả, thông tin liên hệ (`STORE.contact`, điền ở `lib/store-info.ts`). Địa chỉ và giờ là chữ; SĐT và email là
 * liên kết `tel:` / `mailto:` cao tối thiểu 44px. Trường rỗng thì ẩn dòng; không có trường nào thì ẩn hẳn khối liên hệ (không có chữ chờ).
 */
function FooterBrand({ contact = STORE.contact }: { contact?: StoreContact }) {
  const links = contactChannels(contact.phone, contact.email).filter(
    (item): item is ExternalLink => typeof item !== "string" && "href" in item,
  )
  const address = filled(contact.address) ? contact.address : null
  const hours = filled(contact.hours) ? contact.hours : null

  return (
    <div className="flex flex-col gap-stack">
      <BrandLogo />
      <p className="max-w-xs text-body-sm text-ink-muted">{STORE.footer.description}</p>
      {address || hours || links.length > 0 ? (
        <address className="flex max-w-xs flex-col items-start not-italic">
          {address ? <p className="text-body-sm text-ink-muted">{address}</p> : null}
          {links.map((link) => (
            <a key={link.href} href={link.href} className={cn(FOOTER_LINK, "wrap-anywhere")}>
              {link.text}
            </a>
          ))}
          {hours ? <p className="text-body-sm text-ink-muted">{hours}</p> : null}
        </address>
      ) : null}
    </div>
  )
}

export { FooterBrand }
