# Lộ trình hoàn thiện đồ án theo từng ngày (`doan4`)

Danh sách các hạng mục kỹ thuật **thật** phục vụ hoàn thiện sản phẩm, bảo mật, trải nghiệm người dùng, kiểm thử và tài liệu bảo vệ đồ án. Tác vụ hằng ngày (`Commit & Push Đồ Án Hằng Ngày`) sẽ thực hiện **đúng 1 mục chưa đánh dấu (`- [ ]`) mỗi ngày**, chạy đủ `npm run check` và `npm run test:system` trước khi commit & push lên `origin/main`.

## Nguyên tắc thực hiện

- Mỗi ngày chỉ làm **1 mục** (1 commit logic gọn), không dồn nhiều mục cùng lúc.
- Không sửa giả, không thêm comment vô nghĩa, không bỏ qua kiểm thử `npm run check` và `npm run test:system`.
- Khi hoàn thành một mục, đổi `- [ ]` thành `- [x]` và ghi `(Hoàn thành: YYYY-MM-DD)` ngay trong cùng commit của mục đó.

## Danh sách 8 hạng mục

- [x] **Mục 1 — Tài liệu tổng quan dự án (`README.md`) & lộ trình hoàn thiện (`docs/plans/daily-backlog.md`)** *(Hoàn thành: 2026-12-23)*
  - **Phạm vi**: `README.md`, `docs/plans/daily-backlog.md`.
  - **Nội dung**: Bổ sung hướng dẫn tổng quan kiến trúc 3 tầng (`backend`, `web-admin`, `app-baove`), bảng phân quyền 4 vai trò, quy tắc nghiệp vụ cốt lõi, cấu hình `.env`, tài khoản seed demo và quy trình kiểm thử biệt lập; tạo lộ trình 8 hạng mục rải đều mỗi ngày.
  - **Commit gợi ý**: `docs: hoàn thiện README tổng quan dự án và lộ trình triển khai hằng ngày`

- [ ] **Mục 2 — Tài liệu kiến trúc hệ thống & sơ đồ Mermaid cho báo cáo đồ án**
  - **Phạm vi**: `docs/architecture/system-design.md`.
  - **Nội dung**: Soạn tài liệu kỹ thuật đối chiếu chính xác với mã nguồn hiện tại (`backend/prisma/schema.prisma`, `backend/src/routes/index.ts`, `backend/src/services/*.ts`), gồm: (1) Sơ đồ kiến trúc tổng thể 3 tầng, (2) Sơ đồ ERD đầy đủ 14 bảng và quan hệ khóa ngoại/khóa duy nhất chống trùng lặp, (3) Sơ đồ Use Case phân theo 4 vai trò (`ADMIN`, `MANAGER`, `GUARD`, `RESIDENT`), (4) 3 sơ đồ Sequence cho luồng Đăng ký–Duyệt–Thu tiền–Cấp QR, luồng Quét QR vào/ra bãi, và luồng Xác minh xe ra–Hoàn tiền.
  - **Tiêu chí đạt**: Mọi tên bảng, enum, endpoint và quy tắc khớp 100% mã nguồn hiện tại; cú pháp Mermaid hợp lệ (`flowchart`, `erDiagram`, `sequenceDiagram`); `npm run check` và `npm run test:system` đạt.
  - **Commit gợi ý**: `docs(architecture): bổ sung tài liệu kiến trúc, sơ đồ ERD, Use Case và Sequence`

