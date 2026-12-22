# Thiết kế Giao diện Mô phỏng 3D UI/UX Theo Nghiệp Vụ (`web-admin`)

**Ngày tạo:** 21/12/2026  
**Phạm vi:** Ứng dụng quản trị `web-admin` (React 19 + Vite 7 + Three.js `0.187.0` + GSAP `3.15.0` + Fluent UI v9) trong hệ thống *Quản lý gửi xe tháng chung cư*.  
**Phương án đã chọn:** **Phương án A** — Xây lõi sân khấu 3D dùng chung (`Stage3DCanvas`) + 10 mô phỏng WebGL 3D tương tác dữ liệu thật cho 10 chức năng chưa có 3D, phủ 100% toàn bộ 15 màn hình nghiệp vụ.

---

## 1. Mục tiêu, Phạm vi & Ràng buộc

### Mục tiêu
- Mỗi trang chức năng trong `web-admin` sở hữu **một sân khấu 3D WebGL mô phỏng đúng thực tế nghiệp vụ** của chức năng đó (không phải hình trang trí tĩnh).
- **Tương tác hai chiều với dữ liệu thật:** Chọn một dòng trong bảng dữ liệu → cảnh 3D phía trên tự động xoay góc nhìn, làm nổi bật đối tượng và diễn hoạt đúng trạng thái nghiệp vụ của bản ghi đó. Người dùng có thể kéo xoay `OrbitControls`, đổi góc camera có sẵn, bật/tắt tự xoay, hoặc bấm nút chạy mô phỏng luồng trực tiếp trên sân khấu 3D.
- **Giữ nguyên 100% năng suất quản trị và kiểm thử tự động:** Không ẩn/che nút CRUD, bộ lọc hay bảng dữ liệu; giữ nguyên toàn bộ luồng nghiệp vụ và selector đang chạy qua `web-admin/tests/smoke.mjs` và `web-admin/tests/business-flow.mjs`.

### Không nằm trong phạm vi (Non-goals)
- Không thay đổi API backend hay schema Prisma MySQL (100% đọc/ghi trên dữ liệu API hiện có).
- Không cài thêm thư viện 3D nặng mới (`@react-three/fiber`, `@react-three/drei`) để tránh xung đột React 19 và tránh phình bundle; tiếp tục dùng `three` thuần thống nhất với 4 cảnh 3D sẵn có.
- Không sửa lại 5 màn hình đã có 3D ổn định (`Login`, `Dashboard`, `ParkingAreas`, `Tickets`, `ParkingSessions`), trừ khi tái sử dụng helper chung từ `sceneTextures.js` mà không thay đổi hành vi/hiển thị đã kiểm chứng.
- Không tải mô hình `.glb`/texture từ Internet ngoài (100% dựng thủ tục bằng hình học Three.js + `CanvasTexture` để chạy ổn định ngoại tuyến khi bảo vệ đồ án và trong môi trường test cục bộ).

### Điểm thất bại cần tránh (Anti-goals)
- **WebGL Context Loss hoặc rò rỉ GPU:** Mở chuyển trang liên tục giữa 14 route không được để rò rỉ bộ nhớ GPU hay văng cảnh báo `Too many active WebGL contexts`.
- **Tràn khung / che khuất chữ trên mobile & tablet:** Trên màn hình `1440px`, `768px`, `390px` phải có 0 lỗi overflow ngang (`scrollWidth <= clientWidth`), chữ overlay trên canvas phải tương phản rõ (nền kính tối bán trong suốt + viền sáng mảnh).
- **Bundle quá nặng:** Mỗi cảnh 3D phải được tách chunk bằng `React.lazy` + `Suspense` để chỉ tải khi người dùng vào trang tương ứng, và tách chunk `three` trong `vite.config.js` nếu cần để tối ưu tốc độ tải.
- **Lỡ đụng bộ kiểm thử hiện có:** Không làm thay đổi text nút bấm, nhãn form hay cấu trúc dialog đang được Playwright test nhắm tới.

---

## 2. Các Phương án Đã Cân Nhắc

