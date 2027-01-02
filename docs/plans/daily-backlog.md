# Lộ trình hoàn thiện đồ án 80 hạng mục (`doan4`)

Danh sách **80 hạng mục kỹ thuật thật** nhằm nâng cấp toàn diện đồ án **Quản lý gửi xe tháng chung cư** (Backend, Web Admin 3D, App Bảo vệ & Cư dân, kiểm thử tự động, bảo mật và hồ sơ bảo vệ). Tác vụ hằng ngày (`Commit & Push Đồ Án Hằng Ngày`) sẽ thực hiện tuần tự **5 mục chưa hoàn thành (`- [ ]`) mỗi ngày**, chạy kiểm thử bắt buộc `npm run check` và `npm run test:system` trước khi push lên `origin/main` (mục tiêu tổng cộng > 80 commit thật có chất lượng).

## Quy tắc thực hiện

- Triển khai tuần tự từng mục: code/test/tài liệu đạt tiêu chí → đánh dấu `- [x]` kèm `*(Hoàn thành: YYYY-MM-DD)*` → `git add` đúng đường dẫn tệp → `git commit` theo Conventional Commits tiếng Việt.
- Mỗi ngày thực hiện tối đa **5 mục** (= 5 commit thật). Sau khi hoàn tất 5 mục cục bộ, chạy `npm run check` rồi `npm run test:system` trong `backend/`; đạt 100% mới `git push origin main`.
- Tuyệt đối không tạo commit rỗng, không sửa giả, không commit `.env`, `node_modules`, `dist`, `build`, `tests/artifacts` hay khóa bí mật.

---

## Đợt 1 (Mục 1–10): Tài liệu nền tảng & Xác thực tài khoản an toàn

- [x] **Mục 1 — Tài liệu tổng quan dự án (`README.md`) & lộ trình hoàn thiện (`docs/plans/daily-backlog.md`)** *(Hoàn thành: 2026-12-23)*
  - **Phạm vi**: `README.md`, `docs/plans/daily-backlog.md`.
  - **Tiêu chí**: Hoàn thiện hướng dẫn cài đặt, phân quyền, quy tắc nghiệp vụ, tài khoản mẫu và kiểm thử biệt lập.

- [x] **Mục 2 — Tài liệu kiến trúc hệ thống & sơ đồ Mermaid cho báo cáo đồ án** *(Hoàn thành: 2026-12-23)*
  - **Phạm vi**: `docs/architecture/system-design.md`.
  - **Nội dung**: Sơ đồ kiến trúc 3 tầng, sơ đồ ERD đủ 14 bảng đối chiếu `backend/prisma/schema.prisma`, sơ đồ Use Case 4 vai trò và 3 sơ đồ Sequence (Đăng ký–Duyệt–Thu tiền–Cấp QR; Quét QR vào/ra bãi; Xác minh xe ra–Hoàn tiền).
  - **Commit gợi ý**: `docs(architecture): bổ sung tài liệu kiến trúc 3 tầng, sơ đồ ERD, Use Case và Sequence`

- [x] **Mục 3 — API đổi mật khẩu an toàn (`POST /api/v1/auth/change-password`) + kiểm thử tích hợp** *(Hoàn thành: 2026-12-23)*
  - **Phạm vi**: `backend/src/validators/schemas.ts`, `backend/src/services/auth.service.ts`, `backend/src/controllers/controllers.ts`, `backend/src/routes/index.ts`, `backend/src/config/swagger.ts`, `backend/tests/integration.test.ts`.
  - **Nội dung**: Xác thực `currentPassword` bằng `bcrypt.compare`, yêu cầu `newPassword` dài 8–72 ký tự và khác mật khẩu cũ, băm cost 12, thu hồi toàn bộ `RefreshToken` đang mở trong cùng `prisma.$transaction`, ghi `AuditLog` (`USER_CHANGE_PASSWORD`), cập nhật Swagger và thêm test tích hợp.
  - **Commit gợi ý**: `feat(backend): thêm API đổi mật khẩu an toàn, thu hồi refresh token và test tích hợp`

- [x] **Mục 4 — Hộp thoại đổi mật khẩu trên thanh tiêu đề Web Admin** *(Hoàn thành: 2026-12-23)*
  - **Phạm vi**: `web-admin/src/services/authApi.js`, `web-admin/src/components/layout/Header.jsx`.
  - **Nội dung**: Thêm `changePassword` trong `authApi.js`; thêm nút "Đổi mật khẩu" cạnh thông báo trên `Header.jsx` mở `FormDialog`, kiểm tra mật khẩu mới ≥ 8 ký tự và khớp xác nhận trước khi gọi API, báo toast thành công/lỗi rõ ràng.
  - **Commit gợi ý**: `feat(web-admin): thêm hộp thoại đổi mật khẩu trên thanh tiêu đề quản trị`

- [x] **Mục 5 — Chức năng đổi mật khẩu tại màn hình tài khoản `app-baove` & smoke test** *(Hoàn thành: 2026-12-23)*
  - **Phạm vi**: `app-baove/src/api/auth.api.js`, `app-baove/src/screens/resident/HomeScreens.jsx`, `app-baove/tests/api-smoke.mjs`.
  - **Nội dung**: Thêm `authApi.changePassword` trong `auth.api.js`; thêm khu vực đổi mật khẩu trên `ProfileScreen` cho cả Cư dân và Bảo vệ; kiểm chứng API đổi mật khẩu (và đổi lại về mật khẩu gốc) trong `api-smoke.mjs`.
  - **Commit gợi ý**: `feat(app-baove): thêm chức năng đổi mật khẩu tại màn hình tài khoản và smoke test`

- [x] **Mục 6 — API danh sách phiên đăng nhập hoạt động & đăng xuất mọi thiết bị** *(Hoàn thành: 2026-12-24)*
  - **Phạm vi**: `backend/src/services/auth.service.ts`, `backend/src/controllers/controllers.ts`, `backend/src/routes/index.ts`, `backend/src/config/swagger.ts`, `backend/tests/integration.test.ts`.
  - **Nội dung**: Thêm `GET /api/v1/auth/sessions` (trả về số lượng và thời điểm tạo/hết hạn các `RefreshToken` chưa thu hồi, tuyệt đối không lộ `tokenHash`) và `POST /api/v1/auth/logout-all` (thu hồi toàn bộ refresh token của tài khoản hiện tại + ghi `AuditLog`). Kèm test tích hợp.
  - **Commit gợi ý**: `feat(backend): thêm API xem phiên đăng nhập và đăng xuất mọi thiết bị`

- [x] **Mục 7 — Tích hợp quản lý phiên & đăng xuất mọi thiết bị trên Web Admin** *(Hoàn thành: 2026-12-24)*
  - **Phạm vi**: `web-admin/src/services/authApi.js`, `web-admin/src/components/layout/Header.jsx`.
  - **Nội dung**: Gọi `GET /api/v1/auth/sessions` và `POST /api/v1/auth/logout-all` từ menu/hộp thoại bảo mật tài khoản trên `Header.jsx`, cho phép quản trị viên thu hồi toàn bộ phiên đang đăng nhập trên thiết bị khác và đăng xuất ngay.
  - **Commit gợi ý**: `feat(web-admin): tích hợp xem số phiên hoạt động và đăng xuất mọi thiết bị`

