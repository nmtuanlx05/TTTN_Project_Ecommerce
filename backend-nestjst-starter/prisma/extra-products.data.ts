// Dữ liệu và logic thuần của script thêm sản phẩm Phụ kiện, Quà tặng (prisma/seed-extra-products.ts). Không chạm DB.
import { NO_SIZE } from '../src/common/utils/variant-size';
import { COLOR_HEX_MAP } from '../src/products/color-hex';

// Slug của hai danh mục đã tạo sẵn trong admin: sửa ở đây nếu slug thật khác. Script KHÔNG tạo danh mục.
export const CATEGORY_SLUGS = {
  accessories: 'phu-kien',
  gifts: 'qua-tang',
} as const;

const STOCK = 20;
const MIN_STOCK = 5;
const IMAGE_COUNT = 4;

export interface ExtraProduct {
  name: string;
  slug: string;
  category: keyof typeof CATEGORY_SLUGS;
  price: number;
  code: string; // tiền tố SKU
  colors: string[]; // phải có trong COLOR_HEX_MAP
  description: string;
}

export const EXTRA_PRODUCTS: ExtraProduct[] = [
  {
    name: 'Túi tote vải canvas',
    slug: 'tui-tote-vai-canvas',
    category: 'accessories',
    price: 179_000,
    code: 'TTV',
    colors: ['Be', 'Đen'],
    description:
      'Túi tote vải canvas dày dặn, quai vai chắc chắn, rộng rãi cho đồ dùng hằng ngày.',
  },
  {
    name: 'Mũ lưỡi trai cotton',
    slug: 'mu-luoi-trai-cotton',
    category: 'accessories',
    price: 159_000,
    code: 'MLT',
    colors: ['Đen', 'Be'],
    description:
      'Mũ lưỡi trai cotton mềm, vành cong nhẹ, khóa điều chỉnh phía sau vừa nhiều vòng đầu.',
  },
  {
    name: 'Tất cotton cổ cao',
    slug: 'tat-cotton-co-cao',
    category: 'accessories',
    price: 89_000,
    code: 'TCC',
    colors: ['Trắng'],
    description:
      'Tất cotton cổ cao thấm hút tốt, bo chun êm, dễ phối với giày thể thao và giày da.',
  },
  {
    name: 'Thắt lưng da',
    slug: 'that-lung-da',
    category: 'accessories',
    price: 349_000,
    code: 'TLD',
    colors: ['Đen'],
    description:
      'Thắt lưng da mặt khóa kim loại tối giản, dễ phối với quần jeans và quần kaki.',
  },
  {
    name: 'Khăn quàng cổ len mỏng',
    slug: 'khan-quang-co-len-mong',
    category: 'gifts',
    price: 259_000,
    code: 'KQL',
    colors: ['Xám'],
    description: 'Khăn quàng len mỏng, mềm, giữ ấm nhẹ cho những ngày se lạnh.',
  },
  {
    name: 'Ví đựng thẻ da',
    slug: 'vi-dung-the-da',
    category: 'gifts',
    price: 199_000,
    code: 'VDT',
    colors: ['Đen'],
    description:
      'Ví đựng thẻ da nhỏ gọn, nhiều ngăn, bỏ gọn trong túi áo hoặc túi quần.',
  },
  {
    name: 'Hộp quà MONO (tất và khăn)',
    slug: 'hop-qua-mono',
    category: 'gifts',
    price: 449_000,
    code: 'HQM',
    colors: ['Trắng'],
    description:
      'Hộp quà MONO gồm tất cotton và khăn len mỏng, đóng gói sẵn để tặng.',
  },
  {
    name: 'Set quà tặng cao cấp',
    slug: 'set-qua-tang-cao-cap',
    category: 'gifts',
    price: 1_190_000,
    code: 'SQT',
    colors: ['Đen'],
    description:
      'Set quà tặng cao cấp gồm sản phẩm da và len chọn lọc trong hộp quà MONO, phù hợp dịp đặc biệt.',
  },
];

// Chép từ colorCode trong seed.ts (import seed.ts sẽ chạy luôn seed)
const colorCode = (color: string) =>
  color
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'D')
    .replace(/[^A-Za-z0-9]+/g, '')
    .toUpperCase();

const skuOf = (product: ExtraProduct, color: string) =>
  `${product.code}-${NO_SIZE}-${colorCode(color)}`;

