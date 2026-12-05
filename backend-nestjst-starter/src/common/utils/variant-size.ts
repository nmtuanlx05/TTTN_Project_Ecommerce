// Size giữ chỗ cho sản phẩm KHÔNG phân size (phụ kiện, quà tặng): DB vẫn lưu vì `size` bắt buộc, còn giao diện, thư và
// thông báo chỉ ghi màu. Cùng quy ước ở frontend (`src/lib/variant-label.ts`): sửa thì sửa cả hai.
export const NO_SIZE = 'FREE';

export const hasSize = (size: string) => size.trim().toUpperCase() !== NO_SIZE;

// "<size><separator><màu>"; không phân size thì chỉ có màu
export const formatVariant = (
  size: string,
  color: string,
  separator: string,
) => (hasSize(size) ? `${size}${separator}${color}` : color);
