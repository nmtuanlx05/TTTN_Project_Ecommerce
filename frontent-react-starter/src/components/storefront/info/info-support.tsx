import { useId } from "react"
import type { InfoSupport as InfoSupportData } from "@/lib/info-content/model"
import { InfoRichText } from "./info-rich-text"

/** Khối liên hệ cuối trang ("Cần hỗ trợ?"): rộng toàn cột chữ, ngăn với nội dung bằng đường kẻ. Chỉ dựng khi có ít nhất một kênh liên hệ. */
function InfoSupport({ support }: { support: InfoSupportData }) {
  const titleId = useId()

  return (
    <section aria-labelledby={titleId} className="flex w-full flex-col gap-2 border-t border-border-subtle pt-8">
      <h2 id={titleId} className="text-body font-semibold text-ink">
        {support.title}
      </h2>
      <p className="text-body-sm text-ink-muted">
        <InfoRichText content={support.content} />
      </p>
    </section>
  )
}

export { InfoSupport }
