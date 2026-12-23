# Tài liệu Thiết kế Kiến trúc Hệ thống (`doan4`)

Tài liệu này mô tả kiến trúc tổng thể, mô hình dữ liệu quan hệ (ERD), phân rã Use Case theo 4 vai trò và các luồng tuần tự (Sequence) cốt lõi của hệ thống **Quản lý gửi xe tháng chung cư**, đối chiếu trực tiếp với mã nguồn thực tế tại `backend/prisma/schema.prisma` và `backend/src/`.

---

## 1. Sơ đồ Kiến trúc Tổng thể 3 Tầng

Hệ thống tách biệt rõ tầng giao diện (Web Admin 3D & Mobile App) với tầng dịch vụ REST API tập trung và cơ sở dữ liệu quan hệ MariaDB/MySQL.

```mermaid
flowchart TB
    subgraph Clients["Tầng Giao diện (Clients)"]
        Web["Web Admin (React 19 + Vite + Fluent UI + Three.js 3D)\nVai trò: ADMIN, MANAGER"]
        AppGuard["App Bảo vệ (Expo React Native + Camera QR)\nVai trò: GUARD"]
        AppResident["App Cư dân (Expo React Native)\nVai trò: RESIDENT"]
    end

    subgraph Backend["Tầng Ứng dụng (Node.js + TypeScript + Express 5)"]
        MW["Middleware: Helmet, CORS, RateLimit, JWT Auth, RBAC, Zod Validate"]
        Routes["REST API /api/v1 & Swagger UI /api-docs"]
        Services["Business Services\n(Auth, Management, Registration, Payment, Ticket, Parking, Violation, Notification, Report, Audit)"]
        Cron["Background Job (node-cron)\nĐồng bộ vé đến hạn / hết hạn & nhắc gia hạn"]
        Prisma["Prisma ORM (@prisma/adapter-mariadb)"]
    end

    subgraph Data["Tầng Dữ liệu & Hạ tầng"]
        DB[("MySQL / MariaDB\n14 bảng + khóa bi quan Transaction")]
        Mail["SMTP Mailer (Nodemailer)"]
    end

    Web -->|"HTTPS / JSON (Bearer JWT)"| MW
    AppGuard -->|"HTTPS / JSON (Bearer JWT)"| MW
    AppResident -->|"HTTPS / JSON (Bearer JWT)"| MW
    MW --> Routes --> Services --> Prisma --> DB
    Cron --> Prisma
    Services --> Mail
```

---

## 2. Sơ đồ Thực thể Quan hệ (ERD — 14 Bảng)

Đối chiếu chính xác với `backend/prisma/schema.prisma`, sử dụng các khóa duy nhất nghiệp vụ (`openRequestKey`, `activeVehicleKey`, `paidRegistrationKey`, `openVehicleKey`, `idempotencyKey`, `checkInRequestKey`, `checkOutRequestKey`, `dedupKey`) để bảo vệ tính toàn vẹn khi có nhiều yêu cầu đồng thời.