- [x] **Mục 8 — Nút đăng xuất mọi thiết bị trên `ProfileScreen` ứng dụng di động** *(Hoàn thành: 2026-12-24)*
  - **Phạm vi**: `app-baove/src/api/auth.api.js`, `app-baove/src/screens/resident/HomeScreens.jsx`.
  - **Nội dung**: Hiển thị số phiên đăng nhập đang hoạt động (gọi `GET /api/v1/auth/sessions`) và bổ sung nút "Đăng xuất mọi thiết bị" (có hộp thoại xác nhận) gọi `POST /api/v1/auth/logout-all` trước khi xóa phiên cục bộ.
  - **Commit gợi ý**: `feat(app-baove): bổ sung hiển thị phiên hoạt động và đăng xuất mọi thiết bị`

- [x] **Mục 9 — API cập nhật hồ sơ cá nhân tài khoản đang đăng nhập (`PATCH /api/v1/auth/me`)** *(Hoàn thành: 2026-12-24)*
  - **Phạm vi**: `backend/src/validators/schemas.ts`, `backend/src/services/auth.service.ts`, `backend/src/controllers/controllers.ts`, `backend/src/routes/index.ts`, `backend/src/config/swagger.ts`, `backend/tests/integration.test.ts`.
  - **Nội dung**: Cho phép người dùng đang đăng nhập cập nhật `fullName` và `phone` của chính mình (kiểm tra trùng `phone` trả 409, không cho tự đổi `role`/`status`, ghi `AuditLog`). Kèm test tích hợp.
  - **Commit gợi ý**: `feat(backend): thêm API tự cập nhật hồ sơ cá nhân PATCH /auth/me và test`

- [x] **Mục 10 — Hộp thoại cập nhật hồ sơ cá nhân cho nhân sự trên Web Admin** *(Hoàn thành: 2026-12-24)*
  - **Phạm vi**: `web-admin/src/services/authApi.js`, `web-admin/src/context/AuthContext.jsx`, `web-admin/src/components/layout/Header.jsx`.
  - **Nội dung**: Thêm `updateProfile` trong `authApi.js` và hộp thoại cập nhật họ tên/SĐT cho tài khoản quản trị đang đăng nhập trên `Header.jsx`, đồng bộ lại `user` trong `AuthContext`.
  - **Commit gợi ý**: `feat(web-admin): thêm hộp thoại cập nhật thông tin cá nhân tài khoản quản trị`

---

## Đợt 2 (Mục 11–20): Đối soát dữ liệu, CSV an toàn & Nhật ký kiểm toán nâng cao

- [x] **Mục 11 — Tiện ích xuất CSV chuẩn UTF-8 BOM chống CSV Formula Injection** *(Hoàn thành: 2026-12-25)*
  - **Phạm vi**: `web-admin/src/utils/exportCsv.js`, `web-admin/src/pages/Reports/index.jsx`.
  - **Nội dung**: Tạo module `exportCsv(filename, rows)` thêm BOM `\uFEFF`, chuẩn hóa dấu ngoặc kép, và thêm tiền tố an toàn `'` cho các ô chuỗi bắt đầu bằng `=`, `+`, `-`, `@`, `\t`, `\r`. Thay thế hàm xuất CSV nội tuyến trong `Reports/index.jsx`.
  - **Commit gợi ý**: `refactor(web-admin): tách tiện ích xuất CSV an toàn chống formula injection`

- [x] **Mục 12 — Xuất CSV đối soát cho Nhật ký kiểm toán (`AuditLogs`)** *(Hoàn thành: 2026-12-25)*
  - **Phạm vi**: `web-admin/src/pages/AuditLogs/index.jsx`.
  - **Nội dung**: Thêm nút "Xuất CSV" sử dụng `exportCsv` xuất đúng danh sách bản ghi kiểm toán đang lọc (Thời điểm, Người thao tác, Vai trò, Hành động, Đối tượng, Lý do).
  - **Commit gợi ý**: `feat(web-admin): bổ sung xuất CSV đối soát tại trang nhật ký kiểm toán`

- [x] **Mục 13 — Xuất CSV đối soát cho danh sách Lượt ra vào (`ParkingSessions`)** *(Hoàn thành: 2026-12-25)*
  - **Phạm vi**: `web-admin/src/pages/ParkingSessions/index.jsx`.
  - **Nội dung**: Thêm nút "Xuất CSV" sử dụng `exportCsv` xuất danh sách lượt vào/ra theo bộ lọc hiện tại (Mã lượt, Biển số, Bãi xe, Cổng vào/ra, Giờ vào/ra, Trạng thái, Ghi chú).
  - **Commit gợi ý**: `feat(web-admin): bổ sung xuất CSV đối soát tại trang lượt ra vào`

- [x] **Mục 14 — Xuất CSV đối soát cho giao dịch Thanh toán (`Payments`)** *(Hoàn thành: 2026-12-25)*
  - **Phạm vi**: `web-admin/src/pages/Payments/index.jsx`.
  - **Nội dung**: Thêm nút "Xuất CSV" xuất các giao dịch thu tiền/hoàn tiền theo bộ lọc hiện tại (Mã thanh toán, Biển số, Cư dân, Số tiền, Phương thức, Trạng thái, Thời điểm thu).
  - **Commit gợi ý**: `feat(web-admin): bổ sung xuất CSV đối soát giao dịch tại trang thanh toán`

- [x] **Mục 15 — Xuất CSV danh sách Vé tháng (`Tickets`)** *(Hoàn thành: 2026-12-25)*
  - **Phạm vi**: `web-admin/src/pages/Tickets/index.jsx`.
  - **Nội dung**: Thêm nút "Xuất CSV" xuất danh sách vé tháng đang hiển thị (Mã vé, Biển số, Cư dân, Bãi xe, Gói, Hiệu lực từ/đến, Giá vé, Trạng thái).
  - **Commit gợi ý**: `feat(web-admin): bổ sung xuất CSV danh sách vé tháng theo bộ lọc`

- [x] **Mục 16 — Bộ lọc server-side cho API Nhật ký kiểm toán (`GET /api/v1/audit-logs`)** *(Hoàn thành: 2026-12-26)*
  - **Phạm vi**: `backend/src/validators/schemas.ts`, `backend/src/services/audit.service.ts`, `backend/src/controllers/controllers.ts`, `backend/src/routes/index.ts`, `backend/tests/integration.test.ts`.
  - **Nội dung**: Hỗ trợ query tùy chọn `entity`, `action`, `from`, `to` (chuẩn múi giờ UTC+7, validate `from <= to`), giữ nguyên tương thích ngược khi không truyền query. Bổ sung test tích hợp kiểm chứng các bộ lọc.
  - **Commit gợi ý**: `feat(backend): hỗ trợ lọc khoảng ngày, đối tượng và hành động cho API audit-logs`

