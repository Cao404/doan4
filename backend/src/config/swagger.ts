type ParamSpec = {
  name: string;
  in: 'path' | 'query';
  required?: boolean;
  description: string;
  schema: Record<string, unknown>;
};

type OpSpec = {
  summary: string;
  description: string;
  public?: boolean;
  created?: boolean;
  query?: ParamSpec[];
  requestSchema?: string;
  requestRequired?: boolean;
};

const idParam: ParamSpec = {
  name: 'id',
  in: 'path',
  required: true,
  description: 'Mã định danh bản ghi (số nguyên dương)',
  schema: { type: 'integer', minimum: 1 },
};

const q = {
  status: (values: string[], desc: string): ParamSpec => ({
    name: 'status',
    in: 'query',
    required: false,
    description: desc,
    schema: { type: 'string', enum: values },
  }),
  areaId: (): ParamSpec => ({
    name: 'areaId',
    in: 'query',
    required: false,
    description: 'Lọc theo mã bãi xe',
    schema: { type: 'integer', minimum: 1 },
  }),
  from: (desc = 'Ngày bắt đầu lọc (YYYY-MM-DD hoặc ISO-8601)'): ParamSpec => ({
    name: 'from',
    in: 'query',
    required: false,
    description: desc,
    schema: { type: 'string', format: 'date-time' },
  }),
  to: (desc = 'Ngày kết thúc lọc (YYYY-MM-DD hoặc ISO-8601)'): ParamSpec => ({
    name: 'to',
    in: 'query',
    required: false,
    description: desc,
    schema: { type: 'string', format: 'date-time' },
  }),
  vehicleType: (): ParamSpec => ({
    name: 'vehicleType',
    in: 'query',
    required: false,
    description: 'Lọc theo loại phương tiện',
    schema: { type: 'string', enum: ['MOTORBIKE', 'CAR', 'BICYCLE', 'ELECTRIC_BIKE'] },
  }),
  entity: (): ParamSpec => ({
    name: 'entity',
    in: 'query',
    required: false,
    description: 'Tên thực thể bị tác động trong nhật ký kiểm toán',
    schema: { type: 'string', maxLength: 80 },
  }),
  action: (): ParamSpec => ({
    name: 'action',
    in: 'query',
    required: false,
    description: 'Mã hành động trong nhật ký kiểm toán',
    schema: { type: 'string', maxLength: 80 },
  }),
};

const reportQueryParams: ParamSpec[] = [
  q.from('Ngày bắt đầu kỳ báo cáo (YYYY-MM-DD theo UTC+7)'),
  q.to('Ngày kết thúc kỳ báo cáo (YYYY-MM-DD theo UTC+7)'),
  q.vehicleType(),
];

