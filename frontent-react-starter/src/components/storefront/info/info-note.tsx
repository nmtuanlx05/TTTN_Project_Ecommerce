import type { RichText } from "@/lib/info-content/model"
import { InfoRichText } from "./info-rich-text"

/** Khối ghi chú nổi bật ("Lưu ý", "Cam kết"): rộng toàn cột chữ, nền sậm một bậc, nhãn serif nghiêng như thiết kế. */
function InfoNote({ title, content }: { title: string; content: RichText }) {
  return (
    <div role="note" className="flex w-full flex-col gap-1 rounded-card bg-surface-sunken p-5">
      <p className="font-serif text-body-sm text-ink-muted italic">{title}</p>
      <p className="text-body-sm text-ink">
        <InfoRichText content={content} />
      </p>
    </div>
  )
}

export { InfoNote }