export const skusOf = (product: ExtraProduct) =>
  product.colors.map((color) => skuOf(product, color));

// Kiểm toàn bộ dữ liệu TRƯỚC khi ghi; mảng rỗng = hợp lệ
export function validateProducts(products: ExtraProduct[]): string[] {
  const errors: string[] = [];
  const slugs = new Set<string>();
  const skus = new Set<string>();
  for (const product of products) {
    const { slug } = product;
    if (slugs.has(slug)) errors.push(`${slug}: slug bị trùng`);
    slugs.add(slug);
    if (!product.name.trim()) errors.push(`${slug}: thiếu tên`);
    if (!product.description.trim()) errors.push(`${slug}: thiếu mô tả`);
    if (!Number.isInteger(product.price) || product.price <= 0) {
      errors.push(`${slug}: giá phải là số nguyên dương`);
    }
    if (product.colors.length === 0) errors.push(`${slug}: thiếu màu`);
    for (const color of product.colors) {
      if (!COLOR_HEX_MAP[color]) {
        errors.push(`${slug}: màu "${color}" chưa có trong COLOR_HEX_MAP`);
      }
    }
    for (const sku of skusOf(product)) {
      if (skus.has(sku)) errors.push(`${slug}: SKU ${sku} bị trùng`);
      skus.add(sku);
    }
  }
  return errors;
}

// Cùng cách ghi của seed.ts: ảnh picsum, imageUrl cũ = ảnh đầu, tồn kho gán trực tiếp (không ghi StockMovement)
export function buildProductData(product: ExtraProduct, categoryId: number) {
  const imageUrls = Array.from(
    { length: IMAGE_COUNT },
    (_, i) => `https://picsum.photos/seed/${product.slug}-${i + 1}/600/800`,
  );
  return {
    name: product.name,
    slug: product.slug,
    description: product.description,
    price: product.price,
    imageUrl: imageUrls[0],
    isActive: true,
    categoryId,
    images: {
      create: imageUrls.map((url, sortOrder) => ({ url, sortOrder })),
    },
    variants: {
      create: product.colors.map((color) => ({
        sku: skuOf(product, color),
        size: NO_SIZE,
        color,
        colorHex: COLOR_HEX_MAP[color],
        stock: STOCK,
        minStock: MIN_STOCK,
      })),
    },
  };
}

export interface TakenSku {
  sku: string;
  productSlug: string;
}

export type ExtraPlan =
  | { status: 'missing-categories'; missing: string[] }
  | { status: 'sku-conflicts'; conflicts: TakenSku[] }
  | {
      status: 'ok';
      toCreate: (ExtraProduct & { categoryId: number })[];
      skipped: ExtraProduct[];
    };

// Quyết định làm gì từ dữ liệu đọc được. Slug và SKU so không phân biệt hoa thường (giống collation của DB).
export function planExtraProducts({
  categories,
  existingSlugs,
  takenSkus,
  products = EXTRA_PRODUCTS,
}: {
  categories: { id: number; slug: string }[];
  existingSlugs: string[];
  takenSkus: TakenSku[];
  products?: ExtraProduct[];
}): ExtraPlan {
  const categoryIds = new Map(categories.map((c) => [c.slug, c.id]));
  const missing = Object.values(CATEGORY_SLUGS).filter(
    (slug) => !categoryIds.has(slug),
  );
  if (missing.length > 0) return { status: 'missing-categories', missing };

  const existing = new Set(existingSlugs.map((slug) => slug.toLowerCase()));
  const skipped = products.filter((p) => existing.has(p.slug));
  const pending = products.filter((p) => !existing.has(p.slug));

  const wanted = new Map(
    pending.flatMap(skusOf).map((sku) => [sku.toLowerCase(), sku]),
  );
  const conflicts = takenSkus.flatMap(({ sku, productSlug }) => {
    const found = wanted.get(sku.toLowerCase());
    return found ? [{ sku: found, productSlug }] : [];
  });
  if (conflicts.length > 0) return { status: 'sku-conflicts', conflicts };

  return {
    status: 'ok',
    skipped,
    toCreate: pending.map((p) => ({
      ...p,
      categoryId: categoryIds.get(CATEGORY_SLUGS[p.category])!,
    })),
  };
}
