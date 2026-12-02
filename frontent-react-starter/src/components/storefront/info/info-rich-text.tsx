import { Fragment } from "react"
import { Link } from "react-router-dom"
import type { RichText } from "@/lib/info-content/model"

/** Liên kết nằm trong câu: gạch chân sẵn, chữ đậm màu hơn câu; chữ dài (email) được xuống dòng thay vì tràn ngang. */
const INLINE_LINK =
  "wrap-anywhere text-ink underline decoration-1 underline-offset-4 transition-colors duration-(--motion-fast) ease-smooth hover:decoration-transparent"

/** Dựng một đoạn `RichText`: chuỗi giữ nguyên, `{ to }` là liên kết nội bộ, `{ href }` là `tel:`/`mailto:`. */
function InfoRichText({ content }: { content: RichText }) {
  return content.map((item, index) => {
    if (typeof item === "string") return <Fragment key={index}>{item}</Fragment>
    if ("to" in item) {
      return (
        <Link key={index} to={item.to} className={INLINE_LINK}>
          {item.text}
        </Link>
      )
    }
    return (
      <a key={index} href={item.href} className={INLINE_LINK}>
        {item.text}
      </a>
    )
  })
}

export { InfoRichText }