| Phương án | Mô tả tóm tắt | Đánh đổi | Quyết định |
|---|---|---|---|
| **A. Lõi `Stage3D` dùng chung + 10 cảnh WebGL riêng theo trang** | Xây 1 component lõi `Stage3DCanvas` chuẩn hóa vòng đời WebGL, camera, fallback, rồi dựng 10 cảnh 3D chuyên biệt tương tác với bảng dữ liệu thật. | Tốn công dựng bài bản từng cảnh, cần triển khai cuốn chiếu từng chức năng và kiểm tra ảnh thực tế mỗi bước. | **Đã chọn** — Đạt chuẩn 100% mô phỏng nghiệp vụ 3D đồng bộ, tách chunk nhẹ, dễ bảo trì & kiểm thử độc lập từng trang. |
| **B. 5 WebGL + 5 CSS 2.5D** | Chỉ dựng WebGL cho 5 trang trọng tâm; 5 trang hành chính dùng hiệu ứng nghiêng CSS/GSAP. | Nhanh và nhẹ hơn, nhưng không phủ WebGL 100% các chức năng như yêu cầu. | Loại |
| **C. Một bản đồ chung cư 3D toàn cục duy nhất** | Giữ 1 canvas toàn cục trong `AdminLayout`, chuyển trang thì bay camera. | Rất khó thể hiện cận cảnh các chức năng phi không gian (4 loại xe, bảng giá, chuỗi kiểm toán), dễ vỡ responsive. | Loại |

---

## 3. Kiến Trúc Kỹ Thuật Dùng Chung

### 3.1. Hệ ngôn ngữ thị giác đồng nhất (Khớp 4 cảnh 3D hiện có)
- **Môi trường nền & ánh sáng:** Nền `#0b1526`, sương mù `FogExp2(0x0b1526, 0.015–0.03)`, `ACESFilmicToneMapping` (exposure `1.28–1.38`), cụm 3 đèn studio (`AmbientLight`, `HemisphereLight`, `DirectionalLight` có bóng đổ mềm `PCFSoftShadowMap`, `shadow.mapSize = 1024`).
- **Bảng màu trạng thái nghiệp vụ chuẩn hóa:**
  - Xanh dương công nghệ (`#38bdf8`): Tiêu điểm đang chọn, khung chọn, tín hiệu đang truyền.
  - Xanh lục (`#34d399` / `#10b981`): Hoạt động (`ACTIVE`), đã duyệt/đã thanh toán (`PAID`), đã xử lý (`RESOLVED`), làn thông thoáng.
  - Vàng hổ phách (`#f59e0b`): Chờ duyệt (`PENDING`), cảnh báo nhẹ, căn hộ chưa có cư dân, vé sắp hết hạn.
  - Đỏ san hô (`#ef4444`): Vi phạm đang mở (`OPEN`), tài khoản bị khóa (`LOCKED`), từ chối (`REJECTED`), hoàn tiền/thu hồi (`REFUNDED`), barrier chặn.
  - Xám thép (`#64748b`): Ngừng sử dụng (`INACTIVE`), đã hủy (`CANCELLED`).
- **Bố cục chuẩn cho mỗi trang chức năng (`Stage3D` + Bảng CRUD):**
  - Đặt sân khấu 3D trong khung `.bezel-shell > .bezel-core.sim3d-card` ngay dưới `PageHeader` (hoặc tích hợp qua prop mới `hero` trên `ResourcePage`).
  - **Bố cục 2 phần bên trong `.sim3d-card`:**
    - *Vùng Canvas 3D* (trái/trên, chiều cao `320px` trên desktop, `260px` trên tablet/mobile): góc trên-trái hiện nhãn chức năng + badge trạng thái live; góc trên-phải hiện thanh điều khiển nhỏ gọn (chuyển góc nhìn preset, bật/tắt tự xoay, nút **Mô phỏng luồng** nếu chức năng có kịch bản động); góc dưới-trái hiện ghi chú nhanh *"Kéo để xoay · Chọn dòng trong bảng để đồng bộ 3D"*.
    - *Cột Thông tin & Điều khiển Nghiệp vụ 2D* (phải trên desktop ~`300px–340px`, tự xếp xuống dưới trên `< 1024px`): hiện thông số chi tiết của bản ghi đang chọn, chỉ số tổng hợp nhanh (`tabular-nums`), và chú thích màu sắc trạng thái.
  - **Trạng thái Fallback & Accessibility:**
    - Nếu WebGL không khởi tạo được (`catch` lỗi `WebGLRenderer`): hiển thị khung fallback 2D sạch đẹp với đầy đủ chỉ số nghiệp vụ và biểu đồ/thẻ tóm tắt (không vỡ trang, không văng console error).
    - Tôn trọng `prefersReducedMotion()`: tắt `autoRotate` và giảm chuyển động vòng lặp, nhưng vẫn giữ khả năng xoay tay và cập nhật trạng thái khi chọn dòng.
    - Hiển thị khung skeleton gọn nhẹ trong lúc `<Suspense>` tải chunk cảnh 3D.

