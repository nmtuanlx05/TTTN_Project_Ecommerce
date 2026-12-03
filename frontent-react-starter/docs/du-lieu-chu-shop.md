# Dữ liệu chủ shop phải điền trước khi chạy thật

Quy tắc chung: chưa có dữ liệu thật thì để `null` / `[]` / `false`, câu hoặc mục tương ứng trên website tự ẩn. Không bịa, không để chữ chờ.
Phần lớn dữ liệu nằm ở `src/lib/store-info.ts`; bảng size ở `src/lib/size-chart.ts`. Mỗi chuỗi chính sách là một câu hoàn chỉnh, hiện nguyên văn.
Sửa nội dung một trang chính sách thì sửa luôn ngày `updatedAt` của trang đó ở `src/lib/info-content/`.

## 1. Liên hệ (`STORE.contact`) — bắt buộc

Trang đổi trả hướng khách liên hệ cửa hàng, nên phải có ít nhất SĐT hoặc email hoạt động thật.

- [x] SĐT, email, địa chỉ, giờ làm việc đã được cung cấp.
- [ ] Rà lại chính tả: địa chỉ đang chép nguyên văn, chưa có dấu tiếng Việt và thừa một khoảng trắng trước dấu phẩy.
- [ ] Gọi thử SĐT, gửi thử email.

## 2. Cửa hàng (`STORE.stores`)

- [x] Một cửa hàng: tên, địa chỉ, SĐT, giờ mở cửa, liên kết bản đồ.
- [ ] Rà lại địa chỉ (như trên); thống nhất cách ghi giờ với `STORE.contact.hours`.
- [ ] Mở thử liên kết bản đồ, kiểm đúng vị trí.

## 3. Đổi trả

- [x] Số ngày đổi trả: 30 (`RETURN_WINDOW_DAYS`), tính từ ngày nhận hàng. Đổi hằng số này thì thanh chạy chữ, dải cam kết và trang đổi trả đổi theo.
- [ ] Điều kiện sản phẩm được đổi trả (`STORE.policies.returns.productConditions`).
- [ ] Ai chịu phí vận chuyển đổi trả (`STORE.policies.returns.shippingCostBearer`).
- [ ] Các trường hợp không áp dụng (`STORE.policies.returns.exclusions`).

Website không có chức năng đổi trả: cửa hàng xử lý thủ công, kể cả hoàn tiền.

## 4. Bảng size (`src/lib/size-chart.ts`)

- [ ] Đo hàng thật và thay toàn bộ số trong bảng. **Số đang hiện cho khách lấy theo bản thiết kế, chưa đối chiếu với hàng.**
- [ ] Xác nhận xong thì giữ `verified: true`. Chưa đo được thì đặt `verified: false` để ẩn bảng.
- [ ] Câu sai số đo (`tolerance`), nếu muốn hiện.
- [ ] Bảng cho nhóm khác (ví dụ quần): thêm một phần tử vào `groups`.

## 5. Vận chuyển (`STORE.policies.shipping`)

- [ ] Đơn vị vận chuyển (`carrierName`, hiện ở trang bảo mật).
- [ ] Khu vực giao hàng (`deliveryArea`).
- [ ] Thời gian giao theo khu vực (`deliveryTimes`). Chỉ ghi khi giữ được cam kết.
- [ ] Xác nhận phí vận chuyển 30.000₫ và ngưỡng miễn phí 500.000₫. `SHIPPING_FEE` và `FREE_SHIPPING_THRESHOLD` ở frontend là **bản sao tay** của
      `backend-nestjst-starter/src/orders/orders.constants.ts`: đổi một bên phải đổi cả bên kia.

## 6. Bảo mật (`STORE.policies.privacy`)

- [ ] Xác nhận "không bán dữ liệu cá nhân" (`noSaleConfirmed: true` thì câu mới hiện).
- [ ] Chính sách xóa dữ liệu (`deletionPolicy`). Hệ thống chưa có cơ chế xóa: chỉ ghi điều cửa hàng thật sự làm được.
- [ ] Thời gian lưu trữ (`retentionPeriod`).
- [ ] Email nhận yêu cầu về quyền riêng tư (`email`); để `null` thì dùng `STORE.contact.email`.

## 7. Việc khác liên quan tới điều đang hiện trên website

- [ ] Thanh toán qua mã QR: backend cần đủ cấu hình VietQR, nếu không chỉ còn thanh toán khi nhận hàng.
- [ ] Thẻ "Thành viên mới" ở chân trang: đối chiếu câu ở `STORE.memberOffer` với voucher `MONO10` trong trang quản trị (đang bật, 10%, tối đa 100.000₫, đơn từ 300.000₫, còn hạn).
- [ ] Khẩu hiệu, câu quảng cáo chất liệu và form, "Bộ sưu tập Thu Đông 2026", "Best sellers": xem bảng ở `docs/storefront-design.md` mục 13.