- [x] **Mục 17 — Giao diện lọc khoảng ngày & loại hành động trên trang `AuditLogs`** *(Hoàn thành: 2026-12-27)*
  - **Phạm vi**: `web-admin/src/services/auditApi.js`, `web-admin/src/pages/AuditLogs/index.jsx`.
  - **Nội dung**: Truyền tham số `entity`, `action`, `from`, `to` lên `getAuditLogs`, thêm ô chọn Từ ngày / Đến ngày, nút Lọc & Đặt lại trên trang `AuditLogs`.
  - **Commit gợi ý**: `feat(web-admin): bổ sung bộ lọc khoảng ngày và hành động trên trang nhật ký kiểm toán`

- [x] **Mục 18 — Hộp thoại xem chi tiết bản ghi kiểm toán (JSON `metadata`) trên `AuditLogs`** *(Hoàn thành: 2026-12-27)*
  - **Phạm vi**: `web-admin/src/pages/AuditLogs/index.jsx`, `web-admin/src/styles.css`.
  - **Nội dung**: Thêm nút "Chi tiết" ở mỗi dòng bảng `AuditLogs` mở Dialog hiển thị đầy đủ thông tin người thực hiện, đối tượng, lý do và khối `<pre>` định dạng đẹp dữ liệu JSON `metadata`.
  - **Commit gợi ý**: `feat(web-admin): thêm hộp thoại xem chi tiết metadata cho bản ghi kiểm toán`

- [x] **Mục 19 — Nâng cấp script kiểm toán dữ liệu `backend/scripts/audit-data.ts`** *(Hoàn thành: 2026-12-27)*
  - **Phạm vi**: `backend/scripts/audit-data.ts`.
  - **Nội dung**: Hỗ trợ cờ `--json` xuất báo cáo máy đọc được, bổ sung kiểm tra chỉ đọc đối với `openVehicleKey` lệch trạng thái `PARKING`, vé `ACTIVE` bị mất `activeVehicleKey`, và đếm tổng số `AuditLog` theo hành động.
  - **Commit gợi ý**: `feat(backend): mở rộng script audit-data hỗ trợ xuất JSON và kiểm tra khóa toàn vẹn`

- [x] **Mục 20 — Tài liệu quy chuẩn bảo mật, khóa đồng thời & kiểm toán giao dịch** *(Hoàn thành: 2026-12-27)*
  - **Phạm vi**: `docs/architecture/security-and-audit.md`.
  - **Nội dung**: Tài liệu hóa cơ chế JWT access/refresh rotation, bcrypt cost 12, rate limiting, chống IDOR theo vai trò, khóa bi quan MariaDB + unique keys chống race condition, và ma trận sự kiện `AuditLog`.
  - **Commit gợi ý**: `docs(security): bổ sung tài liệu kiến trúc bảo mật, chống race condition và kiểm toán`

---

## Đợt 3 (Mục 21–30): Nâng cấp API lọc dữ liệu & phân tích báo cáo chuyên sâu

- [x] **Mục 21 — Hỗ trợ lọc server-side cho `GET /api/v1/parking/sessions`** *(Hoàn thành: 2026-12-28)*
  - **Phạm vi**: `backend/src/validators/schemas.ts`, `backend/src/services/parking.service.ts`, `backend/src/controllers/controllers.ts`, `backend/src/routes/index.ts`, `backend/tests/integration.test.ts`.
  - **Nội dung**: Cho phép lọc tùy chọn `status`, `areaId`, `from`, `to` trên `GET /api/v1/parking/sessions` vẫn bảo toàn phạm vi sở hữu của `RESIDENT`. Thêm test tích hợp.
  - **Commit gợi ý**: `feat(backend): thêm bộ lọc trạng thái, bãi xe và khoảng ngày cho API lượt ra vào`

- [x] **Mục 22 — Hỗ trợ lọc server-side cho `GET /api/v1/registrations`** *(Hoàn thành: 2026-12-28)*
  - **Phạm vi**: `backend/src/validators/schemas.ts`, `backend/src/services/registration.service.ts`, `backend/src/controllers/controllers.ts`, `backend/src/routes/index.ts`, `backend/tests/integration.test.ts`.
  - **Nội dung**: Hỗ trợ lọc tùy chọn `status`, `type` (`NEW`/`RENEWAL`), `areaId` trên `GET /api/v1/registrations`, giữ nguyên quyền chỉ xem hồ sơ của chính mình với `RESIDENT`. Thêm test tích hợp.
  - **Commit gợi ý**: `feat(backend): thêm bộ lọc trạng thái, loại hồ sơ và bãi xe cho API đăng ký`

- [x] **Mục 23 — Hỗ trợ lọc server-side cho `GET /api/v1/payments`** *(Hoàn thành: 2026-12-28)*
  - **Phạm vi**: `backend/src/validators/schemas.ts`, `backend/src/services/payment.service.ts`, `backend/src/controllers/controllers.ts`, `backend/src/routes/index.ts`, `backend/tests/integration.test.ts`.
  - **Nội dung**: Hỗ trợ lọc tùy chọn `status`, `method`, `from`, `to` trên `GET /api/v1/payments`, giữ đúng ràng buộc quyền sở hữu của `RESIDENT`. Thêm test tích hợp.
  - **Commit gợi ý**: `feat(backend): thêm bộ lọc trạng thái, phương thức và kỳ thu tiền cho API thanh toán`

- [x] **Mục 24 — Hỗ trợ lọc server-side cho `GET /api/v1/tickets`** *(Hoàn thành: 2026-12-28)*
  - **Phạm vi**: `backend/src/validators/schemas.ts`, `backend/src/services/ticket.service.ts`, `backend/src/controllers/controllers.ts`, `backend/src/routes/index.ts`, `backend/tests/integration.test.ts`.
  - **Nội dung**: Hỗ trợ lọc tùy chọn `status`, `areaId`, `expiringDays` (vé còn hiệu lực sắp hết hạn trong N ngày) trên `GET /api/v1/tickets`. Thêm test tích hợp.
  - **Commit gợi ý**: `feat(backend): thêm bộ lọc trạng thái, bãi xe và vé sắp hết hạn cho API vé tháng`

- [x] **Mục 25 — Hỗ trợ lọc server-side cho `GET /api/v1/violations`** *(Hoàn thành: 2026-12-28)*
  - **Phạm vi**: `backend/src/validators/schemas.ts`, `backend/src/services/violation.service.ts`, `backend/src/controllers/controllers.ts`, `backend/src/routes/index.ts`, `backend/tests/integration.test.ts`.
  - **Nội dung**: Hỗ trợ lọc tùy chọn `status`, `type`, `from`, `to` trên `GET /api/v1/violations`, bảo toàn phạm vi sở hữu theo vai trò. Thêm test tích hợp.
  - **Commit gợi ý**: `feat(backend): thêm bộ lọc trạng thái, loại vi phạm và thời gian cho API vi phạm`

- [x] **Mục 26 — API xu hướng doanh thu theo ngày (`GET /api/v1/reports/revenue-trend`)** *(Hoàn thành: 2026-12-29)*
  - **Phạm vi**: `backend/src/services/report.service.ts`, `backend/src/controllers/controllers.ts`, `backend/src/routes/index.ts`, `backend/src/config/swagger.ts`, `backend/tests/integration.test.ts`.
  - **Nội dung**: Tổng hợp tổng tiền thực thu (`PAID`) và số giao dịch theo từng ngày (múi giờ UTC+7) dựa trên `reportQuery` (`from`, `to`, `vehicleType`). Kèm test tích hợp.
  - **Commit gợi ý**: `feat(backend): thêm API thống kê xu hướng doanh thu theo ngày`