const routeSpecs: Record<string, Record<string, OpSpec>> = {
  '/auth/register': {
    post: {
      summary: 'Đăng ký tài khoản cư dân mới',
      description: 'Tạo tài khoản vai trò RESIDENT và hồ sơ cư dân tương ứng.',
      public: true,
      created: true,
      requestSchema: 'RegisterRequest',
      requestRequired: true,
    },
  },
  '/auth/login': {
    post: {
      summary: 'Đăng nhập hệ thống',
      description: 'Xác thực email/mật khẩu và cấp cặp JWT access token + refresh token.',
      public: true,
      requestSchema: 'LoginRequest',
      requestRequired: true,
    },
  },
  '/auth/refresh': {
    post: {
      summary: 'Làm mới phiên đăng nhập (token rotation)',
      description: 'Thu hồi refresh token cũ và cấp cặp access/refresh token mới.',
      public: true,
      requestSchema: 'RefreshTokenRequest',
      requestRequired: true,
    },
  },
  '/auth/logout': {
    post: {
      summary: 'Đăng xuất phiên hiện tại',
      description: 'Thu hồi refresh token được gửi lên khỏi cơ sở dữ liệu.',
      public: true,
      requestSchema: 'RefreshTokenRequest',
      requestRequired: true,
    },
  },
  '/auth/me': {
    get: {
      summary: 'Lấy thông tin tài khoản đang đăng nhập',
      description: 'Trả về thông tin tài khoản và hồ sơ cư dân gắn kèm (nếu có).',
    },
    patch: {
      summary: 'Tự cập nhật hồ sơ cá nhân',
      description: 'Cho phép người dùng hiện tại cập nhật họ tên và số điện thoại.',
      requestSchema: 'UpdateProfileRequest',
      requestRequired: true,
    },
  },
  '/auth/sessions': {
    get: {
      summary: 'Xem danh sách phiên đăng nhập đang hoạt động',
      description: 'Trả về số lượng và thời gian hiệu lực của các refresh token chưa thu hồi.',
    },
  },
  '/auth/logout-all': {
    post: {
      summary: 'Đăng xuất khỏi mọi thiết bị',
      description: 'Thu hồi toàn bộ refresh token đang hoạt động của tài khoản hiện tại và ghi AuditLog.',
    },
  },
  '/auth/change-password': {
    post: {
      summary: 'Đổi mật khẩu tài khoản hiện tại',
      description: 'Xác minh mật khẩu cũ, cập nhật mật khẩu mới và thu hồi toàn bộ refresh token đang mở.',
      requestSchema: 'ChangePasswordRequest',
      requestRequired: true,
    },
  },

  '/users': {
    get: {
      summary: 'Danh sách tài khoản nhân sự và cư dân',
      description: 'Chỉ ADMIN được phép xem danh sách toàn bộ tài khoản hệ thống.',
    },
    post: {
      summary: 'Tạo tài khoản nhân sự mới',
      description: 'Chỉ ADMIN được phép tạo tài khoản GUARD, MANAGER hoặc ADMIN.',
      created: true,
      requestSchema: 'UserCreateRequest',
      requestRequired: true,
    },
  },
  '/users/{id}': {
    patch: {
      summary: 'Cập nhật thông tin hoặc phân quyền tài khoản',
      description: 'Chỉ ADMIN được phép đổi vai trò, trạng thái, họ tên hoặc SĐT tài khoản.',
      requestSchema: 'UserPatchRequest',
      requestRequired: true,
    },
  },

  '/residents': {
    get: {
      summary: 'Danh sách cư dân',
      description: 'MANAGER/ADMIN xem toàn bộ cư dân; RESIDENT chỉ xem hồ sơ của chính mình.',
    },
    post: {
      summary: 'Tạo mới cư dân',
      description: 'MANAGER/ADMIN tạo tài khoản và hồ sơ cư dân gắn căn hộ.',
      created: true,
      requestSchema: 'ResidentCreateRequest',
      requestRequired: true,
    },
  },
  '/residents/{id}': {
    get: {
      summary: 'Chi tiết hồ sơ cư dân',
      description: 'MANAGER/ADMIN xem mọi cư dân; RESIDENT chỉ xem hồ sơ của mình.',
    },
    patch: {
      summary: 'Cập nhật thông tin cư dân',
      description: 'MANAGER/ADMIN sửa đầy đủ thông tin; RESIDENT chỉ sửa thông tin cá nhân được phép.',
      requestSchema: 'ResidentUpdateRequest',
      requestRequired: true,
    },
    delete: {
      summary: 'Vô hiệu hóa hoặc xóa cư dân',
      description: 'Chỉ MANAGER/ADMIN thực hiện khi cư dân không còn ràng buộc hoạt động.',
    },
  },

  '/apartments': {
    get: {
      summary: 'Danh sách căn hộ chung cư',
      description: 'Chỉ MANAGER/ADMIN tra cứu danh mục căn hộ.',
    },
    post: {
      summary: 'Thêm căn hộ mới',
      description: 'MANAGER/ADMIN khai báo căn hộ mới theo tòa nhà, tầng và số căn.',
      created: true,
      requestSchema: 'ApartmentRequest',
      requestRequired: true,
    },
  },
  '/apartments/{id}': {
    get: {
      summary: 'Chi tiết căn hộ',
      description: 'Chỉ MANAGER/ADMIN xem chi tiết căn hộ và danh sách cư dân.',
    },
    patch: {
      summary: 'Cập nhật thông tin căn hộ',
      description: 'MANAGER/ADMIN cập nhật thông tin chủ hộ hoặc trạng thái căn hộ.',
      requestSchema: 'ApartmentPatchRequest',
      requestRequired: true,
    },
    delete: {
      summary: 'Xóa căn hộ',
      description: 'MANAGER/ADMIN xóa căn hộ khi không còn cư dân gắn kết.',
    },
  },

  '/vehicles': {
    get: {
      summary: 'Danh sách phương tiện',
      description: 'MANAGER/ADMIN xem tất cả xe; RESIDENT chỉ xem xe thuộc sở hữu của mình.',
    },
    post: {
      summary: 'Đăng ký phương tiện mới',
      description: 'Cư dân hoặc quản lý thêm xe kèm chuẩn hóa biển số tự động.',
      created: true,
      requestSchema: 'VehicleRequest',
      requestRequired: true,
    },
  },
  '/vehicles/{id}': {
    get: {
      summary: 'Chi tiết phương tiện',
      description: 'Trả về thông tin xe và quyền sở hữu tương ứng.',
    },
    patch: {
      summary: 'Cập nhật thông tin phương tiện',
      description: 'Chỉnh sửa thông tin hoặc trạng thái ACTIVE/INACTIVE của xe.',
      requestSchema: 'VehiclePatchRequest',
      requestRequired: true,
    },
    delete: {
      summary: 'Xóa phương tiện',
      description: 'Xóa hoặc ngừng sử dụng phương tiện khi không có vé/phiên đang mở.',
    },
  },

  '/plans': {
    get: {
      summary: 'Danh sách gói cước gửi xe tháng',
      description: 'Mọi tài khoản đã đăng nhập có thể xem danh sách gói gửi xe.',
    },
    post: {
      summary: 'Tạo gói cước gửi xe mới',
      description: 'MANAGER/ADMIN cấu hình gói cước theo loại xe và số tháng.',
      created: true,
      requestSchema: 'PlanRequest',
      requestRequired: true,
    },
  },
  '/plans/{id}': {
    get: {
      summary: 'Chi tiết gói cước gửi xe',
      description: 'Xem thông tin cấu hình của một gói cước gửi xe.',
    },
    patch: {
      summary: 'Cập nhật gói cước gửi xe',
      description: 'MANAGER/ADMIN chỉnh sửa tên, giá mặc định, thời hạn hoặc trạng thái gói.',
      requestSchema: 'PlanPatchRequest',
      requestRequired: true,
    },
    delete: {
      summary: 'Xóa gói cước gửi xe',
      description: 'MANAGER/ADMIN xóa gói cước chưa phát sinh ràng buộc.',
    },
  },

  '/areas': {
    get: {
      summary: 'Danh sách bãi đỗ xe chung cư',
      description: 'Mọi tài khoản đã đăng nhập xem danh sách bãi xe và sức chứa.',
    },
    post: {
      summary: 'Tạo bãi đỗ xe mới',
      description: 'MANAGER/ADMIN khai báo khu vực đỗ xe và sức chứa tối đa.',
      created: true,
      requestSchema: 'AreaRequest',
      requestRequired: true,
    },
  },
  '/areas/{id}': {
    get: {
      summary: 'Chi tiết bãi đỗ xe',
      description: 'Xem sức chứa, vị trí và trạng thái hoạt động của bãi xe.',
    },
    patch: {
      summary: 'Cập nhật bãi đỗ xe',
      description: 'MANAGER/ADMIN cập nhật sức chứa (không nhỏ hơn lượng chỗ đang giữ/đỗ) và thông tin bãi.',
      requestSchema: 'AreaPatchRequest',
      requestRequired: true,
    },
    delete: {
      summary: 'Xóa bãi đỗ xe',
      description: 'MANAGER/ADMIN xóa bãi xe không còn dữ liệu vận hành.',
    },
  },

  '/prices': {
    get: {
      summary: 'Danh sách bảng giá theo thời kỳ',
      description: 'Tra cứu bảng giá áp dụng theo gói cước và bãi xe.',
    },
    post: {
      summary: 'Tạo cấu hình giá mới',
      description: 'MANAGER/ADMIN tạo khung giá có kiểm tra không chồng lấn khoảng ngày hiệu lực.',
      created: true,
      requestSchema: 'PriceRequest',
      requestRequired: true,
    },
  },
  '/prices/{id}': {
    get: {
      summary: 'Chi tiết cấu hình giá',
      description: 'Xem mức giá và khoảng thời gian hiệu lực.',
    },
    patch: {
      summary: 'Cập nhật cấu hình giá',
      description: 'MANAGER/ADMIN chỉnh sửa giá hoặc khoảng ngày hiệu lực.',
      requestSchema: 'PricePatchRequest',
      requestRequired: true,
    },
    delete: {
      summary: 'Xóa cấu hình giá',
      description: 'MANAGER/ADMIN xóa cấu hình bảng giá.',
    },
  },

  '/registrations': {
    get: {
      summary: 'Danh sách hồ sơ đăng ký gửi xe',
      description: 'RESIDENT chỉ xem hồ sơ của mình; MANAGER/ADMIN xem toàn bộ và lọc theo trạng thái, loại, bãi xe.',
      query: [
        q.status(['PENDING', 'APPROVED', 'REJECTED', 'CANCELLED'], 'Lọc theo trạng thái hồ sơ đăng ký'),
        {
          name: 'type',
          in: 'query',
          required: false,
          description: 'Loại hồ sơ đăng ký',
          schema: { type: 'string', enum: ['NEW', 'RENEWAL'] },
        },
        q.areaId(),
      ],
    },
    post: {
      summary: 'Nộp hồ sơ đăng ký gửi xe mới',
      description: 'Chỉ RESIDENT nộp hồ sơ cho xe thuộc sở hữu của mình.',
      created: true,
      requestSchema: 'RegistrationRequest',
      requestRequired: true,
    },
  },
  '/registrations/{id}': {
    get: {
      summary: 'Chi tiết hồ sơ đăng ký gửi xe',
      description: 'Xem chi tiết báo giá snapshot, xe, bãi xe và lịch sử xử lý.',
    },
  },
  '/registrations/{id}/approve': {
    patch: {
      summary: 'Duyệt hồ sơ đăng ký gửi xe',
      description: 'MANAGER/ADMIN duyệt hồ sơ PENDING kèm kiểm tra sức chứa bãi xe trong transaction.',
    },
  },
  '/registrations/{id}/reject': {
    patch: {
      summary: 'Từ chối hồ sơ đăng ký gửi xe',
      description: 'MANAGER/ADMIN từ chối hồ sơ kèm lý do tối thiểu 3 ký tự.',
      requestSchema: 'RejectRequest',
      requestRequired: true,
    },
  },
  '/registrations/{id}/cancel': {
    patch: {
      summary: 'Hủy hồ sơ đăng ký gửi xe',
      description: 'RESIDENT tự hủy hồ sơ của mình hoặc MANAGER/ADMIN hủy hồ sơ chưa thanh toán.',
    },
  },

  '/payments': {
    get: {
      summary: 'Danh sách giao dịch thanh toán',
      description: 'RESIDENT xem giao dịch của mình; MANAGER/ADMIN xem toàn bộ và lọc theo trạng thái, phương thức, kỳ thu.',
      query: [
        q.status(['PENDING', 'PAID', 'FAILED', 'REFUNDED'], 'Lọc theo trạng thái thanh toán'),
        {
          name: 'method',
          in: 'query',
          required: false,
          description: 'Phương thức thanh toán',
          schema: { type: 'string', enum: ['CASH', 'BANK_TRANSFER'] },
        },
        q.from('Ngày bắt đầu kỳ thanh toán'),
        q.to('Ngày kết thúc kỳ thanh toán'),
      ],
    },
    post: {
      summary: 'Ghi nhận thanh toán cho hồ sơ đã duyệt',
      description: 'MANAGER/ADMIN thu tiền từ giá snapshot trên server (hỗ trợ idempotencyKey) và tự cấp vé tháng khi PAID.',
      created: true,
      requestSchema: 'PaymentRequest',
      requestRequired: true,
    },
  },
  '/payments/{id}': {
    get: {
      summary: 'Chi tiết giao dịch thanh toán',
      description: 'Xem số tiền, phương thức, trạng thái và vé gắn với giao dịch.',
    },
  },
  '/payments/{id}/status': {
    patch: {
      summary: 'Cập nhật trạng thái giao dịch thanh toán',
      description: 'MANAGER/ADMIN chuyển trạng thái sang PAID/FAILED hoặc REFUNDED (thu hồi vé & QR liên quan).',
      requestSchema: 'PaymentStatusRequest',
      requestRequired: true,
    },
  },

  '/tickets': {
    get: {
      summary: 'Danh sách vé tháng gửi xe',
      description: 'RESIDENT chỉ xem vé của mình; MANAGER/ADMIN xem toàn bộ và lọc theo trạng thái, bãi xe, số ngày sắp hết hạn.',
      query: [
        q.status(['PENDING', 'ACTIVE', 'EXPIRED', 'LOCKED', 'CANCELLED', 'REVOKED'], 'Lọc theo trạng thái vé tháng'),
        q.areaId(),
        {
          name: 'expiringDays',
          in: 'query',
          required: false,
          description: 'Lọc vé đang hiệu lực sẽ hết hạn trong vòng N ngày tới (1–3650)',
          schema: { type: 'integer', minimum: 1, maximum: 3650 },
        },
      ],
    },
  },
  '/tickets/{id}': {
    get: {
      summary: 'Chi tiết vé tháng gửi xe',
      description: 'Xem thông tin vé, thời hạn hiệu lực, biển số xe và bãi xe.',
    },
  },
  '/tickets/{id}/qr': {
    get: {
      summary: 'Lấy mã QR thông hành của vé tháng',
      description: 'Chỉ cấp cho vé ACTIVE (chủ vé hoặc MANAGER/ADMIN); GUARD bị chặn truy cập trực tiếp endpoint này.',
    },
  },
  '/tickets/{id}/renew': {
    post: {
      summary: 'Gửi yêu cầu gia hạn vé tháng',
      description: 'RESIDENT tạo hồ sơ RENEWAL nối tiếp thời hạn của vé hiện có.',
      created: true,
      requestSchema: 'RenewalRequest',
      requestRequired: false,
    },
  },
  '/tickets/{id}/lock': {
    patch: {
      summary: 'Khóa tạm thời vé tháng',
      description: 'MANAGER/ADMIN khóa vé kèm lý do, vô hiệu quét QR tại cổng.',
      requestSchema: 'LockRequest',
      requestRequired: true,
    },
  },
  '/tickets/{id}/unlock': {
    patch: {
      summary: 'Mở khóa vé tháng',
      description: 'MANAGER/ADMIN khôi phục trạng thái ACTIVE cho vé bị khóa.',
    },
  },
  '/tickets/{id}/cancel': {
    patch: {
      summary: 'Hủy vé tháng',
      description: 'MANAGER/ADMIN hủy vé tháng và giải phóng khóa activeVehicleKey.',
    },
  },
  '/tickets/{id}/report-lost': {
    post: {
      summary: 'Báo mất thẻ / lộ mã QR vé tháng',
      description: 'RESIDENT vô hiệu hóa ngay token QR cũ để tránh bị lạm dụng.',
    },
  },
  '/tickets/{id}/regenerate-qr': {
    post: {
      summary: 'Cấp lại mã QR mới cho vé tháng',
      description: 'Vô hiệu mã QR cũ và sinh cặp token/QR mới cho vé còn hiệu lực.',
    },
  },

  '/parking/vehicles/lookup': {
    get: {
      summary: 'Tra cứu nhanh phương tiện theo biển số tại cổng',
      description: 'GUARD/MANAGER/ADMIN tra cứu thông tin xe, trạng thái vé hiện tại và phiên đang đỗ (không lộ qrToken).',
      query: [
        {
          name: 'licensePlate',
          in: 'query',
          required: true,
          description: 'Biển số xe cần tra cứu (4–30 ký tự)',
          schema: { type: 'string', minLength: 4, maxLength: 30 },
        },
      ],
    },
  },
  '/parking/verify-qr': {
    post: {
      summary: 'Xác minh mã QR tại cổng kiểm soát',
      description: 'GUARD/MANAGER/ADMIN kiểm tra tính hợp lệ của QR trước khi mở barie vào hoặc ra.',
      requestSchema: 'QrVerifyRequest',
      requestRequired: true,
    },
  },
  '/parking/check-in': {
    post: {
      summary: 'Ghi nhận xe vào bãi (Check-in)',
      description: 'GUARD/MANAGER/ADMIN xác thực QR, kiểm tra sức chứa bằng khóa bi quan và tạo phiên PARKING.',
      created: true,
      requestSchema: 'ParkingGateRequest',
      requestRequired: true,
    },
  },
  '/parking/check-out': {
    post: {
      summary: 'Ghi nhận xe ra bãi (Check-out)',
      description: 'GUARD/MANAGER/ADMIN đóng phiên PARKING hợp lệ và giải phóng chỗ đỗ.',
      requestSchema: 'ParkingGateRequest',
      requestRequired: true,
    },
  },
  '/parking/sessions': {
    get: {
      summary: 'Danh sách lượt ra vào bãi xe',
      description: 'RESIDENT chỉ xem lượt của xe mình; GUARD/MANAGER/ADMIN xem toàn bộ và lọc theo trạng thái, bãi xe, thời gian.',
      query: [
        q.status(['PARKING', 'COMPLETED', 'ABNORMAL'], 'Lọc theo trạng thái lượt đỗ xe'),
        q.areaId(),
        q.from('Thời điểm bắt đầu lọc lượt ra vào'),
        q.to('Thời điểm kết thúc lọc lượt ra vào'),
      ],
    },
  },
  '/parking/sessions/{id}/manual-checkout': {
    post: {
      summary: 'Đóng lượt xe thủ công ngoại lệ',
      description: 'MANAGER/ADMIN đóng phiên đang mở khi mất QR/lỗi cổng, chuyển trạng thái ABNORMAL và ghi AuditLog.',
      requestSchema: 'ManualCheckoutRequest',
      requestRequired: true,
    },
  },
  '/parking/sessions/{id}/correct': {
    patch: {
      summary: 'Hiệu chỉnh thông tin lượt ra vào',
      description: 'MANAGER/ADMIN cập nhật lại cổng vào/ra, thời gian hoặc trạng thái lượt xe kèm lý do kiểm toán.',
      requestSchema: 'SessionCorrectionRequest',
      requestRequired: true,
    },
  },

  '/violations': {
    get: {
      summary: 'Danh sách biên bản vi phạm',
      description: 'RESIDENT xem vi phạm liên quan đến xe mình; GUARD/MANAGER/ADMIN xem danh sách và lọc theo trạng thái, loại, thời gian.',
      query: [
        q.status(['OPEN', 'RESOLVED'], 'Lọc theo trạng thái xử lý vi phạm'),
        {
          name: 'type',
          in: 'query',
          required: false,
          description: 'Phân loại vi phạm',
          schema: {
            type: 'string',
            enum: ['INVALID_QR', 'EXPIRED_TICKET', 'WRONG_VEHICLE', 'UNAUTHORIZED_VEHICLE', 'OTHER'],
          },
        },
        q.from('Ngày bắt đầu lọc biên bản vi phạm'),
        q.to('Ngày kết thúc lọc biên bản vi phạm'),
      ],
    },
    post: {
      summary: 'Lập biên bản vi phạm mới',
      description: 'GUARD/MANAGER/ADMIN ghi nhận vi phạm tại cổng hoặc bãi đỗ (hỗ trợ requestId chống trùng).',
      created: true,
      requestSchema: 'ViolationRequest',
      requestRequired: true,
    },
  },
  '/violations/{id}': {
    get: {
      summary: 'Chi tiết biên bản vi phạm',
      description: 'Xem nội dung vi phạm, mức phạt và hướng xử lý.',
    },
    patch: {
      summary: 'Cập nhật nội dung biên bản vi phạm',
      description: 'MANAGER/ADMIN điều chỉnh mô tả hoặc mức phạt biên bản chưa đóng.',
      requestSchema: 'ViolationPatchRequest',
      requestRequired: true,
    },
  },
  '/violations/{id}/resolve': {
    patch: {
      summary: 'Đánh dấu đã xử lý vi phạm',
      description: 'MANAGER/ADMIN đóng biên bản vi phạm OPEN kèm kết luận xử lý.',
      requestSchema: 'ResolveRequest',
      requestRequired: true,
    },
  },

  '/notifications': {
    get: {
      summary: 'Danh sách thông báo của tài khoản hiện tại',
      description: 'Trả về danh sách thông báo gửi tới người dùng đang đăng nhập.',
    },
  },
  '/notifications/unread-count': {
    get: {
      summary: 'Đếm nhanh số thông báo chưa đọc',
      description: 'Trả về { unreadCount } phục vụ cập nhật badge trên Web Admin và App di động.',
    },
  },
  '/notifications/broadcast': {
    post: {
      summary: 'Phát thông báo Ban Quản Lý theo nhóm đối tượng',
      description: 'MANAGER/ADMIN gửi thông báo tới ALL_RESIDENTS, AREA_RESIDENTS, EXPIRING_RESIDENTS, ALL_GUARDS hoặc RESIDENT cụ thể.',
      created: true,
      requestSchema: 'NotificationBroadcastRequest',
      requestRequired: true,
    },
  },
  '/notifications/read-all': {
    patch: {
      summary: 'Đánh dấu tất cả thông báo đã đọc',
      description: 'Cập nhật trạng thái đã đọc cho toàn bộ thông báo của tài khoản hiện tại.',
    },
  },
  '/notifications/{id}/read': {
    patch: {
      summary: 'Đánh dấu một thông báo đã đọc',
      description: 'Cập nhật trạng thái đã đọc cho một thông báo thuộc tài khoản hiện tại.',
    },
  },

  '/reports/dashboard': {
    get: {
      summary: 'Số liệu tổng quan bảng điều khiển',
      description: 'MANAGER/ADMIN xem tổng số cư dân, xe, vé hiệu lực, lượt đỗ hiện tại và doanh thu.',
    },
  },
  '/reports/revenue': {
    get: {
      summary: 'Báo cáo tổng hợp doanh thu',
      description: 'MANAGER/ADMIN thống kê doanh thu theo khoảng ngày và loại phương tiện.',
      query: reportQueryParams,
    },
  },
  '/reports/revenue-trend': {
    get: {
      summary: 'Xu hướng doanh thu theo từng ngày (UTC+7)',
      description: 'MANAGER/ADMIN thống kê tổng tiền thực thu PAID và số giao dịch theo từng ngày.',
      query: reportQueryParams,
    },
  },
  '/reports/peak-hours': {
    get: {
      summary: 'Phân tích khung giờ cao điểm vào/ra bãi xe',
      description: 'MANAGER/ADMIN thống kê lượt check-in và check-out theo 24 khung giờ (00h–23h UTC+7).',
      query: reportQueryParams,
    },
  },
  '/reports/capacity-forecast': {
    get: {
      summary: 'Dự báo công suất đặt chỗ 30 ngày tới theo bãi xe',
      description: 'MANAGER/ADMIN tính số chỗ đỉnh dự báo dựa trên vé hiệu lực/chờ hiệu lực và hồ sơ đã duyệt.',
    },
  },
  '/reports/parking': {
    get: {
      summary: 'Báo cáo tình hình đỗ xe theo bãi',
      description: 'MANAGER/ADMIN xem tỷ lệ lấp đầy, lượt vào ra và trạng thái bãi đỗ.',
      query: reportQueryParams,
    },
  },
  '/reports/violations': {
    get: {
      summary: 'Báo cáo thống kê vi phạm',
      description: 'MANAGER/ADMIN thống kê số lượng vi phạm theo phân loại và trạng thái xử lý.',
      query: reportQueryParams,
    },
  },

  '/audit-logs': {
    get: {
      summary: 'Tra cứu nhật ký kiểm toán hệ thống',
      description: 'Chỉ ADMIN được xem và lọc lịch sử tác động dữ liệu quan trọng theo thực thể, hành động và khoảng ngày.',
      query: [q.entity(), q.action(), q.from('Từ ngày ghi nhận audit'), q.to('Đến ngày ghi nhận audit')],
    },
  },
};

