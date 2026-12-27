# Tài liệu Kiến trúc Bảo mật, Khóa đồng thời & Kiểm toán giao dịch (`doan4`)

Tài liệu này đặc tả các cơ chế bảo mật tầng API, kiểm soát truy cập theo vai trò (RBAC & chống IDOR), chiến lược chống race condition bằng khóa bi quan MariaDB kết hợp khóa duy nhất nghiệp vụ, và ma trận dấu vết kiểm toán (`AuditLog`) của hệ thống **Quản lý gửi xe tháng chung cư**. Mọi thông số được đối chiếu trực tiếp với mã nguồn tại `backend/src/` và `backend/prisma/schema.prisma`.

---

## 1. Bảo mật xác thực & quản lý phiên (`JWT` + `bcrypt` + Rotation)

### 1.1. Băm mật khẩu (`bcrypt` cost 12)
- Mọi mật khẩu khi đăng ký (`authService.register`), tạo tài khoản quản trị/cư dân (`userService.create`, `residentService.create`) hoặc đổi mật khẩu (`authService.changePassword`) đều được băm bằng `bcrypt.hash(password, 12)`.
- Chính sách đổi mật khẩu bắt buộc:
  - Xác thực `currentPassword` bằng `bcrypt.compare`.
  - Yêu cầu `newPassword` dài 8–72 ký tự (tránh giới hạn cắt 72 byte của bcrypt) và khác mật khẩu cũ.
  - Thu hồi toàn bộ `RefreshToken` đang mở (`revokedAt = now`) và cập nhật mật khẩu mới trong cùng một transaction `prisma.$transaction`, đồng thời ghi `AuditLog` (`USER_CHANGE_PASSWORD`).

### 1.2. Access Token & Refresh Token Rotation
- **Access Token (JWT)**: Ký bằng `JWT_ACCESS_SECRET` (yêu cầu tối thiểu 32 ký tự trong `backend/src/config/env.ts`), mang payload `{ sub, role, type: 'access' }`, thời hạn mặc định `ACCESS_TOKEN_EXPIRES_IN = '15m'`. Middleware `authenticate` kiểm tra `type === 'access'` và truy vấn lại `User` + `Resident` từ DB để bảo đảm tài khoản hoặc hồ sơ cư dân bị khóa (`LOCKED`/`INACTIVE`) bị chặn ngay lập tức.
- **Refresh Token (Opaque Random + SHA-256)**: Sinh từ `randomToken()` (`crypto.randomBytes(32).toString('hex')` — 64 ký tự hex), chỉ lưu mã băm SHA-256 (`tokenHash`) vào bảng `RefreshToken` với thời hạn mặc định `REFRESH_TOKEN_EXPIRES_DAYS = 7`.
- **Rotation chống dùng lại token (Replay Protection)**: Khi gọi `POST /api/v1/auth/refresh`, hệ thống thực hiện trong transaction cập nhật điều kiện nguyên tử (`updateMany` với `id`, `revokedAt: null`, `expiresAt > now`) để gán `revokedAt` và `replacedByHash` sang token mới. Nếu `claimed.count !== 1`, hệ thống từ chối ngay với mã `401 REFRESH_TOKEN_REUSED`.
- **Quản lý phiên chủ động**:
  - `GET /api/v1/auth/sessions` trả về số phiên hoạt động (`activeCount`) và danh sách `{ id, createdAt, expiresAt }`, tuyệt đối không trả về `tokenHash`.
  - `POST /api/v1/auth/logout-all` thu hồi toàn bộ phiên chưa thu hồi của chính tài khoản trong transaction và ghi `AuditLog` (`USER_LOGOUT_ALL`).

```mermaid
sequenceDiagram
    autonumber
    actor Client as Web Admin / Mobile App
    participant API as AuthService
    participant DB as MariaDB (RefreshToken)

    Client->>API: POST /auth/refresh (rawToken)
    API->>API: tokenHash = SHA256(rawToken)
    API->>DB: Tìm RefreshToken theo tokenHash
    alt Token đã thu hồi / hết hạn / user bị khóa
        API-->>Client: 401 INVALID_REFRESH_TOKEN
    else Hợp lệ
        API->>DB: BEGIN TRANSACTION
        API->>DB: UPDATE RefreshToken SET revokedAt=now, replacedByHash=nextHash WHERE id=? AND revokedAt IS NULL AND expiresAt>now
        alt claimed.count != 1 (gửi trùng / replay)
            API-->>Client: 401 REFRESH_TOKEN_REUSED
        else claimed.count == 1
            API->>DB: INSERT RefreshToken(userId, nextHash, expiresAt)
            API->>DB: COMMIT
            API-->>Client: 200 { accessToken, refreshToken: nextRaw }
        end
    end
```