- [ ] **Mục 3 — API đổi mật khẩu an toàn cho người dùng (`POST /api/v1/auth/change-password`) + kiểm thử tích hợp**
  - **Phạm vi**: `backend/src/validators/schemas.ts`, `backend/src/services/auth.service.ts`, `backend/src/controllers/controllers.ts`, `backend/src/routes/index.ts`, `backend/src/config/swagger.ts`, `backend/tests/integration.test.ts`.
  - **Nội dung**: Thêm endpoint yêu cầu đăng nhập `POST /api/v1/auth/change-password` nhận `{ currentPassword, newPassword }`. Xác thực `currentPassword` bằng `bcrypt.compare`, yêu cầu `newPassword` dài tối thiểu 8 ký tự và khác `currentPassword`, băm mật khẩu mới (`bcrypt` cost 12), thu hồi toàn bộ `RefreshToken` chưa hết hạn của tài khoản trong cùng `prisma.$transaction`, và ghi `AuditLog` (`action: 'CHANGE_PASSWORD'`, `entity: 'User'`). Cập nhật `swagger.ts`.
  - **Tiêu chí đạt**: Bổ sung test tích hợp kiểm chứng đổi thành công (đăng nhập lại bằng mật khẩu mới OK, refresh token cũ bị từ chối 401), sai mật khẩu hiện tại (400/401), mật khẩu mới trùng mật khẩu cũ (400/422); `npm run check` và `npm run test:system` đạt.
  - **Commit gợi ý**: `feat(backend): thêm API đổi mật khẩu an toàn, thu hồi refresh token và test tích hợp`

- [ ] **Mục 4 — Giao diện đổi mật khẩu cho tài khoản quản trị trên Web Admin**
  - **Phạm vi**: `web-admin/src/services/authApi.js`, `web-admin/src/components/layout/Header.jsx` (và các style liên quan trong `web-admin/src/styles/` nếu cần).
  - **Nội dung**: Bổ sung hàm `changePassword({ currentPassword, newPassword })` trong `authApi.js`. Trên `Header.jsx`, thêm nút "Đổi mật khẩu" mở `FormDialog` nhập mật khẩu hiện tại, mật khẩu mới và xác nhận mật khẩu mới; kiểm tra phía client mật khẩu xác nhận khớp và tối thiểu 8 ký tự trước khi gọi API; hiển thị toast thành công/lỗi rõ ràng.
  - **Tiêu chí đạt**: Không gây lỗi lint `web-admin`, build Vite thành công, `npm run check` và `npm run test:system` (gồm smoke + business-flow Playwright) đạt 100%.
  - **Commit gợi ý**: `feat(web-admin): thêm hộp thoại đổi mật khẩu trên thanh tiêu đề quản trị`

- [ ] **Mục 5 — Chức năng đổi mật khẩu trên ứng dụng di động Cư dân & Bảo vệ (`app-baove`)**
  - **Phạm vi**: `app-baove/src/api/auth.api.js`, `app-baove/src/screens/resident/HomeScreens.jsx` (`ProfileScreen`), `app-baove/tests/api-smoke.mjs`.
  - **Nội dung**: Bổ sung `authApi.changePassword(currentPassword, newPassword)` trong `auth.api.js`. Trong `ProfileScreen` (dùng chung cho cả Cư dân và Bảo vệ), thêm khu vực/form thu gọn "Đổi mật khẩu" (nhập mật khẩu hiện tại, mật khẩu mới, xác nhận mật khẩu mới, nút gửi và thông báo Alert rõ ràng). Bổ sung bước kiểm chứng API đổi mật khẩu (sau đó đổi lại về mật khẩu cũ để giữ nguyên trạng thái phiên) vào `app-baove/tests/api-smoke.mjs`.
  - **Tiêu chí đạt**: Giao diện gọn gàng nhất quán với style hiện tại của `HomeScreens.jsx`; `npm run check` và `npm run test:system` (gồm `api-smoke.mjs`) đạt 100%.
  - **Commit gợi ý**: `feat(app-baove): thêm chức năng đổi mật khẩu tại màn hình tài khoản và smoke test`

