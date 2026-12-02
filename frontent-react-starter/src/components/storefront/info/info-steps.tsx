import type { InfoStep } from "@/lib/info-content/model"
import { InfoRichText } from "./info-rich-text"

/**
 * Danh sách đánh số 01, 02… (số tính theo vị trí, nên ẩn một bước thì số vẫn liền nhau). Cùng bố cục ở mọi khổ: số nhỏ bên trái
 * (`grid-cols-[2.5rem_1fr]`), nội dung bên phải, các bước ngăn bằng đường kẻ. Số chỉ để nhìn (`aria-hidden`); trình đọc màn hình đọc thứ tự của `ol`.
 * `titleAs`: `h3` khi mục cha có `h2`, `h2` khi danh sách nằm thẳng dưới phần mở đầu (giữ đúng thứ bậc tiêu đề).
 */
function InfoSteps({ items, titleAs: Title }: { items: InfoStep[]; titleAs: "h2" | "h3" }) {
  return (
    <ol className="flex flex-col border-y border-border-subtle">
      {items.map((item, index) => (
        <li
          key={item.title}
          className="grid grid-cols-[2.5rem_1fr] gap-x-4 border-t border-border-subtle py-5 first:border-t-0"
        >
          <span aria-hidden="true" className="pt-0.5 font-mono text-caption text-ink-muted">
            {String(index + 1).padStart(2, "0")}
          </span>
          <div className="flex min-w-0 flex-col gap-1">
            <Title className="text-body font-semibold text-ink">{item.title}</Title>
            <p className="text-body-sm text-ink-muted">
              <InfoRichText content={item.content} />
            </p>
          </div>
        </li>
      ))}
    </ol>
  )
}

export { InfoSteps }
