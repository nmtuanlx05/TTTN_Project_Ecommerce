import { useId } from "react"
import { Breadcrumbs } from "@/components/storefront/breadcrumbs"
import { InfoBlock } from "@/components/storefront/info/info-block"
import { InfoSupport } from "@/components/storefront/info/info-support"
import { PageEyebrow } from "@/components/storefront/info/page-eyebrow"
import { PageContainer } from "@/components/storefront/page-container"
import type { InfoSection } from "@/lib/info-content/model"
import type { InfoPage } from "@/lib/info-pages"
import { formatYmd } from "@/lib/ymd"

function InfoPageSection({ section }: { section: InfoSection }) {
  const headingId = useId()
  const blocks = (
    <div className="flex flex-col gap-stack">
      {section.blocks.map((block, index) => (
        <InfoBlock key={index} block={block} nested={Boolean(section.heading)} />
      ))}
    </div>
  )

  if (!section.heading) return blocks
  return (
    <section aria-labelledby={headingId} className="flex flex-col gap-stack">
      <h2 id={headingId} className="text-h3 text-ink">
        {section.heading}
      </h2>
      {blocks}
    </section>
  )
}

/**
 * Nội dung một trang thông tin (chính sách, hướng dẫn): breadcrumb, nhãn "THÔNG TIN", đúng một `h1` viết hoa, ngày cập nhật cố định,
 * đoạn mở đầu, các mục rồi khối liên hệ (chỉ khi có kênh liên hệ). Cột chữ hẹp (`max-w-2xl`) căn giữa trong `PageContainer`; ở điện thoại là
 * một cột theo lề `px-gutter`. Mục và khối rỗng đã bị bỏ từ lúc dựng dữ liệu (`lib/info-content/`), nên ở đây không còn nhánh "chưa có nội dung".
 */
function InfoPageContent({ page }: { page: InfoPage }) {
  return (
    <PageContainer className="pt-6 pb-block lg:pt-10">
      <div className="mx-auto flex w-full max-w-2xl min-w-0 flex-col">
        <Breadcrumbs items={[{ label: "Trang chủ", to: "/" }, { label: page.title }]} subtle />
        <header className="mt-6 flex flex-col gap-3 lg:mt-10">
          <PageEyebrow>Thông tin</PageEyebrow>
          <h1 className="text-h1 text-balance text-ink uppercase">{page.title}</h1>
          <p className="text-caption text-ink-muted">
            Cập nhật lần cuối: <time dateTime={page.updatedAt}>{formatYmd(page.updatedAt)}</time>
          </p>
        </header>
        <p className="mt-8 text-body text-ink-muted">{page.intro}</p>
        <div className="mt-10 flex flex-col gap-12">
          {page.sections.map((section, index) => (
            <InfoPageSection key={section.heading ?? index} section={section} />
          ))}
        </div>
        {page.support ? (
          <div className="mt-16">
            <InfoSupport support={page.support} />
          </div>
        ) : null}
      </div>
    </PageContainer>
  )
}

export { InfoPageContent }