### 3.2. Lõi `Stage3DCanvas.jsx` (`web-admin/src/components/three/Stage3DCanvas.jsx`)
Một component React bọc toàn bộ vòng đời Three.js chuẩn mực:
- **Khởi tạo & dọn dẹp an toàn:** Tạo `WebGLRenderer({ antialias: true, powerPreference: 'high-performance' })`, giới hạn `dpr = Math.min(window.devicePixelRatio || 1, 2)`. Khi unmount: hủy `requestAnimationFrame`, ngắt `ResizeObserver` & `IntersectionObserver`, kill toàn bộ tween `gsap`, gọi `controls.dispose()`, duyệt toàn cây scene gọi `disposeObject3D(scene)` (dọn `geometry`, `material`, mọi texture map trên material, và danh sách texture theo dõi), rồi `renderer.dispose()` và xóa `domElement`.
- **Tiết kiệm GPU tự động:** Dùng `IntersectionObserver` + `document.visibilitychange` để **tự tạm dừng vòng lặp `requestAnimationFrame`** khi sân khấu cuộn ra khỏi khung nhìn hoặc tab bị ẩn.
- **Điều khiển camera an toàn:** `OrbitControls` bật `enableDamping`, tắt `enablePan`, giới hạn `minPolarAngle` / `maxPolarAngle` / `minDistance` / `maxDistance` để không bao giờ xuyên sàn hay mất chủ thể. Cung cấp hàm chuyển góc camera mượt bằng `gsap` giữa các `cameraPresets` (ví dụ: *Toàn cảnh*, *Cận cảnh*, *Từ trên cao*).
- **Kiến trúc cập nhật không tái khởi tạo WebGL:** Nhận callback `onBuild(ctx)` (chỉ chạy 1 lần khi mount) và `onUpdate(ctx, state)` (chạy mỗi khi bản ghi chọn / bộ lọc / dữ liệu thay đổi) + `onFrame(ctx, elapsed, delta)` cho hoạt ảnh nhẹ nhàng. Cách này tránh tạo mới `WebGLRenderer` mỗi khi người dùng bấm chọn dòng trong bảng!

### 3.3. Thư viện Mesh & Texture Mở rộng (`sceneBuilders.js`)
Tách thêm `web-admin/src/components/three/sceneBuilders.js` (tái sử dụng `sceneTextures.js`) gồm các hàm dựng dùng chung:
- `disposeObject3D(root)`: dọn triệt để geometry, material và mọi texture thuộc tính.
- `resolveVehicleColor(colorText)`: ánh xạ thông minh chuỗi màu tiếng Việt/Anh từ trường `color` của DB (ví dụ `"Đỏ"`, `"Trắng"`, `"Đen"`, `"Xanh dương"`, `"Bạc"`, `"Xám"`, `"Vàng"`, `"Nâu"`, hoặc mã hex `#...`) sang mã màu 3D thực tế; mặc định `#38bdf8` nếu trống.
- `createElectricBikeMesh(bodyColor)`: dựng xe máy điện gọn hiện đại (khung bo tròn, cụm pin dưới sàn, đèn LED dải trước màu cyan, yên đôi, 2 bánh).
- `createBicycleMesh(bodyColor)`: dựng xe đạp khung tam giác thanh mảnh, 2 bánh nan hoa vòng mảnh, ghi-đông, yên nhỏ, giỏ trước.
- `createLicensePlateTexture(plateText, isCar)`: vẽ biển số xe chuẩn Việt Nam (nền trắng viền đen, chữ đậm monospace) để dán lên mô hình xe 3D.
- `createPanelTexture(lines, options)`: vẽ bảng thông tin LED/glass sắc nét (chống tràn chữ bằng `maxWidth`) dùng cho biển giá, thẻ cư dân, bảng trạm quy trình, biển vai trò nhân viên.
- `createGlowRing(radius, color)` và `createFloorPlatform(radius, accent)`: bệ xoay công nghiệp với vạch thước kỹ thuật.

### 3.4. Nâng cấp Tương tác Chọn Dòng trên `DataTable.jsx` & `ResourcePage.jsx`
- `DataTable.jsx`: thêm prop tùy chọn `selectedKey` (mặc định `null`). Khi `row[rowKey] === selectedKey`, gắn thêm class `selected-row` (viền trái màu cyan `#38bdf8` + nền nhấn nhẹ) để người dùng thấy rõ dòng nào đang đồng bộ với sân khấu 3D phía trên.
- `ResourcePage.jsx`: thêm các prop tùy chọn hoàn toàn tương thích ngược:
  - `renderHero`: hàm `({ items, filtered, selected, setSelected, loading }) => ReactNode` để chèn sân khấu 3D vào ngay giữa `PageHeader` và `Toolbar` (trên các trang `Apartments`, `Residents`, `Vehicles`).
  - `selectable`: boolean (mặc định `false`); khi `true`, tự động chọn bản ghi đầu tiên của `filtered` nếu chưa chọn (hoặc bản ghi đã chọn không còn trong `filtered`), truyền `onRowClick={setSelected}` và `selectedKey={selected?.id}` vào `DataTable`.