- [x] **Mục 27 — API khung giờ cao điểm vào/ra bãi (`GET /api/v1/reports/peak-hours`)** *(Hoàn thành: 2026-12-29)*
  - **Phạm vi**: `backend/src/services/report.service.ts`, `backend/src/controllers/controllers.ts`, `backend/src/routes/index.ts`, `backend/src/config/swagger.ts`, `backend/tests/integration.test.ts`.
  - **Nội dung**: Tổng hợp số lượt check-in và check-out theo 24 khung giờ (00h–23h theo UTC+7) theo bộ lọc `reportQuery`. Kèm test tích hợp.
  - **Commit gợi ý**: `feat(backend): thêm API phân tích khung giờ cao điểm ra vào bãi xe`

- [x] **Mục 28 — API dự báo công suất đặt chỗ 30 ngày tới (`GET /api/v1/reports/capacity-forecast`)** *(Hoàn thành: 2026-12-29)*
  - **Phạm vi**: `backend/src/services/report.service.ts`, `backend/src/controllers/controllers.ts`, `backend/src/routes/index.ts`, `backend/src/config/swagger.ts`, `backend/tests/integration.test.ts`.
  - **Nội dung**: Dựa trên các vé đang hiệu lực/chờ hiệu lực và hồ sơ đã duyệt còn hạn thanh toán, tính công suất chiếm chỗ đỉnh từng bãi xe cho 30 ngày tới để BQL chủ động điều phối. Kèm test tích hợp.
  - **Commit gợi ý**: `feat(backend): thêm API dự báo công suất đặt chỗ 30 ngày tới theo bãi xe`

- [x] **Mục 29 — API đếm số thông báo chưa đọc (`GET /api/v1/notifications/unread-count`)** *(Hoàn thành: 2026-12-29)*
  - **Phạm vi**: `backend/src/services/notification.service.ts`, `backend/src/controllers/controllers.ts`, `backend/src/routes/index.ts`, `backend/src/config/swagger.ts`, `backend/tests/integration.test.ts`.
  - **Nội dung**: Trả về `{ unreadCount }` nhanh bằng `prisma.notification.count` để Header Web Admin và App di động cập nhật badge mà không phải tải hàng trăm bản ghi. Kèm test tích hợp.
  - **Commit gợi ý**: `feat(backend): thêm API đếm nhanh số thông báo chưa đọc`

- [x] **Mục 30 — Hoàn thiện đặc tả OpenAPI 3.0 & kiểm thử hợp đồng Swagger/Health** *(Hoàn thành: 2026-12-30)*
  - **Phạm vi**: `backend/src/config/swagger.ts`, `backend/tests/openapi-contract.test.ts`.
  - **Nội dung**: Bổ sung mô tả tiếng Việt, tham số query và schema chi tiết cho mọi endpoint trong `swagger.ts`; viết `openapi-contract.test.ts` đối chiếu 100% tuyến trong `routes/index.ts` đều có trong `swaggerDocument` và kiểm thử `/health/live`, `/health`, `/api-docs`.
  - **Commit gợi ý**: `test(backend): hoàn thiện OpenAPI 3.0 và thêm kiểm thử hợp đồng Swagger`

---

## Đợt 4 (Mục 31–40): Bộ kiểm thử đơn vị (Unit Tests) & phủ kín biên nghiệp vụ Backend

- [x] **Mục 31 — Unit test cho tiện ích thời gian UTC+7 (`backend/src/utils/date.ts`)** *(Hoàn thành: 2026-12-30)*
  - **Phạm vi**: `backend/tests/unit/date.test.ts`.
  - **Nội dung**: Kiểm thử toàn diện `addMonths`, ngày 31/01 + 1 tháng (năm thường và năm nhuận), biên múi giờ UTC+7, và các hàm so sánh khoảng ngày nghiệp vụ.
  - **Commit gợi ý**: `test(backend): bổ sung unit test cho tiện ích xử lý ngày tháng UTC+7`

- [x] **Mục 32 — Unit test cho tiện ích bảo mật (`backend/src/utils/security.ts`)** *(Hoàn thành: 2026-12-30)*
  - **Phạm vi**: `backend/tests/unit/security.test.ts`.
  - **Nội dung**: Kiểm thử sinh mã định danh (`code`), chuẩn hóa biển số xe (`normalizePlate` nếu có), băm token SHA-256 ổn định và độ dài/tính duy nhất của `randomToken`.
  - **Commit gợi ý**: `test(backend): bổ sung unit test cho tiện ích bảo mật và chuẩn hóa dữ liệu`

- [x] **Mục 33 — Unit test cho lớp lỗi & phản hồi chuẩn (`app-error.ts`, `response.ts`)** *(Hoàn thành: 2026-12-30)*
  - **Phạm vi**: `backend/tests/unit/response-error.test.ts`.
  - **Nội dung**: Kiểm thử cấu trúc `AppError`, helper `notFound`, `forbidden`, `conflict` (nếu có) và hàm `ok` định dạng `{ success, message, data }`.
  - **Commit gợi ý**: `test(backend): bổ sung unit test cho AppError và helper phản hồi HTTP`

- [x] **Mục 34 — Unit test Zod schema nhóm tài khoản, cư dân, căn hộ, phương tiện** *(Hoàn thành: 2026-12-30)*
  - **Phạm vi**: `backend/tests/unit/schemas-core.test.ts`.
  - **Nội dung**: Kiểm thử các ca hợp lệ, cắt khoảng trắng, chuyển chuỗi rỗng thành `undefined`/`null`, chặn email/SĐT sai định dạng và mật khẩu quá ngắn trong `validators/schemas.ts`.
  - **Commit gợi ý**: `test(backend): bổ sung unit test Zod schema cho tài khoản, cư dân, căn hộ và xe`

- [x] **Mục 35 — Unit test Zod schema nhóm gói cước, bảng giá, đăng ký, thanh toán** *(Hoàn thành: 2026-12-31)*
  - **Phạm vi**: `backend/tests/unit/schemas-billing.test.ts`.
  - **Nội dung**: Kiểm thử `businessDate` chặn ngày lịch không tồn tại (VD `2026-02-30`), giá âm bị từ chối, `idempotencyKey` tối thiểu 8 ký tự và enum phương thức/trạng thái thanh toán.
  - **Commit gợi ý**: `test(backend): bổ sung unit test Zod schema cho gói cước, bảng giá và thanh toán`

- [x] **Mục 36 — Unit test Zod schema nhóm QR, lượt ra vào, vi phạm, thông báo & báo cáo** *(Hoàn thành: 2026-12-31)*
  - **Phạm vi**: `backend/tests/unit/schemas-ops.test.ts`.
  - **Nội dung**: Kiểm thử `notificationBroadcast` ràng buộc `areaId`/`residentId` theo `audience`, `reportQuery` chặn `from > to`, `manualCheckoutBody` và `sessionCorrectionBody`.
  - **Commit gợi ý**: `test(backend): bổ sung unit test Zod schema cho vận hành cổng, thông báo và báo cáo`

