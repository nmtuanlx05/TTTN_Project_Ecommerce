/**
 * Bảng size cho trang /thong-tin/huong-dan-chon-size. CHỦ SHOP ĐIỀN.
 *
 * !!! SỐ ĐO TRONG FILE NÀY LẤY THEO BẢN THIẾT KẾ, CHƯA ĐỐI CHIẾU VỚI HÀNG THẬT. !!!
 * Theo quyết định của chủ dự án (28/11/2026) bảng đang HIỆN (`verified = true`) với các số này. Trước khi chạy thật phải đo lại hàng
 * và thay số (danh sách việc ở docs/du-lieu-chu-shop.md). Đặt `verified = false` thì website ẨN mọi bảng size; trang chỉ còn phần
 * "Cách tự đo" và các khối khác.
 *
 * Mỗi nhóm (`groups`) là một bảng có tiêu đề riêng ("Bảng size áo"). Muốn thêm bảng quần thì thêm một nhóm mới cùng dạng;
 * hiện CHỈ có bảng áo.
 */

export interface SizeChartGroup {
  /** Khóa ổn định, vd. "ao". */
  id: string
  /** Tiêu đề mục trên trang, cũng là nhãn vùng cuộn của bảng (trình đọc màn hình). */
  title: string
  /** Tiêu đề cột; cột đầu là tên size. */
  columns: string[]
  /** Mỗi hàng cùng số ô với `columns`; ô đầu là tên size. Ghi kèm đơn vị ("86–92 cm"). */
  rows: string[][]
}

export interface SizeChart {
  /** `true`: hiện bảng. `false`: ẩn mọi bảng (khi số đo chưa dùng được). */
  verified: boolean
  /** Câu về sai số đo, vd. "Số đo có thể chênh lệch 1–2 cm." `null` thì ẩn. */
  tolerance: string | null
  groups: SizeChartGroup[]
}

export const SIZE_CHART: SizeChart = {
  verified: true,
  tolerance: null,
  groups: [
    {
      id: "ao",
      title: "Bảng size áo",
      columns: ["Size", "Ngực", "Eo", "Dài áo", "Cân nặng gợi ý"],
      // Số theo bản thiết kế — đo lại hàng thật và thay trước khi chạy thật.
      rows: [
        ["S", "88–92 cm", "72–76 cm", "66 cm", "50–58 kg"],
        ["M", "92–96 cm", "76–80 cm", "68 cm", "58–66 kg"],
        ["L", "96–100 cm", "80–84 cm", "70 cm", "66–74 kg"],
        ["XL", "100–104 cm", "84–88 cm", "72 cm", "74–82 kg"],
      ],
    },
  ],
}