---

## 2. Bảo vệ tầng HTTP, Rate Limiting & Kiểm soát dữ liệu đầu vào

- **Security Headers (`helmet`)**: Bật `helmet()` mặc định trên `Express 5` (`backend/src/app.ts`) và `app.set('trust proxy', 1)` để lấy đúng IP client sau reverse proxy.
- **CORS nghiêm ngặt**: Kiểm tra `origin` theo danh sách phân tách dấu phẩy trong `env.CORS_ORIGINS` với `credentials: true`.
- **Giới hạn kích thước payload**: `express.json({ limit: '1mb' })`.
- **Rate Limiting nhánh xác thực**: Gắn `express-rate-limit` cho toàn bộ `/api/v1/auth` với cửa sổ `15 phút`, giới hạn tối đa `100` yêu cầu mỗi IP (`standardHeaders: 'draft-8'`, `legacyHeaders: false`).
- **Xác thực schema bằng Zod (`validate.middleware.ts`)**: Mọi `body`, `query`, `params` đều đi qua Zod schema trước khi vào controller. Các trường ngày nghiệp vụ (`businessDate`, `reportDate`) kiểm tra ngày lịch hợp lệ (chặn ngày giả như `2026-02-30`) và chuẩn hóa múi giờ `UTC+7`.
- **Chống lộ thông tin nội bộ (`error.middleware.ts`)**: Lỗi nghiệp vụ trả qua `AppError` với cấu trúc chuẩn `{ success: false, message, errorCode, errors }`; lỗi bất thường không rò rỉ stack trace ra client.

---

## 3. Phân quyền RBAC & Phòng chống IDOR theo vai trò

Hệ thống áp dụng kiểm soát 2 lớp: middleware `authorize(...roles)` tại `backend/src/routes/index.ts` và kiểm tra quyền sở hữu tài nguyên trong từng service.

| Nhóm tài nguyên | `RESIDENT` | `GUARD` | `MANAGER` | `ADMIN` | Cơ chế chống IDOR / Ràng buộc sở hữu |
|---|---|---|---|---|---|
| Hồ sơ cá nhân (`/auth/me`, `/sessions`, `/change-password`, `/logout-all`) | Chính mình | Chính mình | Chính mình | Chính mình | Lấy `req.auth.userId` từ JWT; `PATCH /auth/me` chỉ nhận `fullName`, `phone` (`.strict()`, chặn tự nâng `role`/`status`). |
| Tài khoản hệ thống (`/users`) | Cấm | Cấm | Cấm | Toàn quyền | Bảo vệ không cho tự hạ quyền hoặc khóa tài khoản `ADMIN` đang hoạt động cuối cùng. |
| Cư dân & Phương tiện (`/residents`, `/vehicles`) | Chỉ xem/sửa của mình | Cấm | Toàn quyền | Toàn quyền | Kiểm tra `residentId === auth.residentId`; với `RESIDENT` bỏ qua/chặn ghi đè `residentId` của người khác. |
| Đăng ký gửi xe (`/registrations`) | Tạo & xem/hủy của mình | Cấm | Xem, duyệt, từ chối, hủy | Xem, duyệt, từ chối, hủy | `assertAccess(auth, row.residentId)` trong `registrationService`; `RESIDENT` không được tự duyệt hoặc từ chối. |
| Thanh toán (`/payments`) | Chỉ xem giao dịch của mình | Cấm | Xem & xác nhận thu/hoàn tiền | Xem & xác nhận thu/hoàn tiền | `assertAccess(auth, row.registration.residentId)`; chỉ `MANAGER`/`ADMIN` được xác nhận `PAID`/`REFUNDED`. |
| Vé tháng & QR (`/tickets`) | Xem, lấy QR, gia hạn, báo mất, cấp lại QR của mình | Cấm (chỉ quét qua `/parking/*`) | Xem, khóa, mở khóa, hủy, cấp lại QR | Xem, khóa, mở khóa, hủy, cấp lại QR | `assertOwner(auth, row)` kiểm tra `row.vehicle.residentId === auth.residentId`; bảo vệ tra cứu biển số không lộ `qrToken`. |
| Vận hành cổng (`/parking/*`) | Chỉ xem lịch sử lượt của mình | Tra cứu biển số, verify QR, check-in, check-out, xem lượt | Toàn quyền + manual-checkout, correct | Toàn quyền + manual-checkout, correct | `parkingService.list` tự lọc `vehicle.residentId === auth.residentId` cho `RESIDENT`; hiệu chỉnh giờ cấm đóng/mở phiên trái phép. |
| Vi phạm (`/violations`) | Chỉ xem biên bản xe của mình | Xem & lập biên bản | Toàn quyền + xử lý (`resolve`) | Toàn quyền + xử lý (`resolve`) | `violationService.get` kiểm tra `row.vehicle.residentId === auth.residentId` với `RESIDENT`. |
| Thông báo (`/notifications`) | Xem & đánh dấu đã đọc của chính mình | Xem & đánh dấu đã đọc của chính mình | Xem, đọc & phát thông báo `broadcast` | Xem, đọc & phát thông báo `broadcast` | Truy vấn và cập nhật luôn gắn điều kiện `userId: auth.userId`. |
| Báo cáo & Kiểm toán (`/reports/*`, `/audit-logs`) | Cấm | Cấm | Chỉ `/reports/*` | Toàn quyền (`/reports/*` & `/audit-logs`) | Riêng `GET /api/v1/audit-logs` giới hạn chặt chỉ vai trò `ADMIN`. |

