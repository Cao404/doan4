---
description: Tự động phân tích yêu cầu và định tuyến sang skill/plugin phù hợp nhất cho đồ án Quản lý gửi xe tháng chung cư (không yêu cầu người dùng nhớ tên skill).
---

# Hướng dẫn vận hành Agent cho đồ án (`d:\BTL_đoan4`)

## 1. Nguyên tắc tự động chọn Skill (người dùng không cần nhớ tên skill)

Trước khi thực hiện mọi yêu cầu mới (kể cả câu hỏi hoặc chỉnh sửa nhỏ), agent tự:
1. **Phân tích mục tiêu thực sự** của yêu cầu (quy trình, nghiệp vụ, UI/UX, code theo stack, kiểm thử, bảo mật, vẽ sơ đồ, báo cáo/slide hay Git).
2. **Chọn lọc đúng 1–3 skill phù hợp nhất** (không nạp dàn trải để giữ ngữ cảnh sạch và sắc bén):
   - **Ưu tiên skill quy trình trước** (ví dụ: lên ý tưởng/kế hoạch trước khi code lớn, debug có hệ thống trước khi sửa lỗi, kiểm chứng bằng lệnh thực tế trước khi báo xong).
   - **Sau đó nạp đúng 1–2 skill chuyên môn** khớp trực tiếp thành phần đang làm (`backend`, `web-admin`, `app-baove`, hoặc báo cáo/slide).
3. **Đọc trực tiếp `SKILL.md` khi cần**: một số skill trên máy bị ẩn khỏi danh sách tự động do giới hạn ngữ cảnh hoặc có cờ `disable-model-invocation: true`. Nếu bảng định tuyến bên dưới khớp yêu cầu, chủ động đọc file `SKILL.md` tương ứng trước khi làm.
4. **Minh bạch ngắn gọn**: nêu 1 câu cho người dùng biết đã chọn skill nào và vì sao phù hợp.

## 2. Bảng định tuyến Skill theo nhu cầu

| Khi người dùng yêu cầu... | Chọn skill / plugin phù hợp nhất | Đường dẫn `SKILL.md` (nếu không hiện sẵn) |
|---|---|---|
| Thêm tính năng mới / sửa lớn | `brainstorming` → `writing-plans` | Plugin `superpowers` |
| Tìm & sửa lỗi / test bị fail | `systematic-debugging` | Plugin `superpowers` |
| Chuẩn bị báo hoàn thành / commit | `verification-before-completion` | Plugin `superpowers` |
| Phân tích nghiệp vụ, luồng thực tế, đặc tả | `business-analysis` | `C:\Users\LEGION\.gemini\config\skills\business-analysis\SKILL.md` |
| Tra cứu tài liệu thư viện mới nhất | `context7-mcp` (plugin Context7) | Plugin `context7` |
| Tham khảo mẫu màn hình / luồng UI thực tế | `best-practices` → `search` (plugin Mobbin) | Plugin `mobbin` |
| Thiết kế mới / nâng cấp giao diện web | Chọn 1: `redesign-existing-projects` (nâng cấp UI có sẵn), `design-taste-frontend` hoặc `frontend-design` (dựng mới), `web-design-guidelines` (audit UI/UX) | `C:\Users\LEGION\.agents\skills\frontend-design\SKILL.md` |
| Làm hiệu ứng 3D WebGL / chuyển động nâng cao | `ui-3d-web` (Three.js/3D), `gpt-taste` (GSAP ScrollTrigger) | `C:\Users\LEGION\.gemini\config\skills\ui-3d-web\SKILL.md` |
| Tối ưu / code `web-admin` (React + Vite) | `vercel-react-best-practices` | `C:\Users\LEGION\.agents\skills\vercel-react-best-practices\SKILL.md` |
| Tối ưu / code `app-baove` (Expo React Native) | `vercel-react-native-skills`, thêm `expo-animation` khi làm animation | `C:\Users\LEGION\.agents\skills\expo-animation\SKILL.md` |
| Tối ưu / code `backend` (Node/TS + Prisma + MySQL) | `prisma-client-api` | `C:\Users\LEGION\.agents\skills\prisma-client-api\SKILL.md` |
| Kiểm thử toàn bộ chức năng & luồng nghiệp vụ | `qa-web-app-testing` + `playwright-best-practices` hoặc `e2e-testing-patterns` | `C:\Users\LEGION\.agents\skills\playwright-best-practices\SKILL.md` |
| Debug trực tiếp trình duyệt / A11y / hiệu năng | `chrome-devtools`, `a11y-debugging` | Plugin `chrome-devtools-plugin` |
| Review code, săn bug, kiểm tra bảo mật trước khi nộp | `code-review`, `find-bugs`, `security-review` | `C:\Users\LEGION\.agents\skills\security-review\SKILL.md` |
| Rà soát sâu & tái cấu trúc kiến trúc codebase | `improve-codebase-architecture` (chỉ gọi khi cần phân tích kiến trúc sâu) | `C:\Users\LEGION\.agents\skills\improve-codebase-architecture\SKILL.md` |
| Vẽ sơ đồ kiến trúc, Use Case, ERD, Sequence cho báo cáo | `archify` (từ codebase), `design-doc-mermaid` (Mermaid), `drawio-skill` (xuất `.drawio` chỉnh sửa được) | `C:\Users\LEGION\.agents\skills\archify\SKILL.md`, `C:\Users\LEGION\.agents\skills\drawio-skill\SKILL.md` |
| Viết báo cáo Word / bảng Excel / Slide bảo vệ | `docx`, `xlsx`, `pptx` + `pptx-quality-gates`, hoặc `gslides` (Google Slides) | `C:\Users\LEGION\.agents\skills\docx\SKILL.md`, `C:\Users\LEGION\.agents\skills\pptx\SKILL.md`, `C:\Users\LEGION\.agents\skills\xlsx\SKILL.md` |
| Commit, phân nhánh, pre-commit hook, push Git | `git-commit`, `git-workflow-and-versioning`, `setup-pre-commit` | `C:\Users\LEGION\.agents\skills\git-commit\SKILL.md`, `C:\Users\LEGION\.agents\skills\git-workflow-and-versioning\SKILL.md` |
| Lên lịch chạy định kỳ (vd: tự test & push hằng ngày) | `automation` | Built-in `automation` |
| Thiếu skill cho một nhu cầu hoàn toàn mới | `find-skills` | `C:\Users\LEGION\.agents\skills\find-skills\SKILL.md` |

## 3. Lưu ý kỹ thuật riêng của dự án `d:\BTL_đoan4`

- **Kiểm chứng UI trực quan**: sau khi sửa giao diện hoặc vẽ sơ đồ, mở/chụp ảnh màn hình để kiểm tra thực tế lỗi tràn khung, lệch bố cục, chữ bị cắt trước khi báo hoàn thành.
- **Kiểm thử trước khi commit/push**: chạy `npm run check` và `npm run test:system` trong thư mục `backend/` (dùng DB tạm cô lập, kiểm tra cả `backend`, `web-admin` và `app-baove`). Không push nếu test nghiệp vụ chưa đạt.
- **Lưu ý Git HTTPS trên Windows trong môi trường proxy**: nếu Git báo `schannel: SEC_E_UNTRUSTED_ROOT`, chạy lệnh Git trong phiên với biến môi trường `GIT_CONFIG_COUNT=1`, `GIT_CONFIG_KEY_0=http.sslBackend`, `GIT_CONFIG_VALUE_0=openssl` để Git dùng đúng chứng chỉ `GIT_SSL_CAINFO` của môi trường (giữ nguyên xác thực TLS).
