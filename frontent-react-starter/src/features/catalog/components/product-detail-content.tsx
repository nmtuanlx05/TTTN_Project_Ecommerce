import { useState } from "react"
import { useCategoryTree } from "@/hooks/use-category-tree"
import { useDocumentTitle } from "@/hooks/use-document-title"
import { Breadcrumbs, type BreadcrumbItem } from "@/components/storefront/breadcrumbs"
import { categoryTrail } from "@/lib/category-tree"
import { useCatalogProduct } from "../queries"
import { CatalogError } from "./catalog-states"
import { ProductDetailSkeleton } from "./product-detail-skeleton"
import { ProductGallery } from "./product-gallery"
import { ProductNotFound } from "./product-not-found"
import { ProductInfoCard } from "./product-info-card"
import { galleryImages } from "../gallery-images"
import type { AddToCartInput } from "./purchase-panel"
import { RelatedProducts } from "./related-products"
import { PageContainer } from "@/components/storefront/page-container"

/**
 * Trang /products/:slug. Breadcrumb dựng chuỗi danh mục cha từ cây danh mục; cây chưa có/lỗi thì dùng danh mục của chính
 * sản phẩm. 404 (không tồn tại, ẩn, hết biến thể bán) hiện trang thân thiện; lỗi khác hiện "Thử lại". Cột ảnh/thẻ thông tin
 * chia 6/6 từ `md`, 7/5 từ `lg`; dưới `md` xếp dọc (ảnh rồi thẻ). Từ `lg` ô lưới bọc thẻ `self-start` và `sticky top-(--sticky-top)`: thẻ theo
 * cuộn dưới header và dừng ở mép dưới cột ảnh (ô lưới cao bằng hàng). Không lớp cha nào được đặt `overflow` (sẽ làm hỏng sticky); xem `ProductInfoCard`
 * cho phần cuộn bên trong khi cửa sổ thấp.
 */
function ProductDetailContent({
  slug,
  onAddToCart,
  addingToCart = false,
}: {
  slug: string
  onAddToCart: (input: AddToCartInput) => void
  /** Đang gửi yêu cầu thêm vào giỏ: khóa nút thêm. */
  addingToCart?: boolean
}) {
  const query = useCatalogProduct(slug)
  const { tree } = useCategoryTree()
  // Ô dính đáy màn hình ở cuối trang: nơi `PurchasePanel` portal thanh mua (di động) vào.
  const [barSlot, setBarSlot] = useState<HTMLElement | null>(null)
  const product = query.data

  useDocumentTitle(product ? product.name : query.isError ? "Không tìm thấy sản phẩm" : null)

  let body
  if (product) {
    const trail = tree ? categoryTrail(tree, product.category.id) : []
    const crumbs: BreadcrumbItem[] = [
      { label: "Trang chủ", to: "/" },
      ...(trail.length > 0 ? trail : [product.category]).map((node) => ({
        label: node.name,
        to: `/products?category=${encodeURIComponent(node.slug)}`,
      })),
      { label: product.name },
    ]
    body = (
      <>
        <Breadcrumbs items={crumbs} subtle />
        <div className="mt-4 grid grid-cols-1 gap-8 md:grid-cols-2 md:gap-10 lg:grid-cols-12 lg:gap-16">
          <div className="lg:col-span-7">
            <ProductGallery images={galleryImages(product)} alt={product.name} />
          </div>
          <div className="lg:sticky lg:top-(--sticky-top) lg:col-span-5 lg:self-start">
            <ProductInfoCard product={product} barSlot={barSlot} onAddToCart={onAddToCart} pending={addingToCart} />
          </div>
        </div>
        <RelatedProducts productId={product.id} categoryId={product.category.id} categorySlug={product.category.slug} />
      </>
    )
  } else if (query.isError) {
    body =
      query.error.statusCode === 404 ? (
        <ProductNotFound />
      ) : (
        <CatalogError asPage onRetry={() => void query.refetch()} />
      )
  } else {
    body = <ProductDetailSkeleton />
  }

  return (
    <PageContainer className="pt-4 pb-block lg:pt-6">
      {body}
      <div ref={setBarSlot} className="sticky bottom-0 z-30 h-0 md:hidden" />
    </PageContainer>
  )
}

export { ProductDetailContent }