---

## 4. Chống Race Condition: Khóa bi quan MariaDB & Unique Keys

Mọi nghiệp vụ cạnh tranh (đăng ký, duyệt giữ chỗ, thu tiền cấp vé, quét QR vào/ra bãi, xử lý vi phạm) đều chạy dưới mức cô lập `ReadCommitted` (`transactionOptions = { isolationLevel: 'ReadCommitted', maxWait: 10000, timeout: 20000 }`) với thứ tự khóa nhất quán để loại bỏ deadlock:

### 4.1. Thứ tự khóa bi quan (`SELECT ... FOR UPDATE`)
- Quy tắc vàng trong `backend/src/services/business-rules.ts`: **Luôn khóa `Vehicle` trước (`lockVehicle`), rồi mới khóa `ParkingArea` (`lockArea`), sau đó khóa `ParkingRegistration` hoặc `ParkingPlan`**.
- Cả luồng `registrationService.create`, `registrationService.approve`, `paymentService.create`, `paymentService.updateStatus`, `parkingService.checkIn`, `parkingService.checkOut`, `ticketService.setStatus` đều tuân theo đúng thứ tự `Vehicle -> ParkingArea -> Registration`, đảm bảo hai request đồng thời trên cùng một xe hoặc cùng một bãi xe luôn tuần tự hóa an toàn.

### 4.2. Khóa duy nhất nghiệp vụ trong MariaDB (`backend/prisma/schema.prisma`)

| Bảng | Cột Unique Key | Quy ước giá trị khi hoạt động | Giá trị khi giải phóng | Mục đích chống race condition |
|---|---|---|---|---|
| `ParkingRegistration` | `openRequestKey` | `OPEN:${vehicleId}` | `null` (`CANCELLED`, `REJECTED` hoặc đã phát hành vé) | Chặn 1 xe có nhiều hồ sơ `PENDING`/`APPROVED` mở cùng lúc. |
| `Payment` | `paidRegistrationKey` | `PAID:${registrationId}` | `null` (`PENDING`, `FAILED`, `REFUNDED`) | Bảo đảm mỗi hồ sơ đăng ký chỉ có tối đa 1 giao dịch `PAID` ở mọi thời điểm. |
| `Payment` | `idempotencyKey` | Mã client gửi (8–100 ký tự) | Không đổi | Chống thu tiền lặp khi mạng chập chờn; trả lại kết quả cũ nếu khớp tham số, trả `409 IDEMPOTENCY_KEY_REUSED` nếu khác hồ sơ/phương thức. |
| `ParkingTicket` | `activeVehicleKey` | `ACTIVE:${vehicleId}` | `null` (`PENDING`, `EXPIRED`, `REVOKED`, `CANCELLED`) | Đảm bảo tại một thời điểm mỗi xe chỉ có tối đa 1 vé chiếm quyền lưu hành (`ACTIVE` hoặc `LOCKED` còn hạn). |
| `ParkingSession` | `openVehicleKey` | `PARKING:${vehicleId}` | `null` (`COMPLETED`, `ABNORMAL` đã đóng) | Chặn check-in 2 lần liên tiếp khiến 1 xe mở 2 phiên `PARKING` song song. |
| `ParkingSession` | `checkInRequestKey` / `checkOutRequestKey` | `requestId` của thiết bị cổng | Không đổi | Đảm bảo idempotency cho thao tác quét QR vào/ra bãi của bảo vệ. |
| `Violation` | `dedupKey` | `requestId` khi lập biên bản | Không đổi | Ngăn tạo trùng biên bản vi phạm khi bảo vệ bấm gửi nhiều lần. |
| `Notification` | `dedupKey` | VD `payment-paid:${id}`, `qr-lost:${id}:${qrVersion}` | Không đổi | Ngăn gửi trùng thông báo sự kiện cùng ngữ cảnh. |