const tagDescriptions: Record<string, string> = {
  auth: 'Xác thực JWT, phiên đăng nhập và hồ sơ cá nhân',
  users: 'Quản lý tài khoản nhân sự và phân quyền (ADMIN)',
  residents: 'Quản lý hồ sơ cư dân chung cư',
  apartments: 'Quản lý danh mục căn hộ',
  vehicles: 'Quản lý phương tiện của cư dân',
  plans: 'Quản lý gói cước gửi xe tháng',
  areas: 'Quản lý bãi đỗ xe và sức chứa',
  prices: 'Cấu hình bảng giá theo hiệu lực thời gian',
  registrations: 'Đăng ký và duyệt hồ sơ gửi xe tháng',
  payments: 'Thu tiền, đối soát và hoàn tiền giao dịch',
  tickets: 'Quản lý vé tháng, gia hạn và mã QR',
  parking: 'Kiểm soát ra vào cổng và tra cứu biển số',
  violations: 'Ghi nhận và xử lý biên bản vi phạm',
  notifications: 'Thông báo cư dân, bảo vệ và Ban Quản Lý',
  reports: 'Thống kê doanh thu, khung giờ cao điểm và dự báo công suất',
  'audit-logs': 'Nhật ký kiểm toán toàn hệ thống',
};

