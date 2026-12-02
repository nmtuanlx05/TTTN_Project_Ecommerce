import { Breadcrumbs } from "@/components/storefront/breadcrumbs"
import { PageEyebrow } from "@/components/storefront/info/page-eyebrow"
import { PageContainer } from "@/components/storefront/page-container"
import { StoreList } from "@/components/storefront/store-list"
import { useDocumentTitle } from "@/hooks/use-document-title"
import { STORE } from "@/lib/store-info"

/** /dia-chi: thẻ cửa hàng từ `STORE.stores` (lib/store-info.ts). Breadcrumb, nhãn "CỬA HÀNG", một `h1` duy nhất viết hoa như các trang khác. */
function StorefrontStoresPage() {
  useDocumentTitle("Địa chỉ")

  return (
    <PageContainer className="pt-6 pb-block lg:pt-10">
      <Breadcrumbs items={[{ label: "Trang chủ", to: "/" }, { label: "Địa chỉ" }]} subtle />
      <header className="mt-6 mb-8 flex flex-col gap-3 lg:mt-10">
        <PageEyebrow>Cửa hàng</PageEyebrow>
        <h1 className="text-h1 text-ink uppercase">Địa chỉ</h1>
      </header>
      <StoreList stores={STORE.stores} />
    </PageContainer>
  )
}

export default StorefrontStoresPage