- Các trang tự dựng bảng (`Registrations`, `Pricing`, `Violations`, `Notifications`, `Reports`, `Staff`, `AuditLogs`) tự giữ state `selectedId` (tự mặc định dòng đầu tiên khi có dữ liệu) và truyền `onRowClick` + `selectedKey` vào `DataTable`.

---

## 4. Đặc tả Chi tiết 10 Mô phỏng 3D Nghiệp Vụ

Thứ tự triển khai ưu tiên từ các chức năng có tính trực quan & nghiệp vụ cao nhất đến hành chính/kiểm toán:

### 4.1. Phương tiện (`/vehicles`) — `VehicleShowcase3D.jsx`
- **Nghiệp vụ mô phỏng:** Kiểm tra trực quan thông tin đăng ký phương tiện (loại xe, màu sơn, biển số chuẩn hóa, chủ xe, trạng thái lưu hành) như tại quầy định danh hầm xe.
- **Dữ liệu đầu vào:** `vehicles` (danh sách đang lọc), `selectedVehicle` (bản ghi đang chọn: `licensePlate`, `type`, `color`, `brand`, `model`, `status`, `resident`).
- **Cảnh 3D:**
  - Bệ xoay showroom 360° đặt trên nền sàn hầm epoxy, bao quanh bởi 2 trụ đèn studio và bảng LED lớn phía sau hiển thị biển số chuẩn hóa (`licensePlate`), hãng/dòng xe (`brand model`) và chủ xe.
  - Dựng **đúng 1 trong 4 mô hình 3D** khớp `selectedVehicle.type`: `CAR` (`createDetailedCarMesh`), `MOTORBIKE` (`createMotorbikeMesh`), `ELECTRIC_BIKE` (`createElectricBikeMesh`), `BICYCLE` (`createBicycleMesh`).
  - Thân xe sơn đúng màu ánh xạ từ `selectedVehicle.color`; gắn biển số 3D vẽ thật bằng `createLicensePlateTexture`.
  - Vòng đèn gầm phát xanh lục khi `ACTIVE`, xám/cam mờ khi `INACTIVE`.
- **Tương tác:** Chọn dòng xe → xe trên bệ có hiệu ứng chuyển mượt (xoay + scale vào khớp) và đổi mẫu/màu/biển số ngay lập tức. Preset góc nhìn: *3/4 Trước*, *Đuôi & Biển số*, *Từ trên xuống*. Nút đổi nhanh xem thử 4 loại xe ngay trên bảng thống kê mini (lọc/nhảy tới xe đại diện loại đó nếu có).

### 4.2. Căn hộ (`/apartments`) — `ApartmentTower3D.jsx`
- **Nghiệp vụ mô phỏng:** Quản lý sơ đồ căn hộ theo Tòa nhà (`building`), Tầng (`floor`), Số căn (`apartmentNumber`), chủ hộ (`ownerName`), mật độ cư dân (`_count.residents`) và trạng thái sử dụng.
- **Dữ liệu đầu vào:** `apartments`, `selectedApartment`.
- **Cảnh 3D:**
  - Nhóm tự động các căn hộ theo `building` thành các khối tháp chung cư đặt trên mặt bằng khuôn viên (có khối đế tầng hầm ký hiệu `B1` ở chân tháp để gắn kết với đề tài gửi xe chung cư).
  - Mỗi căn hộ là một mô-đun khối sáng đặt đúng vị trí tầng (`floor`) trong tòa tương ứng. Màu mô-đun: xanh lục sáng (`ACTIVE` có cư dân), vàng ấm (`ACTIVE` chưa có cư dân `_count.residents === 0`), xám tối (`INACTIVE`).
  - Khi chọn 1 căn hộ: mô-đun đó trượt nhô nhẹ ra khỏi mặt đứng, bật viền sáng cyan và **camera bay mượt** tập trung vào đúng tòa + tầng đó; đồng thời có biển chỉ dẫn nổi hiện `Tòa-Số căn` và chủ hộ.