```mermaid
erDiagram
    User ||--o| Resident : "has profile"
    User ||--o{ RefreshToken : "owns"
    User ||--o{ Notification : "receives"
    User ||--o{ AuditLog : "performs"
    User ||--o{ ParkingRegistration : "reviews"
    User ||--o{ Payment : "confirms"
    User ||--o{ ParkingSession : "checks in/out"
    User ||--o{ Violation : "creates/resolves"

    Apartment ||--o{ Resident : "houses"
    Resident ||--o{ Vehicle : "owns"
    Resident ||--o{ ParkingRegistration : "submits"
    Resident ||--o{ Notification : "linked"

    Vehicle ||--o{ ParkingRegistration : "registered"
    Vehicle ||--o{ ParkingTicket : "assigned"
    Vehicle ||--o{ ParkingSession : "enters/exits"
    Vehicle ||--o{ Violation : "incurs"

    ParkingArea ||--o{ PriceConfig : "overrides price"
    ParkingArea ||--o{ ParkingRegistration : "targets"
    ParkingArea ||--o{ ParkingTicket : "grants access"
    ParkingArea ||--o{ ParkingSession : "hosts"

    ParkingPlan ||--o{ PriceConfig : "priced by"
    ParkingPlan ||--o{ ParkingRegistration : "selected"
    ParkingPlan ||--o{ ParkingTicket : "defines duration"

    PriceConfig ||--o{ ParkingRegistration : "snapshots"
    PriceConfig ||--o{ ParkingTicket : "snapshots"

    ParkingRegistration ||--o{ Payment : "settled by"
    ParkingRegistration ||--o| ParkingTicket : "issues"

    ParkingTicket ||--o{ ParkingRegistration : "renewed by"
    ParkingTicket ||--o{ Payment : "linked"
    ParkingTicket ||--o{ ParkingSession : "validated by"
    ParkingTicket ||--o{ Violation : "referenced"

    ParkingSession ||--o{ Violation : "referenced"

    User {
        int id PK
        string email UK
        string passwordHash
        string fullName
        string phone UK
        UserRole role
        AccountStatus status
    }

    Apartment {
        int id PK
        string building
        int floor
        string apartmentNumber
        string ownerName
        CommonStatus status
    }

    Resident {
        int id PK
        int userId FK
        int apartmentId FK
        string residentCode UK
        string identityNumber UK
        CommonStatus status
    }

    Vehicle {
        int id PK
        int residentId FK
        string licensePlate
        string normalizedPlate UK
        VehicleType type
        CommonStatus status
    }

    ParkingArea {
        int id PK
        string code UK
        string name
        int capacity
        CommonStatus status
    }

    ParkingPlan {
        int id PK
        string code UK
        string name
        VehicleType vehicleType
        decimal monthlyPrice
        int durationMonths
    }

    PriceConfig {
        int id PK
        int planId FK
        int areaId FK
        decimal amount
        datetime effectiveFrom
        datetime effectiveTo
    }

    ParkingRegistration {
        int id PK
        int residentId FK
        int vehicleId FK
        int planId FK
        int areaId FK
        RegistrationType type
        RegistrationStatus status
        decimal quotedAmount
        string openRequestKey UK
        datetime expiresAt
    }

    Payment {
        int id PK
        int registrationId FK
        int ticketId FK
        string paymentCode UK
        decimal amount
        PaymentMethod method
        PaymentStatus status
        string idempotencyKey UK
        string paidRegistrationKey UK
    }

    ParkingTicket {
        int id PK
        int registrationId UK
        int vehicleId FK
        string ticketCode UK
        string qrToken UK
        int qrVersion
        datetime startDate
        datetime endDate
        TicketStatus status
        string activeVehicleKey UK
    }

    ParkingSession {
        int id PK
        int vehicleId FK
        int ticketId FK
        int areaId FK
        SessionStatus status
        string openVehicleKey UK
        string checkInRequestKey UK
        string checkOutRequestKey UK
    }

    Violation {
        int id PK
        int vehicleId FK
        ViolationType type
        ViolationStatus status
        decimal fineAmount
        string dedupKey UK
    }

    AuditLog {
        bigint id PK
        int actorId FK
        UserRole actorRole
        string action
        string entity
        string entityId
        json metadata
    }

    Notification {
        int id PK
        int userId FK
        NotificationType type
        string title
        string dedupKey UK
        datetime readAt
    }

    RefreshToken {
        int id PK
        int userId FK
        string tokenHash UK
        datetime expiresAt
        datetime revokedAt
    }
```

---

## 3. Phân rã Chức năng theo 4 Vai trò (Use Case)

```mermaid
flowchart LR
    Admin["Quản trị viên (ADMIN)"]
    Manager["Quản lý BQL (MANAGER)"]
    Guard["Bảo vệ trực cổng (GUARD)"]
    Resident["Cư dân (RESIDENT)"]

    subgraph Core["Chức năng Hệ thống"]
        UC1["Quản lý nhân sự & phân quyền\n(/users)"]
        UC2["Xem nhật ký kiểm toán\n(/audit-logs)"]
        UC3["Quản lý danh mục\n(Căn hộ, Cư dân, Xe, Bãi, Gói, Giá)"]
        UC4["Duyệt / Từ chối đăng ký\n& Thu tiền / Hoàn tiền"]
        UC5["Quản lý vé tháng\n(Khóa, Mở, Hủy, Cấp lại QR)"]
        UC6["Xác minh xe ra thủ công\n& Hiệu chỉnh lượt"]
        UC7["Báo cáo vận hành, xuất CSV\n& Phát thông báo BQL"]
        UC8["Xác thực QR & Ghi nhận vào/ra bãi\n(Đối chiếu biển số & bãi)"]
        UC9["Tra cứu biển số & Lập biên bản vi phạm"]
        UC10["Đăng ký xe, đăng ký/gia hạn vé tháng\n& Quản lý mã QR cá nhân"]
    end

    Admin --> UC1
    Admin --> UC2
    Admin --> UC3
    Admin --> UC4
    Admin --> UC5
    Admin --> UC6
    Admin --> UC7

    Manager --> UC3
    Manager --> UC4
    Manager --> UC5
    Manager --> UC6
    Manager --> UC7

    Guard --> UC8
    Guard --> UC9

    Resident --> UC10
```

