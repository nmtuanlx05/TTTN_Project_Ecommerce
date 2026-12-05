/**
 * Size giữ chỗ cho sản phẩm KHÔNG phân size (phụ kiện, quà tặng): backend vẫn lưu vì `size` bắt buộc, giao diện chỉ ghi màu.
 * Cùng quy ước ở backend (`src/common/utils/variant-size.ts`): sửa thì sửa cả hai.
 */
export const NO_SIZE = "FREE"

export const hasSize = (size: string) => size.trim().toUpperCase() !== NO_SIZE

type Variant = { color: string; size: string }

/** "Màu · Size" (khách, đơn hàng); không phân size thì chỉ có màu. */
export const colorSizeLabel = ({ color, size }: Variant, separator = " · ") =>
  hasSize(size) ? `${color}${separator}${size}` : color

/** "Size · Màu" (kho, thông báo mua lại); không phân size thì chỉ có màu. */
export const sizeColorLabel = ({ color, size }: Variant, separator = " · ") =>
  hasSize(size) ? `${size}${separator}${color}` : color