- **Tương tác:** Bấm dòng căn hộ trong bảng (hoặc bấm trực tiếp vào khối căn hộ trong 3D qua Raycaster) để đồng bộ chọn; có preset góc nhìn *Toàn khu tháp*, *Cận căn hộ đang chọn*, *Mặt bằng trên cao*.

### 4.3. Đăng ký gửi xe (`/registrations`) — `RegistrationFlow3D.jsx`
- **Nghiệp vụ mô phỏng:** Quy trình khép kín thực tế của chung cư gồm 3 trạm nối tiếp:
  1. **Trạm 1 — Xét duyệt hồ sơ** (`PENDING` → `APPROVED`, hoặc rẽ nhánh đỏ `REJECTED` / xám `CANCELLED`).
  2. **Trạm 2 — Thu phí & Kế toán** (`CASH` tiền mặt tại quầy / `TRANSFER` chuyển khoản, trạng thái `PAID` hoặc hoàn tiền `REFUNDED`).
  3. **Trạm 3 — Phát hành thẻ QR vé tháng** (khi đã `PAID` và chưa `REFUNDED`, xuất hiện thẻ QR phát sáng xanh lục bay nổi trên đế cấp thẻ).
- **Dữ liệu đầu vào:** `registrations`, `selectedRegistration` (`status`, `vehicle`, `resident`, `plan`, `payments`).
- **Cảnh 3D:**
  - 3 bục trạm kết nối bằng 2 tuyến băng dẫn ánh sáng có các hạt năng lượng chạy theo chiều tiến (xanh lục/cyan) hoặc chạy ngược cảnh báo đỏ khi `REFUNDED` / `REJECTED`.
  - Mô hình thu nhỏ đúng loại xe của hồ sơ (`vehicle.type`) tiến tới đúng trạm tương ứng trạng thái thực tế của hồ sơ đang chọn.
  - Bảng LED trên mỗi trạm hiển thị ngắn gọn trạng thái (ví dụ: *HỒ SƠ: ĐÃ DUYỆT*, *THU PHÍ: CHUYỂN KHOẢN*, *VÉ THÁNG: ĐÃ CẤP*).
- **Tương tác:** Chọn bất kỳ hồ sơ nào trong bảng → dây chuyền cập nhật ngay; có nút **"Mô phỏng chạy quy trình"** diễn hoạt xe & tia sáng đi qua từng bước hợp lệ của hồ sơ đó để trình diễn cực rõ trước hội đồng.

### 4.4. Vi phạm (`/violations`) — `ViolationIncident3D.jsx`
- **Nghiệp vụ mô phỏng:** Hiện trường kiểm soát sự cố tại cổng hầm bảo vệ tương ứng đúng 5 loại vi phạm trong backend:
  - `INVALID_QR`: Cột quét QR bắn tia laser đỏ báo lỗi, đèn chớp đỏ.
  - `EXPIRED_TICKET`: Biển LED cổng hiện `"VÉ HẾT HẠN"` màu cam-đỏ, barrier giữ đóng.
  - `WRONG_VEHICLE`: Cổng laser quét khung bao quanh xe hiện cảnh báo lệch loại phương tiện (`vehicle.type`).
  - `UNAUTHORIZED_VEHICLE`: Thanh chắn barrier đỏ hạ kín kèm dải cọc tiêu chặn trước đầu xe.
  - `OTHER`: Khu vực cổng gắn biển cảnh báo tam giác vàng + đèn xoay sự cố.
- **Dữ liệu đầu vào:** `violations`, `selectedViolation` (`type`, `status`, `vehicle`, `guard`, `fineAmount`, `description`, `resolution`).
- **Cảnh 3D:**
  - Khung cổng kiểm soát hầm xe + mô hình đúng loại xe vi phạm có biển số thật (`vehicle.licensePlate`) dừng trước vạch kiểm tra.
  - Trạng thái `OPEN`: đèn chớp đỏ/hổ phách, barrier hạ ngang chặn làn.
  - Trạng thái `RESOLVED`: đèn chuyển xanh lục ổn định, barrier nâng mở 70°, hiển thị dấu xác nhận đã xử lý.
- **Tương tác:** Chọn biên bản vi phạm → cảnh 3D dựng lại đúng loại sự cố & trạng thái xử lý; hỗ trợ nút **"Chạy thử xử lý"** (chỉ diễn hoạt trực quan không sửa DB) để minh họa trước/sau khi giải quyết.