const tagOf = (path: string) => path.split('/')[1] || 'system';

const buildResponses = (spec: OpSpec) => {
  const successCode = spec.created ? '201' : '200';
  const responses: Record<string, unknown> = {
    [successCode]: {
      description: spec.created ? 'Tạo mới hoặc ghi nhận thành công' : 'Xử lý yêu cầu thành công',
      content: { 'application/json': { schema: { $ref: '#/components/schemas/Success' } } },
    },
    '400': { $ref: '#/components/responses/Error' },
    '404': { $ref: '#/components/responses/Error' },
    '409': { $ref: '#/components/responses/Error' },
    '422': { $ref: '#/components/responses/Error' },
  };
  if (!spec.public) {
    responses['401'] = { $ref: '#/components/responses/Error' };
    responses['403'] = { $ref: '#/components/responses/Error' };
  }
  return responses;
};

const paths = Object.fromEntries(
  Object.entries(routeSpecs).map(([path, methods]) => [
    path,
    Object.fromEntries(
      Object.entries(methods).map(([method, spec]) => {
        const parameters: ParamSpec[] = [
          ...(path.includes('{id}') ? [idParam] : []),
          ...(spec.query ?? []),
        ];
        const operation: Record<string, unknown> = {
          tags: [tagOf(path)],
          summary: spec.summary,
          description: spec.description,
          security: spec.public ? [] : [{ bearerAuth: [] }],
          responses: buildResponses(spec),
        };
        if (parameters.length > 0) operation.parameters = parameters;
        if (spec.requestSchema) {
          operation.requestBody = {
            required: spec.requestRequired ?? false,
            content: {
              'application/json': {
                schema: { $ref: `#/components/schemas/${spec.requestSchema}` },
              },
            },
          };
        }
        return [method, operation];
      }),
    ),
  ]),
);

