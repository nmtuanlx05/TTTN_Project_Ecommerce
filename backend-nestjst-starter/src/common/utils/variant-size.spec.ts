import { renderOrderConfirmation } from '../../mail/templates/order-confirmation.template';
import { variantLabel } from '../../mail/templates/order-mail-parts';
import { formatVariant, hasSize, NO_SIZE } from './variant-size';

describe('variant-size', () => {
  it('size FREE (không phân biệt hoa thường, khoảng trắng) = không phân size', () => {
    expect(NO_SIZE).toBe('FREE');
    for (const size of ['FREE', 'free', ' Free ']) {
      expect(hasSize(size)).toBe(false);
    }
    for (const size of ['M', '30', 'Freesize']) {
      expect(hasSize(size)).toBe(true);
    }
  });

  it('formatVariant chỉ ghi màu khi không phân size', () => {
    expect(formatVariant('FREE', 'Đen', ', ')).toBe('Đen');
    expect(formatVariant('M', 'Đen', ', ')).toBe('M, Đen');
  });
});

describe('nhãn biến thể trong thư đơn hàng', () => {
  const item = {
    productName: 'Túi tote vải canvas',
    size: 'FREE',
    color: 'Be',
    quantity: 1,
    price: 179_000,
    imageUrl: null,
  };

  it('variantLabel bỏ size FREE, giữ size thật', () => {
    expect(variantLabel(item)).toBe('Be');
    expect(variantLabel({ ...item, size: 'M' })).toBe('M / Be');
  });

  it('cả HTML và bản chữ của thư xác nhận đơn không còn chữ FREE', () => {
    const mail = renderOrderConfirmation({
      code: 'MS-261205-AB12',
      createdAt: new Date('2026-12-05T07:30:00Z'),
      customerName: 'Nguyễn Văn A',
      wardName: 'Phường Bến Nghé',
      districtName: 'Quận 1',
      provinceName: 'Thành phố Hồ Chí Minh',
      items: [item],
      subtotal: 179_000,
      discountAmount: 0,
      voucherCode: null,
      shippingFee: 30_000,
      totalAmount: 209_000,
      frontendUrl: 'http://localhost:5173/',
      freeShippingThreshold: 500_000,
      payment: { kind: 'COD' },
    });
    expect(mail.html).toContain('Túi tote vải canvas');
    expect(mail.html).not.toContain('FREE');
    expect(mail.text).not.toContain('FREE');
  });
});
