// Phần đọc/ghi DB của script thêm sản phẩm. Tách khỏi file chạy để test được bằng Prisma giả.
import type { PrismaClient } from '../src/generated/prisma/client';
import {
  buildProductData,
  CATEGORY_SLUGS,
  EXTRA_PRODUCTS,
  planExtraProducts,
  skusOf,
  validateProducts,
} from './extra-products.data';

export type ExtraSeedDb = Pick<
  PrismaClient,
  'category' | 'product' | 'productVariant'
>;

// Trả false khi dừng mà chưa ghi gì (dữ liệu sai, thiếu danh mục, SKU bị chiếm). Mọi kiểm tra xong trước lần ghi đầu.
export async function runSeedExtra(
  db: ExtraSeedDb,
  log: (line: string) => void,
): Promise<boolean> {
  const errors = validateProducts(EXTRA_PRODUCTS);
  if (errors.length > 0) {
    log(`Dữ liệu không hợp lệ, chưa ghi gì:\n${errors.join('\n')}`);
    return false;
  }

  const categories = await db.category.findMany({
    select: { id: true, name: true, slug: true },
    orderBy: { id: 'asc' },
  });
  const existing = await db.product.findMany({
    where: { slug: { in: EXTRA_PRODUCTS.map((p) => p.slug) } },
    select: { slug: true },
  });
  const taken = await db.productVariant.findMany({
    where: { sku: { in: EXTRA_PRODUCTS.flatMap(skusOf) } },
    select: { sku: true, product: { select: { slug: true } } },
  });

  const plan = planExtraProducts({
    categories,
    existingSlugs: existing.map((p) => p.slug),
    takenSkus: taken.map((v) => ({ sku: v.sku, productSlug: v.product.slug })),
  });

  if (plan.status === 'missing-categories') {
    log(`Không tìm thấy danh mục có slug: ${plan.missing.join(', ')}`);
    log('Danh mục đang có (id | tên | slug):');
    for (const c of categories) log(`  ${c.id} | ${c.name} | ${c.slug}`);
    log(
      'Chưa ghi gì. Sửa CATEGORY_SLUGS trong prisma/extra-products.data.ts hoặc sửa slug trong admin rồi chạy lại.',
    );
    return false;
  }
  if (plan.status === 'sku-conflicts') {
    log('SKU đã thuộc sản phẩm khác, chưa ghi gì:');
    for (const c of plan.conflicts) log(`  ${c.sku} -> ${c.productSlug}`);
    return false;
  }

  log('Kết quả (slug | danh mục | trạng thái | màu):');
  for (const product of plan.skipped) {
    log(
      `  ${product.slug} | ${CATEGORY_SLUGS[product.category]} | bỏ qua (đã có) | -`,
    );
  }
  for (const product of plan.toCreate) {
    // Một lệnh create lồng: sản phẩm, ảnh và biến thể cùng thành công hoặc cùng thất bại
    await db.product.create({
      data: buildProductData(product, product.categoryId),
      select: { id: true },
    });
    log(
      `  ${product.slug} | ${CATEGORY_SLUGS[product.category]} | tạo mới | ${product.colors.join(', ')}`,
    );
  }
  log(`Xong: tạo mới ${plan.toCreate.length}, bỏ qua ${plan.skipped.length}.`);
  return true;
}
