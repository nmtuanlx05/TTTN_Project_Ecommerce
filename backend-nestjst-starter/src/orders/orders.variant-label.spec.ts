import { describeLineProblem, reorderMessage } from './orders.service';

// Cùng bộ mock với orders.service.spec.ts: @nestjs/config và @nestjs/bullmq chỉ có bản ESM
jest.mock('@nestjs/config', () => ({ ConfigService: class {} }));
jest.mock('@nestjs/bullmq', () => ({ InjectQueue: () => () => undefined }));
jest.mock('../prisma/prisma.service', () => ({ PrismaService: class {} }));
jest.mock('../inventory/inventory.service', () => ({
  InventoryService: class {},
}));

const line = {
  name: 'Thắt lưng da',
  size: 'FREE',
  color: 'Đen',
  quantity: 2,
  purchasable: true,
  available: 0,
};

describe('thông báo đơn hàng với sản phẩm không phân size', () => {
  it('lỗi đặt đơn chỉ ghi màu', () => {
    expect(describeLineProblem(line)).toBe(
      'Thắt lưng da (Đen) đã hết hàng, vui lòng xóa khỏi giỏ hàng',
    );
  });

  it('lỗi đặt đơn của sản phẩm có size giữ nguyên', () => {
    expect(describeLineProblem({ ...line, size: 'M' })).toBe(
      'Thắt lưng da (M, Đen) đã hết hàng, vui lòng xóa khỏi giỏ hàng',
    );
  });

  it('thông báo mua lại chỉ ghi màu', () => {
    expect(
      reorderMessage(
        { productName: 'Thắt lưng da', size: 'FREE', color: 'Đen' },
        { added: 0, quantity: 1, reason: 'OUT_OF_STOCK' },
      ),
    ).toBe('Thắt lưng da (Đen) đã hết hàng');
  });
});