- [ ] **Mục 6 — Tiện ích xuất CSV an toàn chống Formula Injection cho Báo cáo, Kiểm toán và Lượt ra vào**
  - **Phạm vi**: `web-admin/src/utils/exportCsv.js`, `web-admin/src/pages/Reports/index.jsx`, `web-admin/src/pages/AuditLogs/index.jsx`, `web-admin/src/pages/ParkingSessions/index.jsx`.
  - **Nội dung**: Tạo module dùng chung `exportCsv.js` hỗ trợ UTF-8 BOM (hiển thị chuẩn tiếng Việt trên Excel) và vô hiệu hóa CSV Formula Injection (thêm dấu nháy đơn trước ô chuỗi bắt đầu bằng `=`, `+`, `-`, `@`, `\t`, `\r`). Tái sử dụng trong `Reports`, đồng thời thêm nút "Xuất CSV" cho danh sách đang lọc tại trang `AuditLogs` và `ParkingSessions`.
  - **Tiêu chí đạt**: Tải xuống CSV đúng cột, giữ nguyên toàn bộ chức năng lọc/tìm kiếm/3D hiện có; `npm run check` và `npm run test:system` đạt 100%.
  - **Commit gợi ý**: `feat(web-admin): chuẩn hóa tiện ích xuất CSV an toàn cho báo cáo, kiểm toán và lượt ra vào`

- [ ] **Mục 7 — Bộ lọc nâng cao theo khoảng ngày & xem chi tiết Metadata cho Nhật ký kiểm toán (`AuditLogs`)**
  - **Phạm vi**: `backend/src/validators/schemas.ts`, `backend/src/services/audit.service.ts`, `backend/src/controllers/controllers.ts`, `backend/src/routes/index.ts`, `backend/tests/integration.test.ts`, `web-admin/src/services/auditApi.js`, `web-admin/src/pages/AuditLogs/index.jsx`.
  - **Nội dung**: Nâng cấp `GET /api/v1/audit-logs` hỗ trợ tham số lọc tùy chọn `entity`, `action`, `from`, `to` (chuẩn múi giờ UTC+7 giống báo cáo). Trên `web-admin/src/pages/AuditLogs/index.jsx`, bổ sung bộ lọc từ ngày / đến ngày, nút lọc & đặt lại, và bảng/modal xem chi tiết bản ghi kiểm toán (hiển thị rõ `actor`, `action`, `entity`, `reason`, và JSON `metadata` có định dạng). Bổ sung test tích hợp kiểm chứng lọc `GET /api/v1/audit-logs`.
  - **Tiêu chí đạt**: Giữ tương thích ngược khi gọi `GET /api/v1/audit-logs` không truyền query; `npm run check` và `npm run test:system` đạt 100%.
  - **Commit gợi ý**: `feat(audit): bổ sung lọc khoảng ngày cho nhật ký kiểm toán và khung xem chi tiết metadata`

- [ ] **Mục 8 — Hoàn thiện đặc tả OpenAPI 3.0 & kiểm thử hợp đồng Swagger/Health**
  - **Phạm vi**: `backend/src/config/swagger.ts`, `backend/tests/openapi-contract.test.ts`.
  - **Nội dung**: Bổ sung mô tả tiếng Việt rõ ràng cho từng endpoint, khai báo đầy đủ query parameters (`from`, `to`, `vehicleType`, `plate`, `entity`, `action`...) và các schema phản hồi trong `swagger.ts`. Viết bộ kiểm thử `backend/tests/openapi-contract.test.ts` tự động đối chiếu mọi route đăng ký trong `backend/src/routes/index.ts` đều tồn tại khớp method + path trong `swaggerDocument`, đồng thời kiểm thử `/health/live`, `/health` và `/api-docs`.
  - **Tiêu chí đạt**: 100% route API đều có trong OpenAPI spec không sót route nào; `npm run check` và `npm run test:system` đạt 100%.
  - **Commit gợi ý**: `test(backend): hoàn thiện đặc tả OpenAPI 3.0 và bổ sung kiểm thử hợp đồng Swagger`