- [x] **Mục 37 — Unit test các quy tắc thuần trong `business-rules.ts`** *(Hoàn thành: 2026-12-31)*
  - **Phạm vi**: `backend/tests/unit/business-rules.test.ts`.
  - **Nội dung**: Kiểm thử các hàm tính toán thuần (đỉnh sức chứa theo nhiều khoảng giao nhau `[start, end)`, quy tắc khoảng liền kề không tính chồng lấn, các điều kiện truy vấn phiên mở).
  - **Commit gợi ý**: `test(backend): bổ sung unit test quy tắc tính đỉnh công suất và khoảng hiệu lực vé`

- [x] **Mục 38 — Test tích hợp chuỗi gia hạn nối tiếp & thu hồi độc lập vé gốc** *(Hoàn thành: 2026-12-31)*
  - **Phạm vi**: `backend/tests/real-world.test.ts`.
  - **Nội dung**: Kiểm chứng kịch bản vé gốc gia hạn thành vé kế tiếp đã thanh toán, sau đó hủy vé gốc vẫn bảo toàn quyền sử dụng của vé gia hạn đã trả tiền (đúng quy tắc vận hành).
  - **Commit gợi ý**: `test(backend): bổ sung test tích hợp bảo toàn vé gia hạn khi hủy vé gốc`

- [x] **Mục 39 — Test tích hợp phát thông báo BQL cho cả 5 nhóm đối tượng** *(Hoàn thành: 2026-12-31)*
  - **Phạm vi**: `backend/tests/real-world.test.ts`.
  - **Nội dung**: Kiểm chứng `POST /api/v1/notifications/broadcast` cho đủ `ALL_RESIDENTS`, `AREA_RESIDENTS`, `EXPIRING_RESIDENTS`, `ALL_GUARDS`, `RESIDENT` cùng kiểm tra quyền từ chối `GUARD`/`RESIDENT`.
  - **Commit gợi ý**: `test(backend): bổ sung test tích hợp phát thông báo BQL cho 5 nhóm đối tượng`

- [x] **Mục 40 — Test tích hợp tra cứu biển số bảo vệ & bảo vệ tài khoản ADMIN cuối cùng** *(Hoàn thành: 2027-01-02)*
  - **Phạm vi**: `backend/tests/real-world.test.ts`.
  - **Nội dung**: Kiểm chứng `GET /api/v1/parking/vehicles/lookup` trả đúng trạng thái vé/phiên đang đỗ mà không lộ `qrToken`; kiểm chứng chặn khóa/hạ quyền tài khoản `ADMIN` hoạt động duy nhất.
  - **Commit gợi ý**: `test(backend): bổ sung test tra cứu biển số cổng và quy tắc bảo toàn ADMIN cuối`

---

## Đợt 5 (Mục 41–50): Nâng cấp phân tích & trải nghiệm quản trị trên Web Admin

- [ ] **Mục 41 — Biểu đồ xu hướng doanh thu theo ngày trên trang `Reports`**
  - **Phạm vi**: `web-admin/src/services/reportApi.js`, `web-admin/src/pages/Reports/index.jsx`, `web-admin/src/styles.css`.
  - **Nội dung**: Gọi `GET /api/v1/reports/revenue-trend` theo bộ lọc đang áp dụng, hiển thị biểu đồ cột trực quan doanh thu theo ngày kèm số giao dịch và tổng hợp kỳ.
  - **Commit gợi ý**: `feat(web-admin): thêm biểu đồ xu hướng doanh thu theo ngày tại trang báo cáo`

- [ ] **Mục 42 — Biểu đồ khung giờ cao điểm vào/ra bãi trên trang `Reports`**
  - **Phạm vi**: `web-admin/src/services/reportApi.js`, `web-admin/src/pages/Reports/index.jsx`, `web-admin/src/styles.css`.
  - **Nội dung**: Gọi `GET /api/v1/reports/peak-hours` hiển thị phân bố lượt vào/ra theo khung giờ 00h–23h giúp BQL bố trí nhân sự bảo vệ giờ cao điểm.
  - **Commit gợi ý**: `feat(web-admin): thêm biểu đồ khung giờ cao điểm vào ra bãi tại trang báo cáo`

- [ ] **Mục 43 — Cảnh báo dự báo công suất 30 ngày tới trên `Dashboard` & `ParkingAreas`**
  - **Phạm vi**: `web-admin/src/services/reportApi.js`, `web-admin/src/pages/Dashboard/index.jsx`, `web-admin/src/pages/ParkingAreas/index.jsx`.
  - **Nội dung**: Gọi `GET /api/v1/reports/capacity-forecast` hiển thị tỉ lệ đặt chỗ đỉnh dự báo từng bãi xe, làm nổi bật các bãi sắp chạm ngưỡng ≥ 85% sức chứa.
  - **Commit gợi ý**: `feat(web-admin): hiển thị dự báo công suất đỉnh 30 ngày tới cho các bãi xe`

- [ ] **Mục 44 — Tối ưu badge thông báo trên `Header.jsx` bằng API `unread-count`**
  - **Phạm vi**: `web-admin/src/services/notificationApi.js`, `web-admin/src/components/layout/Header.jsx`.
  - **Nội dung**: Dùng `GET /api/v1/notifications/unread-count` thay cho tải toàn bộ danh sách thông báo mỗi lần đổi trang trên `Header.jsx`.
  - **Commit gợi ý**: `perf(web-admin): dùng API unread-count để tối ưu bộ đếm thông báo trên header`

- [ ] **Mục 45 — Bộ lọc bãi xe, trạng thái và khoảng ngày trên trang `ParkingSessions`**
  - **Phạm vi**: `web-admin/src/services/sessionApi.js`, `web-admin/src/pages/ParkingSessions/index.jsx`.
  - **Nội dung**: Kết nối query `status`, `areaId`, `from`, `to` vào `getSessions`, thêm thanh lọc trực quan giúp BQL tra soát nhanh lượt xe theo ngày và bãi.
  - **Commit gợi ý**: `feat(web-admin): nâng cấp bộ lọc bãi xe, trạng thái và ngày cho trang lượt ra vào`

- [ ] **Mục 46 — Bộ lọc vé sắp hết hạn & bãi xe trên trang `Tickets`**
  - **Phạm vi**: `web-admin/src/services/ticketApi.js`, `web-admin/src/pages/Tickets/index.jsx`.
  - **Nội dung**: Kết nối query `status`, `areaId`, `expiringDays` vào `getTickets`, thêm chip lọc nhanh "Sắp hết hạn 7 ngày / 15 ngày / 30 ngày".
  - **Commit gợi ý**: `feat(web-admin): thêm bộ lọc nhanh vé sắp hết hạn và theo bãi xe trên trang vé tháng`

- [ ] **Mục 47 — Bộ lọc phương thức thanh toán & khoảng ngày trên trang `Payments`**
  - **Phạm vi**: `web-admin/src/services/registrationApi.js` (hoặc service thanh toán tương ứng), `web-admin/src/pages/Payments/index.jsx`.
  - **Nội dung**: Thêm lọc theo `status`, `method` (`CASH`/`BANK_TRANSFER`), `from`, `to` và hiển thị dòng tổng tiền thực thu theo bộ lọc hiện tại.
  - **Commit gợi ý**: `feat(web-admin): thêm bộ lọc kỳ thu tiền, phương thức và tổng hợp doanh thu trên trang thanh toán`