---

## 4. Sơ đồ Tuần tự (Sequence Diagrams) các Luồng Cốt lõi

### 4.1. Luồng Đăng ký → Duyệt → Thanh toán → Phát hành Vé QR

```mermaid
sequenceDiagram
    actor Resident as Cư dân (App)
    actor Manager as Quản lý (Web Admin)
    participant API as Backend API
    participant DB as MariaDB (Transaction)

    Resident->>API: POST /api/v1/registrations (vehicleId, planId, areaId)
    API->>DB: Kiểm tra xe, gói, giá áp dụng & khóa openRequestKey
    DB-->>API: Lưu ParkingRegistration (PENDING, quotedAmount)
    API-->>Resident: 201 Created

    Manager->>API: PATCH /api/v1/registrations/:id/approve
    API->>DB: Khóa bãi + xe, kiểm tra công suất đỉnh khoảng [start, end)
    DB-->>API: Cập nhật status=APPROVED (giữ chỗ tạm trong 30 ngày)
    API-->>Manager: 200 OK (+ gửi Notification cho cư dân)

    Manager->>API: POST /api/v1/payments (registrationId, method, idempotencyKey)
    API->>DB: Kiểm tra lại hiệu lực & sức chứa, khóa paidRegistrationKey
    DB-->>API: Tạo Payment (PAID) + ParkingTicket (qrToken, activeVehicleKey)
    API-->>Manager: 201 Created (trả về Payment + Ticket)
```

### 4.2. Luồng Bảo vệ Quét QR Kiểm soát Vào/Ra Bãi

```mermaid
sequenceDiagram
    actor Guard as Bảo vệ (App)
    participant API as Backend API
    participant DB as MariaDB (Transaction)

    Guard->>Guard: Chọn bãi đang trực, nhập cổng và biển số thực tế
    Guard->>API: POST /api/v1/parking/verify-qr (qrToken, areaId, licensePlate, mode)
    API->>DB: Đồng bộ trạng thái vé, đối chiếu QR, biển số, bãi & trạng thái xe
    DB-->>API: Thông tin vé hợp lệ (mode OUT cho phép vé EXPIRED ra bãi)
    API-->>Guard: 200 OK (hiển thị hộp thoại xác nhận đối chiếu)

    Guard->>API: POST /api/v1/parking/check-in hoặc /check-out (requestId)
    API->>DB: Khóa bãi + xe, kiểm tra sức chứa/openVehicleKey/idempotency
    DB-->>API: Tạo/đóng ParkingSession (PARKING -> COMPLETED)
    API-->>Guard: 201 Created / 200 OK
```

### 4.3. Luồng Chặn Hoàn tiền khi Xe còn trong Bãi → Xác minh Xe ra → Hoàn tiền

```mermaid
sequenceDiagram
    actor Manager as Quản lý (Web Admin)
    participant API as Backend API
    participant DB as MariaDB (Transaction)

    Manager->>API: PATCH /api/v1/payments/:id/status (REFUNDED)
    API->>DB: Kiểm tra xe có ParkingSession mở (openVehicleKey) không
    DB-->>API: Phát hiện xe vẫn đang trong bãi
    API-->>Manager: 409 Conflict (VEHICLE_CURRENTLY_PARKING)

    Manager->>API: POST /api/v1/parking/sessions/:id/manual-checkout (gate, reason)
    API->>DB: Đóng phiên (status=ABNORMAL, xóa openVehicleKey) + ghi AuditLog
    DB-->>API: Hoàn tất xác minh xe ra
    API-->>Manager: 200 OK

    Manager->>API: PATCH /api/v1/payments/:id/status (REFUNDED)
    API->>DB: Payment=REFUNDED, Registration=CANCELLED, Ticket=REVOKED + AuditLog
    DB-->>API: Giao dịch rollback-safe hoàn tất
    API-->>Manager: 200 OK (QR cũ lập tức mất hiệu lực)
```
