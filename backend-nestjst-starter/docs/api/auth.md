# API Auth

Viết theo code (`src/auth/`, `src/config/`, `src/common/`). Các ca đăng ký, đăng nhập (đúng/sai/khóa), `/auth/me`,
refresh, logout đã chạy thử tay trên server thật + MySQL và có e2e (`test/auth.e2e-spec.ts`). Phiên đăng nhập, rate limit
và khóa tạm (thêm sau) chưa chạy thử tay trên server thật; có e2e (`auth`, `rate-limit`) và `test/db/auth-sessions.db-spec.ts`.

- Base URL dev: `http://localhost:3000` (đọc `PORT` từ env, mặc định 3000)
- Content-Type: `application/json`
- CORS: origin lấy từ `FRONTEND_URL` của backend (dev: `http://localhost:5173`), **bật `credentials`**
- Dạng response thành công/lỗi chung: xem `docs/api/users.md` (mục "Dạng response chung").
- **`JwtAuthGuard` đã bật toàn cục**: mọi endpoint cần token, trừ endpoint đánh dấu `@Public()` (register, login, refresh, logout, API công khai của sản phẩm/danh mục). Nhóm `/users/*` chỉ ADMIN (xem `users.md`).

## Yêu cầu phía frontend

- **Mọi request tới API phải bật `withCredentials: true`** (axios) hoặc `credentials: 'include'` (fetch), nếu không
  trình duyệt không nhận/gửi cookie refresh khi frontend (`:5173`) gọi backend (`:3000`).
- Cookie refresh nằm ở **`path=/auth`**: trình duyệt chỉ gửi nó tới `/auth/*` (đủ cho `/auth/refresh` và `/auth/logout`).
- Lưu `accessToken` trong bộ nhớ (biến/state), **không** lưu `localStorage`; gửi qua header `Authorization: Bearer <accessToken>`.
- Khi API trả 401 với `Phiên đăng nhập đã hết hạn`: gọi `POST /auth/refresh` một lần, được access token mới thì gọi lại request cũ.
  Refresh cũng 401 thì đưa người dùng về trang đăng nhập.
- Refresh trả **429**, 5xx hoặc mất mạng: **giữ phiên**, không đăng xuất.
- Lỗi **429** có `retryAfterSeconds`: hiện thời gian chờ và khóa nút gửi.
- Nên gọi `POST /auth/refresh` khi tải lại trang để khôi phục phiên (access token không còn trong bộ nhớ).

## Token và cookie

| | Access token | Refresh token |
|---|---|---|
| Thời hạn | 15 phút (`JWT_ACCESS_EXPIRES_IN`) | 7 ngày không dùng (`JWT_REFRESH_EXPIRES_IN`), không vượt hạn phiên |
| Secret | `JWT_ACCESS_SECRET` | `JWT_REFRESH_SECRET` (khác access) |
| Payload | `{ sub, role, sid }` | `{ sub, sid, jti }` |
| Nơi chứa | Body response; client gửi qua `Authorization: Bearer` | Cookie `refresh_token` |

Cookie `refresh_token`: `HttpOnly`, `SameSite=Lax`, `Path=/auth`, `Secure` chỉ khi `NODE_ENV=production`,
`Expires` = lúc refresh token hết hạn.

- Mọi request có token đều được **tải lại user và phiên từ DB**: tài khoản bị khóa, phiên bị hủy thì token bị từ chối
  ngay (401), đổi `role` cũng có hiệu lực ngay.
- Thiếu một trong 4 biến `JWT_*` thì app **không khởi động** và báo rõ tên biến thiếu; hai secret trùng nhau cũng bị từ chối.

## Phiên đăng nhập

Mỗi lần đăng nhập tạo một dòng `auth_sessions` (một thiết bị/trình duyệt), id phiên là `sid` trong cả hai token.

- Phiên sống **tối đa 30 ngày** kể từ lúc đăng nhập, dùng liên tục cũng không gia hạn thêm.
- Chỉ lưu **bản băm SHA-256** của refresh token.
- **Xoay vòng:** mỗi lần refresh cấp token mới. Dùng lại token cũ → **hủy cả phiên** (`TOKEN_REUSE`).
- **Nhiều tab:** token vừa bị thay không quá **10 giây** vẫn nhận access token, nhưng server không đặt cookie mới.
  Đánh đổi: kẻ cắp token dùng nó trong đúng 10 giây đó lấy được một access token; và nếu mạng rớt đúng lúc trả cookie
  mới thì lần refresh sau phải đăng nhập lại.
- Phiên bị hủy khi: đăng xuất, đăng nhập lại trên cùng trình duyệt, Admin khóa tài khoản (mọi phiên), đặt lại mật khẩu (mọi phiên), token cũ bị dùng lại.
  Mở khóa tài khoản không làm phiên cũ sống lại.
- Phiên hết hạn hoặc đã hủy quá 7 ngày được xóa bởi tác vụ 3 giờ sáng.
- Token cấp **trước khi có bảng phiên** (không có `sid`) bị từ chối: phải đăng nhập lại một lần.