### 4.5. Bảng giá (`/pricing`) — `PricingTiers3D.jsx`
- **Nghiệp vụ mô phỏng:** So sánh trực quan cơ cấu gói gửi xe tháng (`plans`: loại xe, giá tháng `monthlyPrice`, thời hạn `durationMonths`) và cấu hình giá theo từng bãi (`prices`: `areaId`, `amount`, hiệu lực).
- **Dữ liệu đầu vào:** `plans`, `prices`, `areas`, `selectedPlan`, `selectedPrice`.
- **Cảnh 3D:**
  - 4 bục trưng bày xếp vòng cung đại diện cho 4 nhóm phương tiện (`BICYCLE`, `ELECTRIC_BIKE`, `MOTORBIKE`, `CAR`), trên mỗi bục đặt mô hình 3D tương ứng của loại xe đó.
  - Chiều cao bục tỷ lệ theo mức giá thực tế (chuẩn hóa min–max để bục thấp nhất vẫn đẹp, bục ô tô nổi bật nhất). Phía trước mỗi bục có bảng LED hiển thị giá tiền VND/tháng & số gói đang hoạt động.
  - Phía sau bục là dải khối bãi xe (`areas`): khi chọn một dòng trong bảng *Cấu hình giá theo khu vực*, tia sáng nối từ bục loại xe tới đúng khối bãi xe áp dụng (hoặc phủ toàn bộ các bãi nếu áp dụng chung).
- **Tương tác:** Bấm dòng ở bảng *Gói vé tháng* hoặc *Cấu hình giá* đều đồng bộ làm sáng bục tương ứng và hiện bảng phân tích chênh lệch giá/tháng bên cột 2D.

### 4.6. Báo cáo (`/reports`) — `ReportAnalytics3D.jsx`
- **Nghiệp vụ mô phỏng:** Trung tâm phân tích dữ liệu vận hành theo kỳ lọc (`from`, `to`, `vehicleType`) gồm 3 cụm khối 3D trên một bàn điều khiển trực quan:
  1. **Cụm Doanh thu đã xác nhận:** 2 trụ kính phát sáng so sánh *Tiền mặt (`CASH`)* và *Chuyển khoản (`TRANSFER`)* với chiều cao tỷ lệ `amount`.
  2. **Cụm Lấp đầy bãi xe:** Các thanh trụ đôi (vỏ kính trong suốt = `capacity`, lõi sáng bên trong = `sessions` đang chiếm chỗ) cho từng bãi hoạt động.
  3. **Cụm Vi phạm theo phân loại:** Dãy cột nhỏ màu đỏ-cam theo từng loại vi phạm.
- **Dữ liệu đầu vào:** `data` (`revenue`, `parking`, `violations`), `applied` (bộ lọc đang áp dụng).
- **Cảnh 3D:** Khi người dùng đổi bộ lọc (`7 ngày`, `30 ngày`, `Tháng này`, `Loại xe`), các trụ 3D co giãn chiều cao mượt bằng GSAP (không giật khung hình) và cập nhật bảng LED tiêu đề kỳ báo cáo.
- **Tương tác:** 4 nút góc nhìn chuyên biệt (*Tổng hợp*, *Doanh thu*, *Lấp đầy bãi*, *Vi phạm*) để soi cận từng nhóm chỉ số khi thuyết trình.

### 4.7. Thông báo (`/notifications`) — `NotificationBroadcast3D.jsx`
- **Nghiệp vụ mô phỏng:** Luồng phát thông báo điều hành từ Ban Quản Lý tới đúng phân nhóm nhận tin (`ALL_RESIDENTS`, `AREA_RESIDENTS`, `EXPIRING_RESIDENTS`, `ALL_GUARDS`, `RESIDENT`), đồng thời hiển thị phân loại thông báo (`SYSTEM`, `TICKET_EXPIRING`, `VIOLATION`).
- **Dữ liệu đầu vào:** `notifications` (hộp thư cá nhân của tài khoản đang đăng nhập — có thể rỗng ở tài khoản Admin), `areas`, `residents`, `selectedNotification`, `previewAudience` (mặc định `ALL_RESIDENTS`), `previewAreaId`, `lastBroadcastPulse` (kích hoạt ngay khi gửi thành công từ `FormDialog`).
- **Cảnh 3D:**
  - Trung tâm là **Trạm Điều Hành BQL** với tháp phát sóng ánh sáng.
  - Bao quanh là 3 cụm mô hình rõ nghĩa: *Khối Tòa Căn Hộ* (Cư dân), *Khối Hầm Xe nhiều khu* (Cư dân theo bãi / sắp hết hạn), và *Bốt Bảo Vệ Cổng* (Bảo vệ trực ca).
  - Các vòng sóng đồng tâm và đường dẫn xung ánh sáng phóng tới đúng cụm đích của `previewAudience` đang chọn, đổi màu theo loại tin (`SYSTEM` xanh dương, `TICKET_EXPIRING` vàng, `VIOLATION` đỏ). Kể cả khi hộp thư cá nhân rỗng `0` tin, sân khấu 3D vẫn vận hành đầy đủ dựa trên số liệu thật của `areas` và `residents`.
