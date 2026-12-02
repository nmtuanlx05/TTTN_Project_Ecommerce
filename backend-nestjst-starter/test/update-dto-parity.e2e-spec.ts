import {
  ArgumentMetadata,
  BadRequestException,
  Type,
  ValidationPipe,
} from '@nestjs/common';
import { flattenValidationErrors } from '../src/app.setup';
import { UpdateCategoryDto } from '../src/categories/dto/update-category.dto';
import { UpdateProductDto } from '../src/products/dto/update-product.dto';
import { UpdateUserDto } from '../src/users/dto/update-user.dto';
import { UpdateVoucherDto } from '../src/vouchers/dto/update-voucher.dto';

// Chốt hành vi validate/transform của 4 DTO Update* (dựng bằng PartialType/PickType) qua đúng ValidationPipe của app.
// Dùng để đổi thư viện cung cấp PartialType/PickType mà không đổi hành vi: file này không cần sửa khi đổi thư viện.

const pipe = new ValidationPipe({
  whitelist: true,
  forbidNonWhitelisted: true,
  transform: true,
  exceptionFactory: (errors) =>
    new BadRequestException({ errors: flattenValidationErrors(errors) }),
});

async function run(metatype: Type, body: unknown) {
  const metadata: ArgumentMetadata = { type: 'body', metatype };
  try {
    const value: unknown = await pipe.transform(body, metadata);
    // Bỏ các key undefined: chỉ so dữ liệu thật sự có
    return { value: JSON.parse(JSON.stringify(value)) as unknown };
  } catch (error) {
    const response = (error as BadRequestException).getResponse() as {
      errors: { field: string }[];
    };
    return {
      invalid: [...new Set(response.errors.map((e) => e.field))].sort(),
    };
  }
}

describe('Parity 4 DTO Update*', () => {
  it.each([
    ['UpdateCategoryDto', UpdateCategoryDto],
    ['UpdateProductDto', UpdateProductDto],
    ['UpdateUserDto', UpdateUserDto],
    ['UpdateVoucherDto', UpdateVoucherDto],
  ])('%s: body rỗng hợp lệ, trường lạ bị từ chối', async (_, dto) => {
    await expect(run(dto, {})).resolves.toEqual({ value: {} });
    await expect(run(dto, { hack: 1 })).resolves.toEqual({ invalid: ['hack'] });
  });

  describe('UpdateCategoryDto', () => {
    it('trim, ép kiểu parentId, nhận null', async () => {
      await expect(
        run(UpdateCategoryDto, { name: '  Áo  ', parentId: '3' }),
      ).resolves.toEqual({ value: { name: 'Áo', parentId: 3 } });
      await expect(
        run(UpdateCategoryDto, { parentId: null, name: null, slug: null }),
      ).resolves.toEqual({
        value: { parentId: null, name: null, slug: null },
      });
    });

    it('giá trị sai bị từ chối', async () => {
      await expect(
        run(UpdateCategoryDto, { name: '   ', parentId: 0, slug: 'Sai Slug' }),
      ).resolves.toEqual({ invalid: ['name', 'parentId', 'slug'] });
    });
  });

  describe('UpdateUserDto', () => {
    it('chỉ nhận name, phone, role', async () => {
      await expect(
        run(UpdateUserDto, { name: 'A', phone: '0912345678', role: 'STAFF' }),
      ).resolves.toEqual({
        value: { name: 'A', phone: '0912345678', role: 'STAFF' },
      });
      await expect(
        run(UpdateUserDto, { email: 'a@b.com', password: '123456' }),
      ).resolves.toEqual({ invalid: ['email', 'password'] });
    });

    it('giá trị sai bị từ chối', async () => {
      await expect(
        run(UpdateUserDto, { name: '', phone: '123', role: 'ROOT' }),
      ).resolves.toEqual({ invalid: ['name', 'phone', 'role'] });
    });
  });

  describe('UpdateVoucherDto', () => {
    it('trim, ép kiểu số, mô tả rỗng thành null', async () => {
      await expect(
        run(UpdateVoucherDto, {
          code: ' sale ',
          description: '   ',
          discountValue: '10',
          maxDiscount: null,
          usageLimit: '5',
        }),
      ).resolves.toEqual({
        value: {
          code: 'sale',
          description: null,
          discountValue: 10,
          maxDiscount: null,
          usageLimit: 5,
        },
      });
    });

    it('giá trị sai và isActive bị từ chối', async () => {
      await expect(
        run(UpdateVoucherDto, {
          code: '',
          discountType: 'X',
          discountValue: 1.5,
          startsAtDate: '01/01/2026',
          isActive: true,
        }),
      ).resolves.toEqual({
        invalid: [
          'code',
          'discountType',
          'discountValue',
          'isActive',
          'startsAtDate',
        ],
      });
    });
  });

  describe('UpdateProductDto', () => {
    it('transform cả mảng lồng images và variants', async () => {
      await expect(
        run(UpdateProductDto, {
          name: ' Quần ',
          description: '',
          imageUrl: ' ',
          images: [{ url: ' https://example.com/a.jpg ' }, { assetId: 2 }],
          variants: [
            { id: 1, isActive: false },
            { sku: ' ab-1 ', size: ' M ', color: ' Đen ', colorHex: '#aabbcc' },
          ],
        }),
      ).resolves.toEqual({
        value: {
          name: 'Quần',
          description: null,
          imageUrl: null,
          images: [{ url: 'https://example.com/a.jpg' }, { assetId: 2 }],
          variants: [
            { id: 1, isActive: false },
            { sku: 'AB-1', size: 'M', color: 'Đen', colorHex: '#AABBCC' },
          ],
        },
      });
    });

    it('lỗi lồng nhau và trường không được phép sửa', async () => {
      await expect(
        run(UpdateProductDto, {
          price: -1,
          categoryId: 0,
          isActive: false,
          variants: [{ size: '' }],
        }),
      ).resolves.toEqual({
        invalid: [
          'categoryId',
          'isActive',
          'price',
          'variants.0.color',
          'variants.0.size',
          'variants.0.sku',
        ],
      });
    });

    // PartialType gắn IsOptional nên null lọt qua DTO; ProductsService mới là nơi từ chối images = null
    it('images = null lọt qua DTO', async () => {
      await expect(run(UpdateProductDto, { images: null })).resolves.toEqual({
        value: { images: null },
      });
    });
  });
});