- [ ] **Mục 48 — Bộ lọc trạng thái, loại vi phạm và tổng hợp tiền phạt trên `Violations`**
  - **Phạm vi**: `web-admin/src/services/violationApi.js`, `web-admin/src/pages/Violations/index.jsx`.
  - **Nội dung**: Kết nối query lọc `status`, `type`, `from`, `to` và hiển thị tóm tắt số biên bản chưa xử lý / tổng mức phạt đang lọc.
  - **Commit gợi ý**: `feat(web-admin): thêm bộ lọc nâng cao và tổng hợp tiền phạt tại trang vi phạm`

- [ ] **Mục 49 — Bổ sung nút "Đặt lại bộ lọc" & đếm tiêu chí trên `Toolbar.jsx`**
  - **Phạm vi**: `web-admin/src/components/common/Toolbar.jsx`, `web-admin/src/styles.css`.
  - **Nội dung**: Cho phép các trang truyền prop `onReset` và `activeFilterCount` để người dùng xóa nhanh mọi bộ lọc bằng 1 cú nhấn.
  - **Commit gợi ý**: `feat(web-admin): bổ sung nút đặt lại nhanh bộ lọc dùng chung trên Toolbar`

- [ ] **Mục 50 — Bổ sung nút "Thử lại" khi lỗi tải dữ liệu trên `useResource` & `DataTable`**
  - **Phạm vi**: `web-admin/src/hooks/useResource.js`, `web-admin/src/components/common/DataTable.jsx`.
  - **Nội dung**: Chuẩn hóa hiển thị trạng thái lỗi kèm nút "Thử lại" và hỗ trợ hủy cập nhật state khi unmount để tránh cảnh báo rò rỉ bộ nhớ.
  - **Commit gợi ý**: `refactor(web-admin): nâng cao độ ổn định cho useResource và bổ sung thử lại khi lỗi`

---

## Đợt 6 (Mục 51–60): Khả năng tiếp cận (A11y), Hiệu năng 3D & Kiểm thử E2E Web Admin

- [ ] **Mục 51 — Chuẩn hóa thuộc tính ARIA cho thông báo toast, badge và header**
  - **Phạm vi**: `web-admin/src/context/ToastContext.jsx`, `web-admin/src/components/common/StatusBadge.jsx`, `web-admin/src/components/layout/Header.jsx`.
  - **Nội dung**: Thêm `role="status"` / `aria-live="polite"`, nhãn tiếng Việt cho biểu tượng và nút điều hướng theo chuẩn WCAG 2.2 AA.
  - **Commit gợi ý**: `fix(web-admin): chuẩn hóa thuộc tính ARIA cho toast, status badge và header`

- [ ] **Mục 52 — Cải thiện truy cập bàn phím và liên kết thông báo lỗi trên Dialog**
  - **Phạm vi**: `web-admin/src/components/common/FormDialog.jsx`, `web-admin/src/components/common/ConfirmDialog.jsx`.
  - **Nội dung**: Gắn `role="alert"` cho thông báo lỗi trong form, tự đưa focus an toàn và đảm bảo mọi nút thao tác có nhãn tiếp cận rõ ràng.
  - **Commit gợi ý**: `fix(web-admin): cải thiện khả năng tiếp cận bàn phím và thông báo lỗi cho hộp thoại`

- [ ] **Mục 53 — Tối ưu GPU trên `Stage3DCanvas.jsx` khi ẩn tab & hỗ trợ `prefers-reduced-motion`**
  - **Phạm vi**: `web-admin/src/components/three/Stage3DCanvas.jsx`.
  - **Nội dung**: Tạm dừng vòng lặp `requestAnimationFrame` khi `document.hidden` là `true` để giảm tải CPU/GPU, và giảm tốc độ chuyển động tự động khi người dùng bật `prefers-reduced-motion`.
  - **Commit gợi ý**: `perf(web-admin): tạm dừng render 3D khi ẩn tab và tôn trọng prefers-reduced-motion`

- [ ] **Mục 54 — Nút ẩn/hiện khung mô phỏng 3D lưu cấu hình cá nhân trên `Scene3DLoader.jsx`**
  - **Phạm vi**: `web-admin/src/components/three/Scene3DLoader.jsx`, `web-admin/src/styles.css`.
  - **Nội dung**: Cho phép nhân viên bật/tắt nhanh chế độ hiển thị cảnh 3D (lưu vào `localStorage`) giúp làm việc nhanh trên máy cấu hình thấp hoặc màn hình nhỏ.
  - **Commit gợi ý**: `feat(web-admin): thêm tùy chọn ẩn hiện mô phỏng 3D lưu trong localStorage`

- [ ] **Mục 55 — Nâng cấp fallback an toàn khi trình duyệt không hỗ trợ WebGL trong `Scene3DLoader.jsx`**
  - **Phạm vi**: `web-admin/src/components/three/Scene3DLoader.jsx`.
  - **Nội dung**: Bổ sung kiểm tra ngữ cảnh WebGL và `ErrorBoundary` hiển thị thông báo tiếng Việt thân thiện kèm nút thử tải lại, tuyệt đối không làm trắng trang quản trị.
  - **Commit gợi ý**: `fix(web-admin): tăng cường ErrorBoundary và fallback khi trình duyệt không hỗ trợ WebGL`

- [ ] **Mục 56 — Hoàn thiện `aria-current` và tối ưu menu thu gọn di động trên `Sidebar.jsx`**
  - **Phạm vi**: `web-admin/src/components/layout/Sidebar.jsx`, `web-admin/src/styles.css`.
  - **Nội dung**: Đánh dấu `aria-current="page"` cho mục đang chọn, tự đóng drawer trên màn hình nhỏ khi chuyển trang và hỗ trợ đóng bằng phím `Escape`.
  - **Commit gợi ý**: `fix(web-admin): bổ sung aria-current và đóng menu di động bằng phím Escape trên Sidebar`

- [ ] **Mục 57 — Bảo vệ hàm định dạng tiền tệ & ngày giờ trước dữ liệu rỗng/không hợp lệ**
  - **Phạm vi**: `web-admin/src/utils/formatCurrency.js`, `web-admin/src/utils/formatDate.js`.
  - **Nội dung**: Xử lý an toàn `null`, `undefined`, `NaN`, chuỗi ngày không hợp lệ trả về dấu `-` hoặc `0 đ` nhất quán, không bao giờ hiển thị `NaN` hay `Invalid Date` trên giao diện.
  - **Commit gợi ý**: `fix(web-admin): xử lý an toàn giá trị rỗng và ngày không hợp lệ trong hàm định dạng`

- [ ] **Mục 58 — Bảng tra cứu phím tắt & điều hướng nhanh trong Web Admin**
  - **Phạm vi**: `web-admin/src/components/common/ShortcutHelpDialog.jsx`, `web-admin/src/components/layout/Header.jsx`.
  - **Nội dung**: Nhấn phím `?` (khi không gõ trong input) hoặc nút trợ giúp trên Header mở hộp thoại liệt kê phím tắt điều hướng nhanh giữa các phân hệ chính.
  - **Commit gợi ý**: `feat(web-admin): thêm hộp thoại trợ giúp phím tắt và điều hướng nhanh`