const vehicleTypeEnum = ['MOTORBIKE', 'CAR', 'BICYCLE', 'ELECTRIC_BIKE'];
const activeInactiveEnum = ['ACTIVE', 'INACTIVE'];

export const swaggerDocument = {
  openapi: '3.0.3',
  info: {
    title: 'API Quản lý gửi xe tháng chung cư',
    version: '1.0.0',
    description:
      'Đặc tả OpenAPI 3.0 cho hệ thống quản lý gửi xe tháng chung cư (/api/v1). Nhấn Authorize để nhập Bearer JWT access token.',
  },
  servers: [{ url: 'http://localhost:4000/api/v1', description: 'Máy chủ phát triển cục bộ' }],
  tags: Object.entries(tagDescriptions).map(([name, description]) => ({ name, description })),
  paths,
  components: {
    securitySchemes: {
      bearerAuth: {
        type: 'http',
        scheme: 'bearer',
        bearerFormat: 'JWT',
        description: 'Nhập JWT access token nhận được từ POST /auth/login',
      },
    },
    schemas: {
      Success: {
        type: 'object',
        required: ['success', 'message', 'data'],
        properties: {
          success: { type: 'boolean', example: true },
          message: { type: 'string', example: 'Thành công' },
          data: { description: 'Dữ liệu kết quả trả về theo từng endpoint', nullable: true },
        },
      },
      Error: {
        type: 'object',
        required: ['success', 'message'],
        properties: {
          success: { type: 'boolean', example: false },
          message: { type: 'string', example: 'Dữ liệu đầu vào không hợp lệ' },
          errorCode: { type: 'string', example: 'VALIDATION_ERROR' },
          errors: { type: 'array', items: { type: 'object' } },
        },
      },
      RegisterRequest: {
        type: 'object',
        required: ['email', 'password', 'fullName'],
        properties: {
          email: { type: 'string', format: 'email' },
          password: { type: 'string', minLength: 8, maxLength: 72 },
          fullName: { type: 'string', minLength: 2, maxLength: 120 },
          phone: { type: 'string', minLength: 8, maxLength: 20 },
          apartmentId: { type: 'integer', minimum: 1 },
          identityNumber: { type: 'string', maxLength: 30 },
        },
      },
      LoginRequest: {
        type: 'object',
        required: ['email', 'password'],
        properties: {
          email: { type: 'string', format: 'email' },
          password: { type: 'string', minLength: 1 },
        },
      },
      RefreshTokenRequest: {
        type: 'object',
        required: ['refreshToken'],
        properties: {
          refreshToken: { type: 'string', minLength: 20 },
        },
      },
      ChangePasswordRequest: {
        type: 'object',
        required: ['currentPassword', 'newPassword'],
        properties: {
          currentPassword: { type: 'string', minLength: 1 },
          newPassword: { type: 'string', minLength: 8, maxLength: 72 },
        },
      },
      UpdateProfileRequest: {
        type: 'object',
        additionalProperties: false,
        properties: {
          fullName: { type: 'string', minLength: 2, maxLength: 120 },
          phone: { type: 'string', minLength: 8, maxLength: 20, nullable: true },
        },
      },
      UserCreateRequest: {
        type: 'object',
        required: ['email', 'password', 'fullName', 'role'],
        properties: {
          email: { type: 'string', format: 'email' },
          password: { type: 'string', minLength: 8, maxLength: 72 },
          fullName: { type: 'string', minLength: 2, maxLength: 120 },
          phone: { type: 'string', minLength: 8, maxLength: 20 },
          role: { type: 'string', enum: ['GUARD', 'MANAGER', 'ADMIN'] },
          status: { type: 'string', enum: ['ACTIVE', 'INACTIVE', 'LOCKED'], default: 'ACTIVE' },
        },
      },
      UserPatchRequest: {
        type: 'object',
        properties: {
          role: { type: 'string', enum: ['RESIDENT', 'GUARD', 'MANAGER', 'ADMIN'] },
          status: { type: 'string', enum: ['ACTIVE', 'INACTIVE', 'LOCKED'] },
          fullName: { type: 'string', minLength: 2, maxLength: 120 },
          phone: { type: 'string', minLength: 8, maxLength: 20, nullable: true },
        },
      },
      ResidentCreateRequest: {
        type: 'object',
        required: ['email', 'password', 'fullName'],
        properties: {
          email: { type: 'string', format: 'email' },
          password: { type: 'string', minLength: 8, maxLength: 72 },
          fullName: { type: 'string', minLength: 2, maxLength: 120 },
          phone: { type: 'string', minLength: 8, maxLength: 20 },
          apartmentId: { type: 'integer', minimum: 1, nullable: true },
          identityNumber: { type: 'string', maxLength: 30 },
          address: { type: 'string', maxLength: 255 },
        },
      },
      ResidentUpdateRequest: {
        type: 'object',
        properties: {
          fullName: { type: 'string', minLength: 2, maxLength: 120 },
          phone: { type: 'string', minLength: 8, maxLength: 20, nullable: true },
          apartmentId: { type: 'integer', minimum: 1, nullable: true },
          identityNumber: { type: 'string', maxLength: 30, nullable: true },
          address: { type: 'string', maxLength: 255, nullable: true },
          status: { type: 'string', enum: activeInactiveEnum },
        },
      },
      ApartmentRequest: {
        type: 'object',
        required: ['building', 'floor', 'apartmentNumber', 'ownerName'],
        properties: {
          building: { type: 'string', minLength: 1, maxLength: 30 },
          floor: { type: 'integer', minimum: 0 },
          apartmentNumber: { type: 'string', minLength: 1, maxLength: 30 },
          ownerName: { type: 'string', minLength: 2 },
          status: { type: 'string', enum: activeInactiveEnum },
        },
      },
      ApartmentPatchRequest: {
        type: 'object',
        properties: {
          building: { type: 'string', minLength: 1, maxLength: 30 },
          floor: { type: 'integer', minimum: 0 },
          apartmentNumber: { type: 'string', minLength: 1, maxLength: 30 },
          ownerName: { type: 'string', minLength: 2 },
          status: { type: 'string', enum: activeInactiveEnum },
        },
      },
      VehicleRequest: {
        type: 'object',
        required: ['licensePlate', 'type'],
        properties: {
          residentId: { type: 'integer', minimum: 1 },
          licensePlate: { type: 'string', minLength: 4, maxLength: 30 },
          type: { type: 'string', enum: vehicleTypeEnum },
          brand: { type: 'string' },
          model: { type: 'string' },
          color: { type: 'string' },
        },
      },
      VehiclePatchRequest: {
        type: 'object',
        properties: {
          residentId: { type: 'integer', minimum: 1 },
          licensePlate: { type: 'string', minLength: 4, maxLength: 30 },
          type: { type: 'string', enum: vehicleTypeEnum },
          brand: { type: 'string' },
          model: { type: 'string' },
          color: { type: 'string' },
          status: { type: 'string', enum: activeInactiveEnum },
        },
      },
      PlanRequest: {
        type: 'object',
        required: ['code', 'name', 'vehicleType', 'monthlyPrice', 'durationMonths'],
        properties: {
          code: { type: 'string', minLength: 2 },
          name: { type: 'string', minLength: 2 },
          vehicleType: { type: 'string', enum: vehicleTypeEnum },
          monthlyPrice: { type: 'number', exclusiveMinimum: 0 },
          durationMonths: { type: 'integer', minimum: 1 },
          description: { type: 'string' },
          status: { type: 'string', enum: activeInactiveEnum },
        },
      },
      PlanPatchRequest: {
        type: 'object',
        properties: {
          code: { type: 'string', minLength: 2 },
          name: { type: 'string', minLength: 2 },
          vehicleType: { type: 'string', enum: vehicleTypeEnum },
          monthlyPrice: { type: 'number', exclusiveMinimum: 0 },
          durationMonths: { type: 'integer', minimum: 1 },
          description: { type: 'string' },
          status: { type: 'string', enum: activeInactiveEnum },
        },
      },
      AreaRequest: {
        type: 'object',
        required: ['code', 'name', 'location', 'capacity'],
        properties: {
          code: { type: 'string', minLength: 2 },
          name: { type: 'string', minLength: 2 },
          location: { type: 'string', minLength: 2 },
          capacity: { type: 'integer', minimum: 0 },
          status: { type: 'string', enum: activeInactiveEnum },
        },
      },
      AreaPatchRequest: {
        type: 'object',
        properties: {
          code: { type: 'string', minLength: 2 },
          name: { type: 'string', minLength: 2 },
          location: { type: 'string', minLength: 2 },
          capacity: { type: 'integer', minimum: 0 },
          status: { type: 'string', enum: activeInactiveEnum },
        },
      },
      PriceRequest: {
        type: 'object',
        required: ['planId', 'amount', 'effectiveFrom'],
        properties: {
          planId: { type: 'integer', minimum: 1 },
          areaId: { type: 'integer', minimum: 1, nullable: true },
          amount: { type: 'number', exclusiveMinimum: 0 },
          effectiveFrom: { type: 'string', format: 'date-time' },
          effectiveTo: { type: 'string', format: 'date-time', nullable: true },
          status: { type: 'string', enum: activeInactiveEnum },
        },
      },
      PricePatchRequest: {
        type: 'object',
        properties: {
          planId: { type: 'integer', minimum: 1 },
          areaId: { type: 'integer', minimum: 1, nullable: true },
          amount: { type: 'number', exclusiveMinimum: 0 },
          effectiveFrom: { type: 'string', format: 'date-time' },
          effectiveTo: { type: 'string', format: 'date-time', nullable: true },
          status: { type: 'string', enum: activeInactiveEnum },
        },
      },
      RegistrationRequest: {
        type: 'object',
        required: ['vehicleId', 'planId', 'areaId'],
        properties: {
          vehicleId: { type: 'integer', minimum: 1 },
          planId: { type: 'integer', minimum: 1 },
          areaId: { type: 'integer', minimum: 1 },
          requestedStartDate: { type: 'string', format: 'date' },
          note: { type: 'string', maxLength: 500 },
          previousTicketId: { type: 'integer', minimum: 1 },
        },
      },
      RejectRequest: {
        type: 'object',
        required: ['reason'],
        properties: {
          reason: { type: 'string', minLength: 3, maxLength: 500 },
        },
      },
      PaymentRequest: {
        type: 'object',
        required: ['registrationId', 'method'],
        properties: {
          registrationId: { type: 'integer', minimum: 1 },
          method: { type: 'string', enum: ['CASH', 'BANK_TRANSFER'] },
          status: { type: 'string', enum: ['PENDING', 'PAID', 'FAILED'], default: 'PAID' },
          reference: { type: 'string', maxLength: 100 },
          idempotencyKey: { type: 'string', minLength: 8, maxLength: 100 },
        },
      },
      PaymentStatusRequest: {
        type: 'object',
        required: ['status'],
        properties: {
          status: { type: 'string', enum: ['PENDING', 'PAID', 'FAILED', 'REFUNDED'] },
        },
      },
      RenewalRequest: {
        type: 'object',
        properties: {
          planId: { type: 'integer', minimum: 1 },
          areaId: { type: 'integer', minimum: 1 },
        },
      },
      LockRequest: {
        type: 'object',
        required: ['reason'],
        properties: {
          reason: { type: 'string', minLength: 3, maxLength: 500 },
        },
      },
      QrVerifyRequest: {
        type: 'object',
        required: ['qrToken'],
        properties: {
          qrToken: { type: 'string', minLength: 20 },
          vehicleId: { type: 'integer', minimum: 1 },
          areaId: { type: 'integer', minimum: 1 },
          mode: { type: 'string', enum: ['IN', 'OUT'], default: 'IN' },
          licensePlate: { type: 'string', minLength: 4, maxLength: 30 },
        },
      },
      ParkingGateRequest: {
        type: 'object',
        required: ['qrToken', 'gate'],
        properties: {
          qrToken: { type: 'string', minLength: 20 },
          vehicleId: { type: 'integer', minimum: 1 },
          areaId: { type: 'integer', minimum: 1 },
          mode: { type: 'string', enum: ['IN', 'OUT'], default: 'IN' },
          licensePlate: { type: 'string', minLength: 4, maxLength: 30 },
          gate: { type: 'string', minLength: 2, maxLength: 50 },
          requestId: { type: 'string', minLength: 8, maxLength: 100 },
        },
      },
      ManualCheckoutRequest: {
        type: 'object',
        required: ['gate', 'reason'],
        properties: {
          gate: { type: 'string', minLength: 2, maxLength: 50 },
          reason: { type: 'string', minLength: 3, maxLength: 500 },
        },
      },
      SessionCorrectionRequest: {
        type: 'object',
        required: ['reason'],
        properties: {
          reason: { type: 'string', minLength: 3, maxLength: 500 },
          checkInGate: { type: 'string', minLength: 2, maxLength: 50 },
          checkOutGate: { type: 'string', minLength: 2, maxLength: 50, nullable: true },
          checkInAt: { type: 'string', format: 'date-time' },
          checkOutAt: { type: 'string', format: 'date-time', nullable: true },
          status: { type: 'string', enum: ['PARKING', 'COMPLETED', 'ABNORMAL'] },
          abnormalReason: { type: 'string', maxLength: 500, nullable: true },
        },
      },
      ViolationRequest: {
        type: 'object',
        required: ['vehicleId', 'type', 'description'],
        properties: {
          vehicleId: { type: 'integer', minimum: 1 },
          ticketId: { type: 'integer', minimum: 1 },
          sessionId: { type: 'integer', minimum: 1 },
          type: {
            type: 'string',
            enum: ['INVALID_QR', 'EXPIRED_TICKET', 'WRONG_VEHICLE', 'UNAUTHORIZED_VEHICLE', 'OTHER'],
          },
          description: { type: 'string', minLength: 3, maxLength: 1000 },
          fineAmount: { type: 'number', minimum: 0 },
          requestId: { type: 'string', minLength: 8, maxLength: 100 },
        },
      },
      ViolationPatchRequest: {
        type: 'object',
        properties: {
          description: { type: 'string', minLength: 3, maxLength: 1000 },
          fineAmount: { type: 'number', minimum: 0, nullable: true },
        },
      },
      ResolveRequest: {
        type: 'object',
        required: ['resolution'],
        properties: {
          resolution: { type: 'string', minLength: 3, maxLength: 1000 },
        },
      },
      NotificationBroadcastRequest: {
        type: 'object',
        required: ['audience', 'title', 'message'],
        properties: {
          audience: {
            type: 'string',
            enum: ['ALL_RESIDENTS', 'AREA_RESIDENTS', 'EXPIRING_RESIDENTS', 'ALL_GUARDS', 'RESIDENT'],
          },
          areaId: { type: 'integer', minimum: 1 },
          residentId: { type: 'integer', minimum: 1 },
          type: { type: 'string', enum: ['SYSTEM', 'TICKET_EXPIRING', 'VIOLATION'], default: 'SYSTEM' },
          title: { type: 'string', minLength: 3, maxLength: 150 },
          message: { type: 'string', minLength: 5, maxLength: 1000 },
        },
      },
    },
    responses: {
      Error: {
        description: 'Yêu cầu thất bại hoặc không hợp lệ',
        content: {
          'application/json': {
            schema: { $ref: '#/components/schemas/Error' },
          },
        },
      },
    },
  },
};
