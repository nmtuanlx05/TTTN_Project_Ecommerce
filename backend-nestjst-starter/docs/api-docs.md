# Tài liệu API (Swagger / OpenAPI)

Viết theo code ở `src/swagger/`. Có hai dạng: trang Swagger UI chạy cùng app (khi bật cờ) và file tĩnh
`docs/api/openapi.json`. Mô tả nghiệp vụ chi tiết từng module vẫn nằm ở `docs/api/<module>.md`.

## Bật Swagger UI

Biến `SWAGGER_ENABLED`, **mặc định tắt**. Chỉ bật khi giá trị là `true` **và `NODE_ENV` khác `production`**; chỉ nhận trống, `true`
hoặc `false`, giá trị khác (`TRUE`, `1`...) làm app dừng khi khởi động. Ở production, cờ `true` bị bỏ qua: không có `/docs` và
`/docs-json`, log ghi một dòng cảnh báo nêu lý do, app vẫn chạy bình thường.

```bash
npm run db:up                              # MySQL, Redis, Mailpit cho máy dev
SWAGGER_ENABLED=true npm run start:dev     # hoặc khai báo trong file env của môi trường
```

| Đường dẫn | Nội dung |
|---|---|
| `http://localhost:3000/docs` | Giao diện Swagger UI (cổng theo `PORT`) |
| `http://localhost:3000/docs-json` | Tài liệu OpenAPI dạng JSON |

Khi tắt (hoặc bị chặn do production), cả hai đường dẫn trả 404. Không phục vụ bản YAML. Khi Swagger đang chạy, `Content-Security-Policy`
của helmet được tắt để trang tải được script của Swagger UI; khi Swagger không chạy thì header này luôn bật.

## Cảnh báo

- **"Try it out" gọi API thật và thao tác trên dữ liệu thật của môi trường đang chạy.** Đặc biệt:
  - `POST /admin/orders/{id}/confirm-payment` ghi nhận đơn đã trả tiền, không có hoàn tác.
  - `PATCH /admin/orders/{id}/status` và các API `/admin/inventory/...` đổi tồn kho thật.
  - Đăng ký, đặt đơn, xác nhận thanh toán đặt job gửi mail qua SMTP đang cấu hình.
  - `/uploads/...` đẩy ảnh lên Cloudinary thật và tính vào hạn mức.
- **Không bật công khai ở môi trường thật** (production đã tự chặn, xem trên). Hai đường dẫn tài liệu không đi qua guard đăng nhập: ai truy cập được
  server cũng xem được toàn bộ danh sách API. Rate limit (`docs/api/auth.md`) không thay cho việc chặn tài liệu.

## Xác thực khi thử API

1. Mở `POST /auth/login`, bấm **Try it out**, nhập email và mật khẩu, bấm **Execute**.
2. Sao chép `data.accessToken` trong phản hồi.
3. Bấm **Authorize** ở đầu trang, dán token vào mục `bearer` (không gõ chữ `Bearer`).
4. Gọi `GET /auth/me` để kiểm tra.

- Access token hết hạn theo `JWT_ACCESS_EXPIRES_IN` (mặc định dự án: 15 phút). Trang giữ token đã nhập sau khi tải lại
  (lưu trong `localStorage` của trình duyệt); trên máy dùng chung hãy bấm **Logout** trong hộp Authorize.
- **Cookie refresh:** đăng nhập thành công đặt cookie `refresh_token` (httpOnly, `path=/auth`). Vì Swagger UI cùng origin
  với API, trình duyệt tự gửi cookie này khi gọi `POST /auth/refresh`. Không cần (và không thể) nhập cookie httpOnly
  trong hộp Authorize. `POST /auth/logout` xóa cookie.
- Mỗi endpoint có dòng **Quyền** trong mô tả (công khai, mọi tài khoản đã đăng nhập, hoặc danh sách role), lấy từ
  `@Public()`/`@Roles()` thật.

## Xuất file OpenAPI

```bash
npx prisma generate      # nếu chưa có src/generated
npm run openapi:export   # build rồi ghi docs/api/openapi.json
```

- Không cần database, Redis hay SMTP: app dựng ở chế độ preview của Nest. Script tự đặt biến môi trường giả và
  `NODE_ENV=openapi`, nên không dùng cấu hình thật của máy.
- Phải chạy trên bản build (lệnh trên đã làm): schema của DTO do plugin `@nestjs/swagger` trong `nest-cli.json` sinh ra.
- Chạy lại trên cùng mã nguồn cho file giống hệt từng byte. Đừng sửa tay hay format lại file này.

## Thêm hoặc sửa endpoint

- Gắn `@ApiTags`, `@ApiBearerAuth()` nếu cần đăng nhập (test so khớp với `@Public()`).
- Danh sách phân trang: `@ApiPaginatedEnvelope()`. Lỗi 404/409: `@ApiErrors(404, 409)` theo các lệnh `throw` trong service.
- 400, 401, 403, lớp bọc `{ success, data }` và dòng "Quyền" được gắn tự động (`src/swagger/apply-access-docs.ts`).
- Luồng cần mô tả kỹ: dùng `FlowDocs` (`src/swagger/flows/`). Ví dụ phản hồi được khai kiểu theo giá trị trả về của
  service nên lệch cấu trúc thì `npm run build` báo lỗi.
- DTO không cần `@ApiProperty()` (plugin sinh). `Update<X>Dto` dùng `PartialType`/`PickType` từ `@nestjs/swagger`.
- Xong thì chạy `npm run openapi:export` và commit file mới.

## Hạn chế đã biết

- `docs/api/openapi.json` **cũ dần nếu không xuất lại**; CI chưa kiểm file còn khớp mã nguồn.
- Phần `data` của phản hồi chỉ có **ví dụ ở 7 luồng**: đăng nhập, xem trước đơn, đặt đơn, xem thanh toán, hủy đơn,
  xác nhận thanh toán, đổi trạng thái đơn. Các endpoint khác chỉ ghi `data` là object (hoặc mảng) tự do, không có
  schema chi tiết.
- Ví dụ viết tay. Build kiểm cấu trúc, test kiểm ví dụ request và cách tính tiền, nhưng **nội dung câu thông báo lỗi và
  mô tả không được kiểm tự động**: đổi service thì phải sửa ở `src/swagger/flows/`.
- Ngoài 7 luồng, lỗi chỉ liệt kê theo mã HTTP, không liệt kê trường `code`.
- Webhook SePay và `GET /` cố ý không xuất hiện (xem `docs/api/payments.md` cho webhook).
- `POST /auth/register` và một số endpoint chưa có mô tả riêng.