- [ ] **Mục 59 — Mở rộng Playwright smoke test kiểm soát lỗi console & nút bảo mật tài khoản**
  - **Phạm vi**: `web-admin/tests/smoke.mjs`.
  - **Nội dung**: Tự động bắt mọi `pageerror` / `console.error` nghiêm trọng trong suốt quá trình duyệt 14 route và xác minh hộp thoại đổi mật khẩu mở/đóng bình thường.
  - **Commit gợi ý**: `test(web-admin): mở rộng smoke test kiểm soát lỗi console và hộp thoại đổi mật khẩu`

- [ ] **Mục 60 — Mở rộng Playwright business-flow test cho luồng lọc kiểm toán & xuất CSV**
  - **Phạm vi**: `web-admin/tests/business-flow.mjs`.
  - **Nội dung**: Bổ sung bước đăng nhập ADMIN, lọc `AuditLogs` theo đối tượng/ngày, mở chi tiết metadata và kích hoạt kiểm chứng tải file CSV không lỗi.
  - **Commit gợi ý**: `test(web-admin): bổ sung kịch bản kiểm thử E2E lọc nhật ký kiểm toán và xuất CSV`

---

## Đợt 7 (Mục 61–70): Hoàn thiện ứng dụng di động Bảo vệ & Cư dân (`app-baove`)

- [ ] **Mục 61 — Thẻ thống kê nhanh ca trực hôm nay trên `GuardHistoryScreen`**
  - **Phạm vi**: `app-baove/src/screens/guard/GuardScreens.jsx`.
  - **Nội dung**: Tính và hiển thị số lượt vào trong ngày, xe đang trong bãi và lượt đã ra ngay đầu màn hình lịch sử ca trực của bảo vệ.
  - **Commit gợi ý**: `feat(app-baove): thêm bảng tóm tắt nhanh số lượt vào ra trên lịch sử ca trực bảo vệ`

- [ ] **Mục 62 — Khung tra cứu nhanh theo biển số xe trên màn hình bảo vệ**
  - **Phạm vi**: `app-baove/src/api/mobile.api.js`, `app-baove/src/screens/guard/GuardScreens.jsx`.
  - **Nội dung**: Kết nối `GET /api/v1/parking/vehicles/lookup` giúp bảo vệ tra cứu nhanh thông tin vé tháng và trạng thái đang đỗ của phương tiện khi cần đối chiếu trực tiếp tại cổng.
  - **Commit gợi ý**: `feat(app-baove): bổ sung tra cứu nhanh phương tiện theo biển số cho bảo vệ trực cổng`

- [ ] **Mục 63 — Ghi nhớ bãi xe & tên cổng trực gần nhất của bảo vệ**
  - **Phạm vi**: `app-baove/src/utils/storage.js`, `app-baove/src/screens/guard/GuardScreens.jsx`.
  - **Nội dung**: Lưu `areaId` và `gate` gần nhất vào bộ nhớ cục bộ an toàn để bảo vệ không phải chọn lại mỗi lần mở ứng dụng.
  - **Commit gợi ý**: `feat(app-baove): lưu nhớ bãi xe và cổng trực gần nhất trên màn hình quét QR`

- [ ] **Mục 64 — Hiển thị bộ đếm ngày hiệu lực & màu cảnh báo trực quan trên `TicketInfoScreens`**
  - **Phạm vi**: `app-baove/src/screens/resident/TicketInfoScreens.jsx`.
  - **Nội dung**: Hiển thị rõ số ngày còn lại của từng vé tháng, làm nổi bật cảnh báo sắp hết hạn ≤ 7 ngày và gợi ý nút gia hạn một chạm.
  - **Commit gợi ý**: `feat(app-baove): bổ sung bộ đếm ngày còn lại và cảnh báo gia hạn trên màn hình vé xe`

- [ ] **Mục 65 — Bộ lọc trạng thái hồ sơ đăng ký trên `VehicleRegistrationScreens`**
  - **Phạm vi**: `app-baove/src/screens/resident/VehicleRegistrationScreens.jsx`.
  - **Nội dung**: Thêm thanh `Segmented` lọc nhanh hồ sơ theo `Tất cả`, `Chờ duyệt`, `Đã duyệt`, `Đã hủy/Từ chối` giúp cư dân theo dõi hồ sơ dễ dàng hơn.
  - **Commit gợi ý**: `feat(app-baove): thêm bộ lọc trạng thái hồ sơ đăng ký gửi xe cho cư dân`

- [ ] **Mục 66 — Bộ lọc chưa đọc & nút đánh dấu đã đọc tất cả trên màn hình Thông báo mobile**
  - **Phạm vi**: `app-baove/src/screens/resident/TicketInfoScreens.jsx` (hoặc màn hình thông báo tương ứng trong `app-baove/src/screens/`).
  - **Nội dung**: Thêm tab lọc `Tất cả / Chưa đọc` và nút "Đánh dấu tất cả đã đọc" với phản hồi rõ ràng, đồng bộ trạng thái ngay sau thao tác.
  - **Commit gợi ý**: `feat(app-baove): thêm lọc chưa đọc và đánh dấu đã đọc tất cả trên màn hình thông báo`

- [ ] **Mục 67 — Chuẩn hóa nhập biển số & kiểm tra dữ liệu đầu vào trên form mobile**
  - **Phạm vi**: `app-baove/src/screens/LoginScreen.jsx`, `app-baove/src/screens/resident/VehicleRegistrationScreens.jsx`.
  - **Nội dung**: Tự động định dạng in hoa biển số, kiểm tra định dạng email/mật khẩu ≥ 8 ký tự ngay trước khi gửi request và hiển thị thông báo lỗi cụ thể từng trường.
  - **Commit gợi ý**: `fix(app-baove): cải thiện kiểm tra dữ liệu đầu vào cho form đăng nhập, đăng ký và thêm xe`

- [ ] **Mục 68 — Tự động làm mới dữ liệu khi quay lại màn hình chính trên `app-baove`**
  - **Phạm vi**: `app-baove/src/hooks/useAsync.js`, `app-baove/src/screens/resident/HomeScreens.jsx`, `app-baove/src/screens/guard/GuardScreens.jsx`.
  - **Nội dung**: Bổ sung tùy chọn tự tải lại dữ liệu khi màn hình được focus trở lại để số lượng vé, trạng thái phiên đỗ và thông báo luôn mới nhất.
  - **Commit gợi ý**: `refactor(app-baove): tự đồng bộ dữ liệu mới nhất khi quay lại các màn hình chính`

- [ ] **Mục 69 — Chuẩn hóa thông báo lỗi mạng/timeout tiếng Việt trong `axiosClient.js`**
  - **Phạm vi**: `app-baove/src/api/axiosClient.js`.
  - **Nội dung**: Phân biệt rõ lỗi mất mạng, quá thời gian chờ (`API_TIMEOUT`), hết phiên đăng nhập và lỗi server để hiển thị hướng dẫn xử lý thân thiện tiếng Việt cho bảo vệ và cư dân.
  - **Commit gợi ý**: `fix(app-baove): chuẩn hóa thông báo lỗi mạng và timeout tiếng Việt trong axiosClient`