## Giới hạn tần suất và khóa đăng nhập

Rate limit theo IP (IPv6 gộp theo dải `/64`):

| Phạm vi | Mức |
|---|---|
| Mọi đường dẫn không có mức riêng (cộng dồn chung một bộ đếm) | 300 request/phút |
| `POST /auth/login` | 10/phút |
| `POST /auth/register` | 10/giờ |
| `POST /auth/refresh` | 30/phút |
| `POST /auth/forgot-password` | 5/giờ (thêm theo **email**: 1/phút và 5/giờ, xem dưới) |
| `POST /auth/reset-password` | 10/phút |
| `/health`, `/health/ready`, webhook SePay | Miễn |

**Khóa tạm:** 5 lần đăng nhập sai trong 15 phút với cùng **email + IP** thì khóa cặp đó 15 phút, kể cả khi nhập đúng.
Email không tồn tại cũng đếm; 403 (tài khoản bị khóa, mật khẩu đúng) không tính. Không đụng `isActive`. Không giới hạn
theo riêng email (người lạ có thể lợi dụng để khóa tài khoản người khác), nên dò mật khẩu từ nhiều IP chỉ bị rate limit.

Lỗi 429:

```json
{ "success": false, "statusCode": 429, "message": "...", "code": "LOGIN_LOCKED", "retryAfterSeconds": 900 }
```

| `code` | Nghĩa |
|---|---|
| `RATE_LIMITED` | Gọi quá nhanh từ IP này |
| `LOGIN_LOCKED` | Sai quá nhiều lần với email này từ IP này |

Số đếm lưu ở Redis. **Redis lỗi thì đếm tạm trong bộ nhớ của tiến trình** (đăng nhập vẫn chạy, có log cảnh báo); chỉ
đúng khi có một bản API. App vẫn cần Redis để khởi động. IP đọc đúng nhờ `trust proxy = 1` (đúng một proxy là Caddy);
thêm CDN phía trước thì phải cấu hình lại.

## Endpoint

| Method | Đường dẫn | Mô tả | Yêu cầu |
|---|---|---|---|
| POST | `/auth/register` | Đăng ký tài khoản CUSTOMER | Không |
| POST | `/auth/login` | Đăng nhập | Không |
| POST | `/auth/refresh` | Đổi cookie refresh lấy access token mới | Cookie `refresh_token` |
| POST | `/auth/logout` | Đăng xuất thiết bị hiện tại | Không (đọc cookie nếu có) |
| GET | `/auth/me` | User hiện tại | `Authorization: Bearer` |
| POST | `/auth/forgot-password` | Xin link đặt lại mật khẩu | Không |
| POST | `/auth/reset-password` | Đặt mật khẩu mới bằng token | Không (token trong body) |

### POST /auth/register

Body:

```json
{ "email": "a@gmail.com", "password": "123456", "name": "Nguyen A", "phone": "0900000000" }
```

- Chỉ `email` và `password` bắt buộc. `name` tùy chọn: bỏ trống thì lấy phần trước `@` của email.
- **Không có `role`**: gửi `role` → 400 `Trường role không được phép gửi lên`. Tài khoản luôn là `CUSTOMER`.
- Email được chuẩn hóa (bỏ khoảng trắng, chữ thường) trước khi kiểm tra trùng và lưu.
- Thành công: **201**, `data` là object User (xem `users.md`). **Không tự đăng nhập**, không có token/cookie.
- Lỗi: 400 (validate), 409 `Email này đã được sử dụng`, 429 `RATE_LIMITED`.

### POST /auth/login

Body: `{ "email": "a@gmail.com", "password": "123456" }`

Thành công **200** và set cookie `refresh_token`:

```json
{
  "success": true,
  "data": {
    "accessToken": "eyJhbGciOi...",
    "user": { "id": 1, "email": "a@gmail.com", "name": "Nguyen A", "phone": null, "avatarUrl": null, "role": "CUSTOMER", "isActive": true, "createdAt": "...", "updatedAt": "..." }
  }
}
```

| Status | Khi nào | `message` |
|---|---|---|
| 400 | Thiếu/sai định dạng body, trường lạ | `Dữ liệu không hợp lệ` (+ `errors`) |
| 401 | Sai mật khẩu **hoặc** email không tồn tại (cùng một câu) | `Email hoặc mật khẩu không đúng` |
| 403 | Mật khẩu đúng nhưng `isActive=false` | `Tài khoản đã bị khóa` |
| 429 | Gọi quá nhanh, hoặc sai quá nhiều lần | xem "Giới hạn tần suất" (`code`, `retryAfterSeconds`) |

Thứ tự kiểm tra: tìm user → so mật khẩu (không có user vẫn so với hash giả để thời gian phản hồi không lộ email nào tồn tại)
→ rồi mới kiểm tra khóa. Vì vậy 403 chỉ lộ ra cho người biết đúng mật khẩu. Login không đặt giới hạn độ dài mật khẩu.

### POST /auth/refresh

Không cần body. Đọc cookie `refresh_token`.