- **Tương tác *(quyết định kỹ thuật khớp mã nguồn hiện có)*:**
  - Giữ nguyên danh sách `.notification-list` hiện có (không đổi sang `DataTable`) và giữ nguyên hành vi click đánh dấu đã đọc với tin chưa đọc để không phá luồng hiện tại; click vào bản tin đồng thời cập nhật nội dung/màu phân loại lên cột thông tin 2D.
  - Trên cột 2D của sân khấu 3D có **5 nút chọn nhanh nhóm đối tượng** để mô phỏng trước vùng phủ sóng ngay trên 3D (kèm chọn nhanh bãi xe khi chọn `AREA_RESIDENTS`) và nút **"Soạn & phát cho nhóm này"** mở `FormDialog` đã điền sẵn đúng `audience` đó. Ngay khi đóng modal sau khi gửi thành công, kích hoạt 1 đợt xung phát sóng mạnh lan tỏa tới cụm đích trên cảnh 3D.

### 4.8. Cư dân (`/residents`) — `ResidentIdentity3D.jsx`
- **Nghiệp vụ mô phỏng:** Hồ sơ định danh cư dân gắn với căn hộ và trạng thái quyền sử dụng dịch vụ gửi xe (`ACTIVE` / `INACTIVE` — khi khóa sẽ thu hồi phiên đăng nhập).
- **Dữ liệu đầu vào:** `residents`, `selectedResident` (`residentCode`, `user`, `apartment`, `identityNumber`, `status`).
- **Cảnh 3D:**
  - Bên trái là **Thẻ Định Danh Cư Dân 3D** 2 mặt xoay nhẹ (tương tự độ sắc nét của `TicketPass3D`): mặt trước hiển thị `residentCode`, họ tên, căn hộ (`building-apartmentNumber`), trạng thái chip xác thực; mặt sau hiển thị thông tin liên hệ và CCCD đã che bớt 4 số giữa bảo mật.
  - Bên phải là **Tháp Căn Hộ mini** với tầng tương ứng phát sáng và dây liên kết ánh sáng nối từ thẻ sang căn hộ (chuyển đứt/xám nếu chưa gán căn hộ hoặc tài khoản `INACTIVE`).
- **Tương tác:** Bấm dòng cư dân → lật nhẹ thẻ cập nhật thông tin mới; nút **Lật mặt sau / mặt trước** trên thanh điều khiển 3D.

### 4.9. Nhân viên (`/staff`) — `StaffCommand3D.jsx`
- **Nghiệp vụ mô phỏng:** Ma trận phân quyền đầy đủ 4 vai trò đang được API `GET /users` quản lý (`ADMIN`: Quản trị viên toàn quyền; `MANAGER`: Quản lý tòa nhà duyệt hồ sơ & thu phí; `GUARD`: Bảo vệ trực cổng quét QR; `RESIDENT`: Tài khoản Cư dân dùng App Mobile) cùng trạng thái tài khoản (`ACTIVE`, `INACTIVE`, `LOCKED`).
- **Dữ liệu đầu vào:** `users`, `selectedUser`, `roleFilter`.
- **Cảnh 3D *(quyết định kỹ thuật mở rộng thành 4 khu để khớp 100% dữ liệu `GET /users` và `roleFilter`)*:**
  - Mặt bằng điều hành chia **4 khu vực rõ ràng**: **Phòng Điều Hành (`ADMIN`)** ở trung tâm cao, **Văn Phòng BQL (`MANAGER`)** bên trái, **Bốt Trực Cổng Barrier (`GUARD`)** bên phải, và **Cổng Ứng Dụng Cư Dân (`RESIDENT`)** ở cụm mặt tiền căn hộ.
  - Mỗi tài khoản hiển thị thành một quân cờ/huy hiệu nhân sự phát sáng đứng tại khu vai trò của mình (xanh lục `ACTIVE`, xám `INACTIVE`, đỏ có vòng khóa `LOCKED`; nhóm gọn nếu số lượng lớn).
