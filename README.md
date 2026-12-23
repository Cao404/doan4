# Hệ thống Quản lý Gửi Xe Tháng Chung Cư (`doan4`)

Hệ thống quản lý vận hành bãi gửi xe tháng cho chung cư theo kiến trúc 3 tầng gồm: **Backend API** (`Node.js` + `TypeScript` + `Express` + `Prisma` + `MySQL/MariaDB`), **Web Admin** (`React` + `Vite` + `Fluent UI` + `Three.js` 3D) và **Ứng dụng di động Bảo vệ & Cư dân** (`Expo React Native`).

## 1. Cấu trúc thư mục

```text
d:\BTL_đoan4
├── backend/       # REST API (/api/v1), Prisma ORM, kiểm soát đồng thời & kiểm thử hệ thống
├── web-admin/     # Cổng quản trị BQL (14 trang chức năng + 10 mô phỏng 3D tương tác)
├── app-baove/     # Ứng dụng di động cho Bảo vệ trực cổng (quét QR) và Cư dân
├── docs/          # Đặc tả thiết kế, kế hoạch triển khai và lộ trình hoàn thiện
├── BUSINESS_AUDIT_2026-10-11.md  # Biên bản rà soát nghiệp vụ & quy tắc vận hành
└── AGENTS.md      # Quy chuẩn vận hành và kiểm chứng của dự án
```

## 2. Phân quyền và vai trò người dùng

| Vai trò | Nền tảng sử dụng | Chức năng chính |
| --- | --- | --- |
| `ADMIN` | Web Admin | Toàn quyền quản trị, tạo/sửa/khóa tài khoản nhân sự (bảo toàn tối thiểu 1 ADMIN hoạt động), xem Nhật ký kiểm toán (`AuditLog`). |
| `MANAGER` | Web Admin | Quản lý căn hộ, cư dân, phương tiện, bãi xe, gói cước, bảng giá, duyệt/từ chối hồ sơ đăng ký, thu tiền/hoàn tiền, khóa/mở khóa/hủy vé, xác minh xe ra thủ công, xử lý vi phạm, phát thông báo BQL, xem & xuất báo cáo CSV. |
| `GUARD` | App di động (`app-baove`) | Chọn bãi đang trực, nhập cổng và biển số thực tế, xác thực QR vào/ra bãi, tra cứu phương tiện, xem lịch sử ca trực và lập biên bản vi phạm. |
| `RESIDENT` | App di động (`app-baove`) | Đăng ký tài khoản cư dân, quản lý phương tiện, đăng ký gói gửi xe mới hoặc gia hạn vé, xem mã QR vé tháng, báo mất QR/tạo lại QR, xem lịch sử ra vào, vi phạm và thông báo. |

## 3. Quy tắc nghiệp vụ cốt lõi

- **Hiệu lực vé theo khoảng nửa mở `[startDate, endDate)`**: tính theo tháng lịch múi giờ Việt Nam (UTC+7), chặn ngày cuối tháng an toàn; vé gia hạn nối tiếp đúng `endDate` của vé trước đó, không chồng lấn.
- **Kiểm soát sức chứa và giao dịch đồng thời**: khóa bi quan theo bãi/xe/hồ sơ trong transaction MariaDB khi duyệt đăng ký, thu tiền phát hành vé, hủy yêu cầu hoặc quét xe vào/ra; sử dụng các khóa duy nhất (`openRequestKey`, `activeVehicleKey`, `openVehicleKey`, `paidRegistrationKey`, `idempotencyKey`, `checkInRequestKey`, `checkOutRequestKey`, `dedupKey`) để chống trùng lặp khi retry mạng.
- **Quy tắc ra/vào bãi an toàn**: xe đang gửi dài ngày không bị tự động giải phóng chỗ khi quá 24 giờ; vé hết hạn vẫn được phép đối chiếu cho xe đang trong bãi ra ngoài (`mode: OUT`) nhưng bị chặn khi vào (`mode: IN`).
- **Hoàn tiền & xác minh xe ra**: chặn hoàn tiền khi xe vẫn còn lượt chưa ra khỏi bãi; hoàn tiền chuyển hồ sơ sang `CANCELLED` và thu hồi vé (`REVOKED`); mọi thao tác nhạy cảm đều ghi dấu vết trong bảng `AuditLog`.
- **Chi tiết đầy đủ**: xem [BUSINESS_AUDIT_2026-10-11.md](BUSINESS_AUDIT_2026-10-11.md).

