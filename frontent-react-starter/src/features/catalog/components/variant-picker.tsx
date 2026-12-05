import { useId } from "react"
import { ArrowUpRight } from "lucide-react"
import { Link } from "react-router-dom"
import { infoPageHref } from "@/lib/info-pages"
import { cn } from "@/lib/utils"
import { hasSize } from "@/lib/variant-label"
import type { CatalogVariant } from "../types"
import {
  colorHexOf,
  describeInStockOption,
  describeOption,
  optionValues,
  selectInStockOption,
  selectOption,
  type Axis,
  type VariantChoice,
} from "../variant-options"
import { OptionChipGroup } from "./option-chip-group"

const AXES: ReadonlyArray<{ axis: Axis; label: string }> = [
  { axis: "color", label: "Màu sắc" },
  { axis: "size", label: "Kích thước" },
]

/**
 * Hai nhóm chọn: màu (chấm màu theo `colorHex` của biến thể; chưa có mã thì nút chữ) rồi size (pill). Nhãn nhóm ghi kèm giá trị đang chọn.
 * `inStockOnly` (hộp thoại "Thêm nhanh"): giá trị hết hàng bị mờ và không chọn được, lựa chọn luôn rơi vào biến thể còn hàng.
 * `compact` (vùng chọn trong thẻ của ngăn kéo yêu thích, ~12rem): khoảng cách nhỏ hơn, bỏ link hướng dẫn size và bỏ nhóm chỉ có MỘT giá trị (vd. sản phẩm một màu), lựa chọn vẫn đầy đủ.
 * Mọi biến thể đều size `FREE` (không phân size, `lib/variant-label.ts`): bỏ cả nhóm "Kích thước" cùng link hướng dẫn.
 * Link "Hướng dẫn chọn size" mở trang /thong-tin/huong-dan-chon-size ở TAB MỚI: khách không mất size/màu đang chọn (state của `PurchasePanel`)
 * và hộp thoại "Thêm nhanh" không bị đóng. Có chữ ẩn "(mở tab mới)" cho trình đọc màn hình.
 */
function VariantPicker({
  variants,
  choice,
  onChange,
  inStockOnly = false,
  compact = false,
}: {
  variants: CatalogVariant[]
  choice: VariantChoice
  onChange: (choice: VariantChoice) => void
  inStockOnly?: boolean
  compact?: boolean
}) {
  const id = useId()
  const axes = AXES.filter(({ axis }) => {
    const values = optionValues(variants, axis)
    if (axis === "size" && !values.some(hasSize)) return false
    return !compact || values.length > 1
  })

  return (
    <div className={cn("flex flex-col", compact ? "gap-4" : "gap-6")}>
      {axes.map(({ axis, label }) => (
        <div key={axis} className="flex flex-col gap-1">
          <div className="flex items-center justify-between gap-inline">
            <p id={`${id}-${axis}`} className="text-overline uppercase text-ink">
              {label} <span className="ml-1 font-normal normal-case text-ink-muted">{choice[axis]}</span>
            </p>
            {axis === "size" && !compact ? (
              <Link
                to={infoPageHref("huong-dan-chon-size")}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex min-h-control items-center gap-1 text-caption text-ink-muted underline underline-offset-4 transition-colors duration-(--motion-fast) ease-smooth hover:text-ink"
              >
                Hướng dẫn chọn size
                <ArrowUpRight aria-hidden="true" className="size-3.5" />
                <span className="sr-only"> (mở tab mới)</span>
              </Link>
            ) : null}
          </div>
          <OptionChipGroup
            labelId={`${id}-${axis}`}
            variant={axis === "color" ? "swatch" : "pill"}
            selected={choice[axis]}
            options={optionValues(variants, axis).map((value) => ({
              value,
              ...(inStockOnly
                ? describeInStockOption(variants, axis, value)
                : describeOption(variants, choice, axis, value)),
              swatch: axis === "color" ? colorHexOf(variants, value) : undefined,
            }))}
            onSelect={(value) =>
              onChange((inStockOnly ? selectInStockOption : selectOption)(variants, choice, axis, value))
            }
          />
        </div>
      ))}
    </div>
  )
}

export { VariantPicker }
