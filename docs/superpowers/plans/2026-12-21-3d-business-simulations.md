# Kế hoạch Triển khai 10 Mô phỏng Giao diện 3D Nghiệp vụ (`web-admin`)

> **Phương thức thực hiện:** Triển khai cuốn chiếu từng chặng trực tiếp, mỗi chặng đều chạy `eslint` + `vite build`, cuối đợt chạy `npm run check`, `npm run test:system` và chụp ảnh kiểm chứng trực quan 3D trên Desktop (`1440×900`) và Mobile (`390×844`).

**Mục tiêu:** Phủ 100% mô phỏng 3D WebGL tương tác dữ liệu thật cho 10 chức năng còn lại của `web-admin`, dùng chung một lõi `Stage3DCanvas` ổn định, mượt 60fps và không ảnh hưởng các luồng quản trị hiện có.

**Kiến trúc:** Dựng lõi `Stage3DCanvas.jsx` (vòng đời WebGL, `OrbitControls`, chuyển góc camera bằng GSAP, tự tạm dừng khi cuộn khuất/ẩn tab, dọn bộ nhớ GPU, fallback 2D) và thư viện `sceneBuilders.js` (4 mẫu xe `CAR`/`MOTORBIKE`/`ELECTRIC_BIKE`/`BICYCLE`, biển số 3D thật, ánh xạ màu tiếng Việt, `disposeObject3D`). Nâng cấp `DataTable` và `ResourcePage` hỗ trợ chọn dòng đồng bộ 3D, sau đó tích hợp 10 cảnh 3D qua `React.lazy` kèm tách chunk `three` trong `vite.config.js`.

**Công nghệ:** React 19, Vite 7, Three.js `0.187.0`, GSAP `3.15.0`, Fluent UI v9, Phosphor Icons.

**Đặc tả thiết kế:** `docs/superpowers/specs/2026-12-21-3d-business-simulations-design.md`

## Ràng buộc Toàn cục
- Không thay đổi API backend hay schema Prisma MySQL.
- Không cài thêm thư viện 3D mới; chỉ dùng `three` và `gsap` đã có trong `web-admin/package.json`.
- Không tải asset/texture từ Internet ngoài; 100% dựng thủ tục bằng Three.js + `CanvasTexture`.
- Tách chunk `three` trong `vite.config.js` và tải lười (`React.lazy`) cả 10 cảnh 3D mới.
- Giữ nguyên toàn bộ selector, nhãn nút và luồng Playwright trong `web-admin/tests/smoke.mjs` và `web-admin/tests/business-flow.mjs`.

## Trọng tâm Rà soát Lỗi Biên (Review Focus)
1. **Dữ liệu rỗng hoặc lọc ra 0 kết quả** (đặc biệt `/notifications` của Admin rỗng 0 tin, hoặc người dùng gõ từ khóa không khớp): sân khấu 3D không được crash hay đứng trống, phải hiển thị trạng thái chờ rõ nghĩa và giữ điều khiển tương tác hợp lệ.
2. **Dữ liệu màu xe/trường tùy chọn bị null/tiếng Việt không chuẩn** (`color`, `brand`, `resident.apartment`, `effectiveTo`, `reason`): phải có ánh xạ màu an toàn và fallback chuỗi sạch, không hiện `undefined` trên bảng LED 3D.
3. **Chọn dòng đầu tiên trên `/staff` có vai trò `RESIDENT`:** `StaffCommand3D` có đủ 4 khu (`ADMIN`, `MANAGER`, `GUARD`, `RESIDENT`) nên không bị mất tiêu điểm khi mở trang với dữ liệu seed.
4. **Rò rỉ WebGL context khi chuyển liên tục 14 route:** `Stage3DCanvas` phải dừng `rAF`, ngắt observer, kill GSAP tween, gọi `disposeObject3D(scene)` và `renderer.dispose()` khi unmount.
5. **Tràn khung ngang trên Tablet (`768px`) & Mobile (`390px`):** `.sim3d-card` xếp dọc dưới `1024px`, các nút preset/pill tự xuống dòng, đảm bảo `scrollWidth <= clientWidth`.

---

## Các Chặng Triển Khai