- Thành công: **200**, `data: { "accessToken": "..." }`, thường kèm cookie `refresh_token` mới (xem "Nhiều tab" ở trên).
- 401 `Bạn chưa đăng nhập hoặc phiên đăng nhập không hợp lệ`: thiếu cookie, token sai/giả (kể cả dùng access token làm
  refresh), phiên đã hủy hoặc hết hạn, token cũ bị dùng lại, user không còn tồn tại hoặc bị khóa.
- 401 `Phiên đăng nhập đã hết hạn`: refresh token hết hạn → đăng nhập lại.
- 429 `RATE_LIMITED`.

### POST /auth/logout

Không cần body, **không cần access token** (hết hạn vẫn đăng xuất được). **200**,
`data: { "message": "Đăng xuất thành công" }`, hủy phiên của cookie và xóa cookie `refresh_token`. Access token và
refresh token của phiên đó mất hiệu lực ngay; các thiết bị khác không bị ảnh hưởng.

### GET /auth/me

Header `Authorization: Bearer <accessToken>`.

- Thành công: **200**, `data` là object User hiện tại (không có `password`), gồm `avatarUrl` (`string | null`).
  Đổi ảnh đại diện bằng `PATCH /users/me/avatar` (xem `users.md`), rồi gọi lại `/auth/me` sẽ thấy `avatarUrl` mới.
- 401 `Bạn chưa đăng nhập hoặc phiên đăng nhập không hợp lệ` (thiếu/sai token, user bị khóa/xóa) hoặc
  401 `Phiên đăng nhập đã hết hạn` (access token quá 15 phút → gọi `/auth/refresh`).

### POST /auth/forgot-password

Body `{ "email": "a@b.com" }`. **Luôn** trả 200 với cùng một câu, dù email có tài khoản, không có hay bị khóa:

```json
{ "success": true, "data": { "message": "Nếu email này có tài khoản, chúng tôi đã gửi liên kết đặt lại mật khẩu. Vui lòng kiểm tra hộp thư." } }
```

- Áp dụng cho cả ba role. Tài khoản bị khóa không nhận thư.
- Giới hạn theo email (1/phút, 5/giờ) áp cả cho email không tồn tại; vượt thì **vẫn 200 nhưng không gửi**.
- Link: `FRONTEND_URL/reset-password#token=...` (phần sau `#` không gửi lên máy chủ nên không vào log truy cập).
  Frontend đọc token rồi xóa ngay khỏi thanh địa chỉ.
- Token 32 byte ngẫu nhiên, sinh trong worker; DB chỉ lưu SHA-256 (`users.passwordResetTokenHash`), hạn 15 phút tính từ lúc yêu cầu.
  Mỗi user một link còn hiệu lực: link mới làm link cũ mất hiệu lực.

### POST /auth/reset-password

Body `{ "token": "...", "password": "..." }` (mật khẩu tối thiểu 6 ký tự). Thành công (200): đổi mật khẩu, hủy token,
**thu hồi mọi phiên** (`PASSWORD_RESET`), gỡ khóa đăng nhập do nhập sai của IP đang gọi. Không tự đăng nhập.

| Lỗi | Khi nào |
|---|---|
| 400 `code: RESET_TOKEN_INVALID` | Token sai, hết hạn hoặc đã dùng |
| 403 `Tài khoản đã bị khóa` | Tài khoản bị khóa sau khi xin link |

## Validate

Message tiếng Việt, lỗi theo từng trường trong `errors` (xem `users.md`).

### RegisterDto

| Trường | Bắt buộc | Quy tắc | Message khi sai |
|---|---|---|---|
| `email` | Có | Đúng định dạng email | `Email không đúng định dạng` |
| `password` | Có | Chuỗi, tối thiểu 6 ký tự | `Mật khẩu phải là chuỗi`, `Mật khẩu phải có ít nhất 6 ký tự` |
| `name` | Không | Chuỗi, không rỗng nếu có gửi | `Họ tên phải là chuỗi`, `Họ tên không được để trống` |
| `phone` | Không | Số di động VN như `users.md` | `Số điện thoại không đúng định dạng Việt Nam` |

### LoginDto

| Trường | Bắt buộc | Quy tắc | Message khi sai |
|---|---|---|---|
| `email` | Có | Đúng định dạng email | `Email không đúng định dạng` |
| `password` | Có | Chuỗi, không rỗng (không giới hạn độ dài tối thiểu) | `Mật khẩu phải là chuỗi`, `Mật khẩu không được để trống` |

## Dùng guard cho endpoint khác (backend)

Xem mục "Quy ước Auth" trong `CLAUDE.md`. Tóm tắt:

```ts
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles('ADMIN', 'STAFF')
@Get()
findAll(@CurrentUser() user: AuthUser) { ... }
```

## Tạo ADMIN đầu tiên

Đặt `ADMIN_EMAIL`, `ADMIN_PASSWORD` trong `.env.development` rồi chạy `npx prisma db seed` (production: `.env.production` và `npm run db:seed:prod`). Chạy lại an toàn: email đã có thì bỏ qua,
không ghi đè mật khẩu.