## 4. Yêu cầu môi trường & cài đặt

- **Node.js**: >= 20 LTS (khuyến nghị Node 22/24)
- **Cơ sở dữ liệu**: MySQL 8+ hoặc MariaDB 10.6+

### 4.1. Cài đặt Backend

```powershell
cd backend
npm install
```

Tạo tệp `backend/.env` với các biến môi trường bắt buộc (theo `backend/src/config/env.ts`):

```env
NODE_ENV=development
PORT=4000
DB_HOST=127.0.0.1
DB_PORT=3306
DB_USER=root
DB_PASSWORD=your_password
DB_NAME=parking_management
DATABASE_URL="mysql://root:your_password@127.0.0.1:3306/parking_management"
JWT_ACCESS_SECRET=replace_with_at_least_32_characters_secret_key_1
JWT_REFRESH_SECRET=replace_with_at_least_32_characters_secret_key_2
ACCESS_TOKEN_EXPIRES_IN=15m
REFRESH_TOKEN_EXPIRES_DAYS=7
CORS_ORIGINS=http://localhost:5173
CRON_ENABLED=true
```

Khởi tạo Prisma Client, migrate database, nạp dữ liệu mẫu và chạy server:

```powershell
npm run prisma:generate
npm run prisma:migrate
npm run prisma:seed
npm run dev
```

- API cơ sở: `http://localhost:4000/api/v1`
- Tài liệu Swagger UI: `http://localhost:4000/api-docs`
- Kiểm tra sức khỏe hệ thống: `http://localhost:4000/health` và `http://localhost:4000/health/live`

### 4.2. Cài đặt Web Admin

```powershell
cd web-admin
npm install
npm run dev
```

Mặc định chạy tại `http://localhost:5173` (có thể cấu hình biến `VITE_API_URL` nếu đổi địa chỉ Backend).

### 4.3. Cài đặt Ứng dụng di động (`app-baove`)

```powershell
cd app-baove
npm install
npm start
```

Kiểm tra sức khỏe cấu hình Expo hoặc kiểm thử build Android:

```powershell
npm run doctor
npm run build:check
```

## 5. Tài khoản mẫu sau khi chạy `prisma:seed`

Mật khẩu chung cho toàn bộ tài khoản dữ liệu mẫu: `Parking@123` (chỉ dùng cho môi trường cục bộ/demo).

| Vai trò | Email đăng nhập |
| --- | --- |
| Quản trị viên (`ADMIN`) | `admin@parking.local` |
| Quản lý (`MANAGER`) | `manager1@parking.local`, `manager2@parking.local` |
| Bảo vệ (`GUARD`) | `guard1@parking.local`, `guard2@parking.local` |
| Cư dân (`RESIDENT`) | `resident1@parking.local` → `resident5@parking.local` |

## 6. Kiểm thử tự động (bắt buộc trước khi commit/push)

Bộ kiểm thử chạy trên một **database tạm biệt lập** (`test_<DB_NAME>_<uuid>`) và tự động dọn sạch sau khi hoàn tất, tuyệt đối không làm ảnh hưởng dữ liệu demo.

```powershell
cd backend
npm run check        # prisma generate + typecheck + eslint + toàn bộ integration/real-world tests
npm run test:system  # chạy full kiểm thử backend + build/smoke/business-flow Web Admin + API smoke Mobile
npm run audit:data   # kiểm toán chỉ đọc toàn vẹn dữ liệu trên database hiện tại
```