### Chặng 1: Lõi `Stage3DCanvas`, Thư viện `sceneBuilders`, `DataTable`/`ResourcePage`, CSS & Vite
- Tạo `web-admin/src/components/three/sceneBuilders.js`: `disposeObject3D`, `resolveVehicleColor`, `createElectricBikeMesh`, `createBicycleMesh`, `createVehicleMeshByType`, `createLicensePlateTexture`, `createPanelTexture`, `createStageFloor`, `createGlowRing`.
- Tạo `web-admin/src/components/three/Stage3DCanvas.jsx` và `Scene3DLoader.jsx`: khung sân khấu 3D chuẩn `.sim3d-card` gồm vùng canvas WebGL (overlay nhãn, preset góc nhìn, nút tự xoay, nút mô phỏng tùy chọn, fallback 2D) và cột thông tin nghiệp vụ 2D bên phải.
- Cập nhật `web-admin/vite.config.js`: tách `manualChunks` cho `three` và `gsap`.
- Cập nhật `web-admin/src/components/common/DataTable.jsx`: thêm prop `selectedKey` làm nổi bật dòng đang chọn (`.selected-row`).
- Cập nhật `web-admin/src/components/common/ResourcePage.jsx`: thêm prop tùy chọn `renderHero` và `selectable`.
- Cập nhật `web-admin/src/styles.css`: thêm bộ style `.sim3d-*` và `.data-table tbody tr.selected-row` chuẩn responsive (1440 / 768 / 390px).
- Kiểm chứng: `npx eslint src` + `npm run build` trong `web-admin/`.

### Chặng 2: 3 Mô phỏng 3D Cốt lõi — Phương tiện, Căn hộ, Đăng ký gửi xe
- Tạo `VehicleShowcase3D.jsx` & tích hợp vào `pages/Vehicles/index.jsx` (bệ xoay 360°, 4 mẫu xe, màu sơn thật, biển số 3D thật).
- Tạo `ApartmentTower3D.jsx` & tích hợp vào `pages/Apartments/index.jsx` (tháp chung cư theo `building`/`floor`, chọn khối bằng bảng hoặc Raycaster trực tiếp).
- Tạo `RegistrationFlow3D.jsx` & tích hợp vào `pages/Registrations/index.jsx` (dây chuyền 3 trạm *Hồ sơ → Thu phí → Cấp thẻ QR* + nút mô phỏng luồng).
- Kiểm chứng: `npx eslint src` + `npm run build`.

### Chặng 3: 3 Mô phỏng 3D Nghiệp vụ Vận hành — Vi phạm, Bảng giá, Báo cáo
- Tạo `ViolationIncident3D.jsx` & tích hợp vào `pages/Violations/index.jsx` (hiện trường cổng hầm 5 loại vi phạm + diễn hoạt `OPEN`/`RESOLVED`).
- Tạo `PricingTiers3D.jsx` & tích hợp vào `pages/Pricing/index.jsx` (4 bục gói xe tỷ lệ giá + tia liên kết bãi xe áp dụng).
- Tạo `ReportAnalytics3D.jsx` & tích hợp vào `pages/Reports/index.jsx` (biểu đồ khối 3D doanh thu, lấp đầy bãi, vi phạm tự co giãn theo bộ lọc).
- Kiểm chứng: `npx eslint src` + `npm run build`.

### Chặng 4: 4 Mô phỏng 3D Điều hành & Kiểm toán — Thông báo, Cư dân, Nhân viên, Nhật ký kiểm toán
- Tạo `NotificationBroadcast3D.jsx` & tích hợp vào `pages/Notifications/index.jsx` (trạm phát sóng tới 3 cụm mục tiêu, 5 nút chọn nhanh nhóm nhận, mở sẵn form phát tin & bắn xung khi gửi xong).
- Tạo `ResidentIdentity3D.jsx` & tích hợp vào `pages/Residents/index.jsx` (thẻ cư dân 3D 2 mặt lật được + liên kết tháp căn hộ mini).
- Tạo `StaffCommand3D.jsx` & tích hợp vào `pages/Staff/index.jsx` (mặt bằng 4 khu vai trò `ADMIN`/`MANAGER`/`GUARD`/`RESIDENT` đồng bộ `roleFilter`).
- Tạo `AuditLedger3D.jsx` & tích hợp vào `pages/AuditLogs/index.jsx` (chuỗi khối kiểm toán theo thời gian + tia đối chiếu Chủ thể → Hành động → Đối tượng).
- Kiểm chứng: `npx eslint src` + `npm run build`.

### Chặng 5: Kiểm thử Toàn hệ thống (`npm run check` + `npm run test:system`)
- Chạy `npm run check` và `npm run test:system` trong `backend/` đảm bảo 90/90 test + `SMOKE_OK` + `BUSINESS_UI_OK` + `MOBILE_API_SMOKE_OK`.

### Chặng 6: Kiểm chứng Trực quan 3D (Visual QA Desktop 1440px & Mobile 390px)
- Chạy script Playwright chụp ảnh thực tế tất cả 10 trang 3D mới trên Desktop và kiểm tra responsive/overflow + click đồng bộ dòng + 0 lỗi console/pageerror trên cả Desktop (`1440px`), Tablet (`768px`), Mobile (`390px`).
- Tự đọc và soi trực tiếp ảnh chụp từng cảnh 3D; tinh chỉnh ngay nếu thấy góc camera lệch, tối/cháy sáng hay chữ LED bị cắt, rồi build & kiểm tra lại lần cuối.
