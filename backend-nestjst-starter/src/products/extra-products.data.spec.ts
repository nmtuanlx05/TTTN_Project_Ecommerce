import 'reflect-metadata';
import { readFileSync } from 'fs';
import { join } from 'path';
import {
  buildProductData,
  CATEGORY_SLUGS,
  EXTRA_PRODUCTS,
  planExtraProducts,
  skusOf,
  validateProducts,
} from '../../prisma/extra-products.data';
import { runSeedExtra } from '../../prisma/extra-products.runner';
import { SLUG_REGEX } from '../categories/dto/create-category.dto';
import type { PrismaClient } from '../generated/prisma/client';
import { MAX_PRICE } from './dto/create-product.dto';
import { SKU_REGEX } from './dto/create-variant.dto';
import { COLOR_HEX_MAP } from './color-hex';

const seedSource = readFileSync(
  join(__dirname, '../../prisma/seed.ts'),
  'utf8',
);
const fromSeed = (key: 'slug' | 'code') =>
  [...seedSource.matchAll(new RegExp(`${key}: '([^']+)'`, 'g'))].map(
    (m) => m[1],
  );

const unique = (values: string[]) => new Set(values).size === values.length;

const CATEGORIES = [
  { id: 7, name: 'Phụ Kiện', slug: 'phu-kien' },
  { id: 8, name: 'Quà Tặng', slug: 'qua-tang' },
];

describe('dữ liệu sản phẩm bổ sung', () => {
  it('đúng 8 sản phẩm, 4 mỗi danh mục, đúng slug và giá đã chốt', () => {
    expect(CATEGORY_SLUGS).toEqual({
      accessories: 'phu-kien',
      gifts: 'qua-tang',
    });
    expect(
      EXTRA_PRODUCTS.map((p) => [p.category, p.slug, p.price, p.colors]),
    ).toEqual([
      ['accessories', 'tui-tote-vai-canvas', 179_000, ['Be', 'Đen']],
      ['accessories', 'mu-luoi-trai-cotton', 159_000, ['Đen', 'Be']],
      ['accessories', 'tat-cotton-co-cao', 89_000, ['Trắng']],
      ['accessories', 'that-lung-da', 349_000, ['Đen']],
      ['gifts', 'khan-quang-co-len-mong', 259_000, ['Xám']],
      ['gifts', 'vi-dung-the-da', 199_000, ['Đen']],
      ['gifts', 'hop-qua-mono', 449_000, ['Trắng']],
      ['gifts', 'set-qua-tang-cao-cap', 1_190_000, ['Đen']],
    ]);
  });

  it('slug đúng định dạng, không trùng nhau và không đụng seed.ts', () => {
    const slugs = EXTRA_PRODUCTS.map((p) => p.slug);
    expect(unique(slugs)).toBe(true);
    expect(fromSeed('slug')).toContain('ao-thun-basic-co-tron');
    for (const slug of slugs) {
      expect(slug).toMatch(SLUG_REGEX);
      expect(fromSeed('slug')).not.toContain(slug);
    }
  });

  it('mã và SKU không trùng, đúng bảng đã chốt', () => {
    const codes = EXTRA_PRODUCTS.map((p) => p.code);
    expect(unique(codes)).toBe(true);
    expect(fromSeed('code')).toContain('ATB');
    for (const code of codes) expect(fromSeed('code')).not.toContain(code);

    const skus = EXTRA_PRODUCTS.flatMap(skusOf);
    expect(unique(skus)).toBe(true);
    for (const sku of skus) expect(sku).toMatch(SKU_REGEX);
    expect(skus).toEqual([
      'TTV-FREE-BE',
      'TTV-FREE-DEN',
      'MLT-FREE-DEN',
      'MLT-FREE-BE',
      'TCC-FREE-TRANG',
      'TLD-FREE-DEN',
      'KQL-FREE-XAM',
      'VDT-FREE-DEN',
      'HQM-FREE-TRANG',
      'SQT-FREE-DEN',
    ]);
  });

  it('màu có trong bảng tra, giá nguyên dương, đủ tên và mô tả', () => {
    for (const product of EXTRA_PRODUCTS) {
      expect(product.name.trim()).not.toBe('');
      expect(product.description.trim()).not.toBe('');
      expect(Number.isInteger(product.price)).toBe(true);
      expect(product.price).toBeGreaterThan(0);
      expect(product.price).toBeLessThanOrEqual(MAX_PRICE);
      for (const color of product.colors) {
        expect(Object.keys(COLOR_HEX_MAP)).toContain(color);
      }
    }
    expect(validateProducts(EXTRA_PRODUCTS)).toEqual([]);
  });

  it('validateProducts bắt màu lạ, giá sai, mô tả rỗng và SKU trùng', () => {
    const [first] = EXTRA_PRODUCTS;
    const errors = validateProducts([
      { ...first, colors: ['Vàng'], price: 0, description: ' ' },
      first,
      first,
    ]).join('\n');
    expect(errors).toContain('Vàng');
    expect(errors).toContain('giá');
    expect(errors).toContain('mô tả');
    expect(errors).toContain('TTV-FREE-BE');
  });

  it('dữ liệu ghi DB: size FREE, tồn 20, minStock 5, 4 ảnh picsum', () => {
    const data = buildProductData(EXTRA_PRODUCTS[0], 7);
    const url = (n: number) =>
      `https://picsum.photos/seed/tui-tote-vai-canvas-${n}/600/800`;
    expect(data).toMatchObject({
      slug: 'tui-tote-vai-canvas',
      categoryId: 7,
      isActive: true,
      imageUrl: url(1),
    });
    expect(data.images.create).toEqual(
      [1, 2, 3, 4].map((n) => ({ url: url(n), sortOrder: n - 1 })),
    );
    expect(data.variants.create[0]).toEqual({
      sku: 'TTV-FREE-BE',
      size: 'FREE',
      color: 'Be',
      colorHex: COLOR_HEX_MAP.Be,
      stock: 20,
      minStock: 5,
    });
  });
});

