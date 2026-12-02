import { Link } from "react-router-dom"
import { buttonVariants } from "@/components/ui/button"
import type { InfoBlock as InfoBlockData } from "@/lib/info-content/model"
import { cn } from "@/lib/utils"
import { InfoNote } from "./info-note"
import { InfoRichText } from "./info-rich-text"
import { InfoSteps } from "./info-steps"
import { InfoTable } from "./info-table"
import { SizeMeasureFigure } from "./size-measure-figure"

/** Dựng một khối nội dung theo `type`. `nested`: khối nằm trong mục có `h2` (tiêu đề con của danh sách bước là `h3`). */
function InfoBlock({ block, nested }: { block: InfoBlockData; nested: boolean }) {
  switch (block.type) {
    case "paragraph":
      return (
        <p className="text-body text-ink-muted">
          <InfoRichText content={block.content} />
        </p>
      )
    case "bullets":
      return (
        <ul className="flex list-disc flex-col gap-2 pl-5 text-body text-ink-muted marker:text-ink-subtle">
          {block.items.map((item, index) => (
            <li key={index}>
              <InfoRichText content={item} />
            </li>
          ))}
        </ul>
      )
    case "steps":
      return <InfoSteps items={block.items} titleAs={nested ? "h3" : "h2"} />
    case "table":
      return <InfoTable label={block.label} columns={block.columns} rows={block.rows} scrollHint={block.scrollHint} />
    case "note":
      return <InfoNote title={block.title} content={block.content} />
    case "sizeFigure":
      return <SizeMeasureFigure label={block.label} points={block.points} />
    case "action":
      // Nút đủ vùng bấm 44px (`h-control`); điện thoại rộng toàn dòng.
      return (
        <Link to={block.to} className={cn(buttonVariants({ variant: "secondary" }), "self-start max-sm:w-full")}>
          {block.label}
        </Link>
      )
  }
}

export { InfoBlock }