- [ ] **Mục 70 — Mở rộng `app-baove/tests/api-smoke.mjs` phủ toàn bộ API mới**
  - **Phạm vi**: `app-baove/tests/api-smoke.mjs`.
  - **Nội dung**: Kiểm chứng thêm các endpoint `GET /parking/vehicles/lookup`, `GET /notifications/unread-count`, `GET /auth/sessions` và bộ lọc query cho cả vai trò Cư dân và Bảo vệ.
  - **Commit gợi ý**: `test(app-baove): mở rộng API smoke test cho tra cứu biển số, phiên đăng nhập và thông báo`

---

## Đợt 8 (Mục 71–80): Hồ sơ kỹ thuật bảo vệ đồ án, tăng cường bảo mật & chuẩn hóa triển khai

- [ ] **Mục 71 — Bổ sung mẫu cấu hình môi trường `.env.example` cho cả 3 phân hệ**
  - **Phạm vi**: `backend/.env.example`, `web-admin/.env.example`, `app-baove/.env.example`.
  - **Nội dung**: Liệt kê đầy đủ biến môi trường cần thiết cùng chú thích tiếng Việt và giá trị mẫu an toàn (tuyệt đối không chứa mật khẩu hay khóa thật).
  - **Commit gợi ý**: `chore: bổ sung tệp cấu hình mẫu .env.example cho backend, web-admin và app-baove`

- [ ] **Mục 72 — Từ điển dữ liệu chi tiết 14 bảng & chỉ mục cơ sở dữ liệu**
  - **Phạm vi**: `docs/architecture/database-dictionary.md`.
  - **Nội dung**: Mô tả từng bảng, cột, kiểu dữ liệu, ràng buộc duy nhất (`@@unique`), khóa ngoại, hành vi xóa (`Restrict`/`Cascade`/`SetNull`) và vai trò của từng chỉ mục từ `backend/prisma/schema.prisma`.
  - **Commit gợi ý**: `docs(database): bổ sung từ điển dữ liệu chi tiết 14 bảng và chỉ mục MariaDB`

- [ ] **Mục 73 — Tài liệu đặc tả REST API đầy đủ theo nhóm nghiệp vụ**
  - **Phạm vi**: `docs/architecture/api-reference.md`.
  - **Nội dung**: Tổng hợp bảng endpoint `/api/v1`, phân quyền từng vai trò, tham số lọc, mã lỗi nghiệp vụ (`errorCode`) và ví dụ JSON request/response chuẩn cho báo cáo đồ án.
  - **Commit gợi ý**: `docs(api): bổ sung tài liệu đặc tả REST API và bảng mã lỗi nghiệp vụ`

- [ ] **Mục 74 — Tài liệu hướng dẫn sử dụng hệ thống cho 4 vai trò**
  - **Phạm vi**: `docs/guides/user-manual.md`.
  - **Nội dung**: Quy trình thao tác từng bước cho Quản trị viên (`ADMIN`), Quản lý (`MANAGER`), Bảo vệ (`GUARD`) và Cư dân (`RESIDENT`), gồm xử lý tình huống ngoại lệ (mất QR, vé hết hạn trong bãi, hoàn tiền).
  - **Commit gợi ý**: `docs(guides): bổ sung tài liệu hướng dẫn vận hành cho 4 vai trò người dùng`

- [ ] **Mục 75 — Báo cáo chiến lược kiểm thử & ma trận kiểm chứng chất lượng**
  - **Phạm vi**: `docs/guides/testing-report.md`.
  - **Nội dung**: Tổng hợp cấu trúc bộ test cô lập database, ma trận kiểm thử unit/integration/real-world/Playwright E2E/Mobile API smoke và cách tái lập kiểm thử.
  - **Commit gợi ý**: `docs(testing): bổ sung tài liệu chiến lược và ma trận ca kiểm thử hệ thống`

- [ ] **Mục 76 — Hướng dẫn triển khai sản xuất & sao lưu/khôi phục MariaDB**
  - **Phạm vi**: `docs/guides/deployment-guide.md`.
  - **Nội dung**: Quy trình build & chạy production (`backend`, `web-admin`, `app-baove`), cấu hình reverse proxy HTTPS/CORS, thiết lập cron backup `mysqldump`, kiểm tra `/health` và phương án khôi phục sự cố.
  - **Commit gợi ý**: `docs(ops): bổ sung hướng dẫn triển khai sản xuất và sao lưu khôi phục database`

- [ ] **Mục 77 — Tăng cường giới hạn tần suất (Rate Limit) cho endpoint nhạy cảm**
  - **Phạm vi**: `backend/src/app.ts`, `backend/tests/integration.test.ts`.
  - **Nội dung**: Áp dụng rate-limit chặt hơn cho các tuyến xác thực/đổi mật khẩu và kiểm tra headers tiêu chuẩn (giữ cấu hình không ảnh hưởng chạy test tích hợp ở `NODE_ENV=test`).
  - **Commit gợi ý**: `feat(security): tinh chỉnh rate-limit bảo vệ các endpoint xác thực và quét QR`

- [ ] **Mục 78 — Chuẩn hóa xử lý mã lỗi Prisma (`P2002`, `P2003`, `P2025`) trong `error.middleware.ts`**
  - **Phạm vi**: `backend/src/middlewares/error.middleware.ts`, `backend/tests/unit/error-middleware.test.ts`.
  - **Nội dung**: Đảm bảo mọi lỗi ràng buộc Prisma được ánh xạ rõ sang HTTP 409/404/400 với thông điệp tiếng Việt thân thiện, không lộ chi tiết SQL nội bộ, kèm unit test kiểm chứng.
  - **Commit gợi ý**: `fix(backend): chuẩn hóa ánh xạ mã lỗi Prisma sang thông điệp tiếng Việt an toàn`

- [ ] **Mục 79 — Kịch bản demo trực tiếp & bộ câu hỏi phản biện bảo vệ đồ án**
  - **Phạm vi**: `docs/guides/defense-demo-script.md`.
  - **Nội dung**: Soạn kịch bản demo 10 phút liền mạch qua cả 3 phân hệ (Đăng ký trên app → Duyệt & Thu tiền trên Web Admin 3D → Quét QR vào/ra bãi → Chặn hoàn tiền khi còn xe → Xác minh ra & Hoàn tiền → Xem AuditLog) kèm các câu hỏi phản biện kỹ thuật thường gặp.
  - **Commit gợi ý**: `docs(guides): bổ sung kịch bản demo trực tiếp và bộ câu hỏi bảo vệ đồ án`

- [ ] **Mục 80 — Cập nhật tổng kết sản phẩm hoàn thiện trong `README.md`**
  - **Phạm vi**: `README.md`.
  - **Nội dung**: Cập nhật liên kết đầy đủ tới toàn bộ bộ tài liệu `docs/architecture/`, `docs/guides/`, danh mục tính năng đã hoàn thiện qua 8 đợt và kết quả kiểm thử tổng thể cuối cùng.
  - **Commit gợi ý**: `docs: cập nhật mục lục tài liệu và tổng kết sản phẩm hoàn thiện trong README`