- **Tương tác:** Bấm bất kỳ dòng nào trong bảng (kể cả 5 tài khoản `RESIDENT` xuất hiện đầu tiên trong dữ liệu mẫu) → camera zoom mượt vào đúng khu vực của vai trò đó, nhân sự đang chọn nổi sáng vòng định vị cyan; `roleFilter` (4 vai trò) đồng bộ nhấn sáng khu tương ứng.

### 4.10. Nhật ký kiểm toán (`/audit-logs`) — `AuditLedger3D.jsx`
- **Nghiệp vụ mô phỏng:** Dòng sự kiện kiểm toán không thể chối bỏ (`AuditLog`: ai làm `actor`/`actorRole`, làm gì `action`, tác động lên thực thể nào `entity #entityId`, thời điểm `createdAt`, lý do `reason`).
- **Dữ liệu đầu vào:** `logs` (tối đa 24 bản ghi mới nhất trong tập đã lọc để giữ 60fps), `selectedLog`.
- **Cảnh 3D:**
  - Chuỗi các **khối lăng trụ kiểm toán 3D** nối tiếp nhau theo trục thời gian bằng thanh dẫn ánh sáng (tượng trưng chuỗi dấu vết tuần tự). Mỗi `entity` mang một màu nhận diện riêng (`Payment` xanh lục, `ParkingTicket` cyan, `ParkingRegistration` lam, `ParkingSession` tím lam nhẹ, `Violation` đỏ, `PriceConfig` vàng, `User` cam).
  - Khối của bản ghi đang chọn phóng lớn hơn, xoay nổi lên trên chuỗi, với 2 trụ tia chiếu đối chiếu: *Chủ thể (`actorRole`)* → *Hành động (`action`)* → *Đối tượng (`entity #entityId`)*.
- **Tương tác:** Bấm bất kỳ dòng nào trong bảng nhật ký (hoặc bấm phím `Trước / Sau` trên sân khấu 3D) để trượt chuỗi khối theo dòng thời gian, trực quan hóa truy vết sự cố/gian lận.

---

## 5. Ràng Buộc Kỹ Thuật, Hiệu Năng & Kiểm Chứng

### Hiệu năng & Tách gói (Code-splitting)
- Tất cả 10 component 3D mới được nhập qua `React.lazy()` kèm một wrapper `<Scene3DFallback />` nhẹ, nên mỗi trang chỉ tải mã cảnh 3D của riêng mình.
- Cấu hình `manualChunks` trong `web-admin/vite.config.js` tách `three` thành chunk vendor riêng (cache tốt giữa các lần build và xóa cảnh báo chunk > 500KB ở file nghiệp vụ).
- Giới hạn số đối tượng 3D mỗi cảnh: ưu tiên dùng `InstancedMesh` cho các khối lặp (ô căn hộ khi số lượng > 24, vạch lưới, cột chuỗi kiểm toán) để giữ draw call `< 60`.

### Kiểm chứng bắt buộc cho từng chức năng (và toàn hệ thống)
Sau mỗi nhóm chức năng hoàn thành (và cuối đợt):
1. **Lint & Build:** `npx eslint src` (0 lỗi/0 cảnh báo mới) và `npm run build` trong `web-admin/`.
2. **Kiểm thử tự động toàn hệ thống:** Chạy `npm run check` và `npm run test:system` trong `backend/` đảm bảo `90/90` test + `SMOKE_OK` + `BUSINESS_UI_OK` + `MOBILE_API_SMOKE_OK`.
3. **Kiểm chứng trực quan 3D (Visual QA):** Chụp ảnh thực tế bằng Playwright trên cả Desktop (`1440×900`) và Mobile (`390×844`) cho từng trang mới có 3D, kiểm tra trực tiếp hình ảnh để chắc chắn:
   - WebGL render sắc nét, đúng góc chiếu, không bị tối/cháy sáng, không Z-fighting, không cắt chữ biển LED.
   - 0 lỗi console, 0 lỗi pageerror, 0 lỗi tràn khung ngang.
   - Dữ liệu trên 3D thay đổi đúng khi bấm chọn dòng khác trong bảng.

---

## 6. Những Điểm Để Dành Cho Giai Đoạn Lập Kế Hoạch & Triển Khai
- Thứ tự gom các chức năng thành từng chặng/commit nhỏ gọn (phù hợp làm cuốn chiếu từng chức năng 1 và kiểm chứng từng bước).
- Chi tiết kích thước hình học, tọa độ camera chính xác của từng cảnh 3D và tinh chỉnh ánh sáng sau khi xem ảnh chụp thực tế.
- Chi tiết CSS responsive trong `web-admin/src/styles.css` cho `.sim3d-card` và trạng thái `.selected-row`.