describe('planExtraProducts', () => {
  const input = {
    categories: CATEGORIES,
    existingSlugs: [] as string[],
    takenSkus: [] as { sku: string; productSlug: string }[],
  };

  it('thiếu một danh mục thì không lập danh sách tạo nào', () => {
    expect(
      planExtraProducts({ ...input, categories: [CATEGORIES[0]] }),
    ).toEqual({ status: 'missing-categories', missing: ['qua-tang'] });
  });

  it('slug đã có thì bỏ qua, kể cả khi SKU của nó đã tồn tại', () => {
    const plan = planExtraProducts({
      ...input,
      existingSlugs: ['that-lung-da'],
      takenSkus: [{ sku: 'TLD-FREE-DEN', productSlug: 'that-lung-da' }],
    });
    if (plan.status !== 'ok') throw new Error(plan.status);
    expect(plan.skipped.map((p) => p.slug)).toEqual(['that-lung-da']);
    expect(plan.toCreate).toHaveLength(7);
  });

  it('SKU bị sản phẩm khác chiếm (không phân biệt hoa thường) thì báo lỗi', () => {
    expect(
      planExtraProducts({
        ...input,
        takenSkus: [{ sku: 'tld-free-den', productSlug: 'san-pham-khac' }],
      }),
    ).toEqual({
      status: 'sku-conflicts',
      conflicts: [{ sku: 'TLD-FREE-DEN', productSlug: 'san-pham-khac' }],
    });
  });
});

describe('runSeedExtra', () => {
  const fakeDb = (categories = CATEGORIES) => {
    const slugs: string[] = [];
    const create = jest.fn(({ data }: { data: { slug: string } }) => {
      slugs.push(data.slug);
      return Promise.resolve({ id: slugs.length });
    });
    const db = {
      category: { findMany: () => Promise.resolve(categories) },
      product: {
        findMany: () => Promise.resolve(slugs.map((slug) => ({ slug }))),
        create,
      },
      productVariant: { findMany: () => Promise.resolve([]) },
    };
    return { db: db as unknown as PrismaClient, create };
  };

  it('thiếu danh mục: không ghi gì, in danh mục đang có, trả false', async () => {
    const { db, create } = fakeDb([{ id: 3, name: 'Áo', slug: 'ao' }]);
    const lines: string[] = [];
    await expect(runSeedExtra(db, (l) => lines.push(l))).resolves.toBe(false);
    expect(create).not.toHaveBeenCalled();
    expect(lines.join('\n')).toContain('phu-kien, qua-tang');
    expect(lines.join('\n')).toMatch(/3\s+\|\s+Áo\s+\|\s+ao/);
  });

  it('lần một tạo 8, lần hai bỏ qua 8', async () => {
    const { db, create } = fakeDb();
    const lines: string[] = [];
    await expect(runSeedExtra(db, (l) => lines.push(l))).resolves.toBe(true);
    expect(create).toHaveBeenCalledTimes(8);
    expect(lines.at(-1)).toBe('Xong: tạo mới 8, bỏ qua 0.');
    await runSeedExtra(db, (l) => lines.push(l));
    expect(create).toHaveBeenCalledTimes(8);
    expect(lines.at(-1)).toBe('Xong: tạo mới 0, bỏ qua 8.');
  });
});