### 4.3. Đồng bộ toàn vẹn dữ liệu chỉ đọc (`npm run audit:data`)
- Script `backend/scripts/audit-data.ts` hỗ trợ chế độ `--json` để rà soát định kỳ không làm thay đổi dữ liệu: phát hiện phiên `ABNORMAL` chưa đóng, thanh toán `PAID` thiếu vé, hồ sơ `CANCELLED` có thanh toán `PAID`, xung đột sức chứa đỉnh, vé trùng khoảng thời gian, sai lệch `openVehicleKey` so với trạng thái `PARKING`, vé `ACTIVE` thiếu `activeVehicleKey`, và thống kê `AuditLog` theo hành động.

---

## 5. Ma trận sự kiện kiểm toán (`AuditLog`)

Mọi thao tác thay đổi trạng thái quan trọng đều ghi `AuditLog` qua `auditService.record(actor, input, tx)` ngay bên trong transaction nghiệp vụ (đảm bảo giao dịch thành công thì dấu vết kiểm toán luôn tồn tại):

| Đối tượng (`entity`) | Hành động (`action`) | Nguồn phát sinh | Dữ liệu bổ sung chính (`reason` / `metadata`) |
|---|---|---|---|
| `User` | `ACCOUNT_CREATE`, `ACCOUNT_UPDATE`, `USER_CHANGE_PASSWORD`, `USER_UPDATE_PROFILE`, `USER_LOGOUT_ALL` | Quản trị tài khoản & người dùng tự thao tác | `revokedSessions`, cờ thay đổi `fullNameChanged`/`phoneChanged`, role/status mới |
| `Resident` | `RESIDENT_CREATE`, `RESIDENT_UPDATE` | Quản lý cư dân | Thông tin liên kết căn hộ / trạng thái |
| `ParkingArea` | `AREA_UPDATE` | Quản lý bãi xe | Thay đổi sức chứa / trạng thái |
| `PriceConfig` | `PRICE_CREATE`, `PRICE_UPDATE`, `PRICE_DELETE` | Quản lý bảng giá | Gói xe, bãi xe áp dụng, đơn giá |
| `ParkingRegistration` | `REGISTRATION_CREATE`, `REGISTRATION_APPROVE`, `REGISTRATION_REJECT`, `REGISTRATION_CANCEL`, `REGISTRATION_EXPIRED`, `RENEWAL_CANCELLED_WITH_PREVIOUS_TICKET` | Luồng đăng ký, duyệt, tự hủy gia hạn khi hủy vé gốc | `reason` (khi từ chối/hủy tự động), `previousTicketId` |
| `Payment` | `PAYMENT_CREATE`, `PAYMENT_CONFIRM`, `PAYMENT_PAID`, `PAYMENT_FAILED`, `PAYMENT_REFUNDED` | Thu tiền & chuyển trạng thái giao dịch | `status`, `registrationId` |
| `ParkingTicket` | `TICKET_ACTIVATE`, `TICKET_EXPIRE`, `TICKET_LOCKED`, `TICKET_ACTIVE`, `TICKET_CANCELLED`, `QR_LOST`, `QR_REGENERATE` | Cron/sync vé, khóa/mở/hủy vé, báo mất & cấp lại QR | `reason` khóa hoặc lý do mất QR |
| `ParkingSession` | `PARKING_CHECK_IN`, `PARKING_CHECK_OUT`, `PARKING_MANUAL_CHECKOUT`, `PARKING_CORRECTION` | Cổng quét QR & hiệu chỉnh quản lý | `gate`, `expiredTicket`, `reason`, `before` & `changes` |
| `Violation` | `VIOLATION_CREATE`, `VIOLATION_UPDATE`, `VIOLATION_RESOLVE` | Lập, sửa, xử lý vi phạm | `reason` (mô tả/hướng xử lý), `metadata` các trường sửa |
| `Notification` | `NOTIFICATION_BROADCAST` | Ban quản lý phát thông báo hàng loạt | `audience`, `type`, `recipientCount` |
