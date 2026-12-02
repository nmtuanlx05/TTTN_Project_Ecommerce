import type { ReactNode } from "react"

/** Nhãn nhỏ phía trên `h1` của trang thông tin và trang Địa chỉ: gạch ngắn + chữ in hoa ("—— THÔNG TIN"). */
function PageEyebrow({ children }: { children: ReactNode }) {
  return (
    <p className="flex items-center gap-3 text-overline text-ink-muted uppercase">
      <span aria-hidden="true" className="h-px w-6 shrink-0 bg-current" />
      {children}
    </p>
  )
}

export { PageEyebrow }
