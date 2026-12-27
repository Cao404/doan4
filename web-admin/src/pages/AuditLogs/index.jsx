import { lazy, useCallback, useEffect, useMemo, useState } from 'react';
import {
  Button,
  Dialog,
  DialogActions,
  DialogBody,
  DialogContent,
  DialogSurface,
  DialogTitle,
} from '@fluentui/react-components';
import { ArrowCounterClockwise, Copy, DownloadSimple, Eye, Funnel } from '@phosphor-icons/react';
import PageHeader from '../../components/common/PageHeader';
import Toolbar from '../../components/common/Toolbar';
import DataTable from '../../components/common/DataTable';
import StatusBadge from '../../components/common/StatusBadge';
import Scene3DLoader from '../../components/three/Scene3DLoader';
import { useResource } from '../../hooks/useResource';
import { getAuditLogs } from '../../services/auditApi';
import { useToast } from '../../context/ToastContext';
import { formatDate } from '../../utils/formatDate';
import { exportCsv, getCsvDateSuffix } from '../../utils/exportCsv';

const AuditLedger3D = lazy(() => import('../../components/three/AuditLedger3D'));

const ENTITIES = [
  'ALL',
  'ParkingRegistration',
  'Payment',
  'ParkingTicket',
  'ParkingSession',
  'Violation',
  'PriceConfig',
  'ParkingArea',
  'Resident',
  'User',
  'Notification',
];

const ACTIONS = [
  { value: '', label: 'Tất cả hành động' },
  { value: 'PARKING_CHECK_IN', label: 'PARKING_CHECK_IN — Xe vào bãi' },
  { value: 'PARKING_CHECK_OUT', label: 'PARKING_CHECK_OUT — Xe ra bãi' },
  { value: 'PARKING_MANUAL_CHECKOUT', label: 'PARKING_MANUAL_CHECKOUT — Xác minh xe ra' },
  { value: 'PARKING_CORRECTION', label: 'PARKING_CORRECTION — Hiệu chỉnh lượt xe' },
  { value: 'REGISTRATION_CREATE', label: 'REGISTRATION_CREATE — Tạo hồ sơ đăng ký' },
  { value: 'REGISTRATION_APPROVE', label: 'REGISTRATION_APPROVE — Duyệt hồ sơ' },
  { value: 'REGISTRATION_REJECT', label: 'REGISTRATION_REJECT — Từ chối hồ sơ' },
  { value: 'REGISTRATION_CANCEL', label: 'REGISTRATION_CANCEL — Hủy hồ sơ' },
  { value: 'REGISTRATION_EXPIRED', label: 'REGISTRATION_EXPIRED — Hồ sơ hết hạn thanh toán' },
  { value: 'RENEWAL_CANCELLED_WITH_PREVIOUS_TICKET', label: 'RENEWAL_CANCELLED_WITH_PREVIOUS_TICKET — Hủy gia hạn chưa thu' },
  { value: 'PAYMENT_CREATE', label: 'PAYMENT_CREATE — Tạo giao dịch thanh toán' },
  { value: 'PAYMENT_CONFIRM', label: 'PAYMENT_CONFIRM — Xác nhận thu tiền' },
  { value: 'PAYMENT_PAID', label: 'PAYMENT_PAID — Chuyển trạng thái đã thu' },
  { value: 'PAYMENT_FAILED', label: 'PAYMENT_FAILED — Chuyển trạng thái thất bại' },
  { value: 'PAYMENT_REFUNDED', label: 'PAYMENT_REFUNDED — Hoàn tiền giao dịch' },
  { value: 'TICKET_ACTIVATE', label: 'TICKET_ACTIVATE — Kích hoạt vé tháng' },
  { value: 'TICKET_EXPIRE', label: 'TICKET_EXPIRE — Hết hạn vé tháng' },
  { value: 'QR_LOST', label: 'QR_LOST — Báo mất QR' },
  { value: 'QR_REGENERATE', label: 'QR_REGENERATE — Cấp lại QR' },
  { value: 'VIOLATION_CREATE', label: 'VIOLATION_CREATE — Lập biên bản vi phạm' },
  { value: 'VIOLATION_UPDATE', label: 'VIOLATION_UPDATE — Cập nhật vi phạm' },
  { value: 'VIOLATION_RESOLVE', label: 'VIOLATION_RESOLVE — Xử lý vi phạm' },
  { value: 'NOTIFICATION_BROADCAST', label: 'NOTIFICATION_BROADCAST — Phát thông báo' },
  { value: 'PRICE_CREATE', label: 'PRICE_CREATE — Tạo bảng giá' },
  { value: 'PRICE_UPDATE', label: 'PRICE_UPDATE — Cập nhật bảng giá' },
  { value: 'PRICE_DELETE', label: 'PRICE_DELETE — Xóa bảng giá' },
  { value: 'AREA_UPDATE', label: 'AREA_UPDATE — Cập nhật bãi xe' },
  { value: 'RESIDENT_CREATE', label: 'RESIDENT_CREATE — Tạo hồ sơ cư dân' },
  { value: 'RESIDENT_UPDATE', label: 'RESIDENT_UPDATE — Cập nhật cư dân' },
  { value: 'ACCOUNT_CREATE', label: 'ACCOUNT_CREATE — Tạo tài khoản nhân sự' },
  { value: 'ACCOUNT_UPDATE', label: 'ACCOUNT_UPDATE — Cập nhật tài khoản' },
  { value: 'USER_CHANGE_PASSWORD', label: 'USER_CHANGE_PASSWORD — Đổi mật khẩu' },
  { value: 'USER_UPDATE_PROFILE', label: 'USER_UPDATE_PROFILE — Cập nhật hồ sơ cá nhân' },
  { value: 'USER_LOGOUT_ALL', label: 'USER_LOGOUT_ALL — Đăng xuất mọi thiết bị' },
];

const INITIAL_FILTERS = { entity: 'ALL', action: '', from: '', to: '' };

const toApiParams = (f) => ({
  entity: f.entity !== 'ALL' ? f.entity : undefined,
  action: f.action || undefined,
  from: f.from || undefined,
  to: f.to || undefined,
});

export default function AuditLogs() {
  const [filters, setFilters] = useState(INITIAL_FILTERS);
  const [appliedFilters, setAppliedFilters] = useState(INITIAL_FILTERS);
  const loader = useCallback(() => getAuditLogs(toApiParams(appliedFilters)), [appliedFilters]);
  const { items, loading, error, refresh } = useResource(loader);
  const toast = useToast();
  const [query, setQuery] = useState('');
  const [focusedId, setFocusedId] = useState(null);
  const [detailLog, setDetailLog] = useState(null);

  const actionOptions = useMemo(() => {
    const known = new Set(ACTIONS.map((item) => item.value));
    const extras = [...new Set(items.map((row) => row.action).filter((code) => code && !known.has(code)))].sort();
    return [...ACTIONS, ...extras.map((code) => ({ value: code, label: code }))];
  }, [items]);

  const filtered = useMemo(
    () =>
      items.filter((r) =>
        `${r.action} ${r.entity} ${r.entityId} ${r.reason || ''} ${r.actor?.fullName || ''} ${r.actor?.email || ''}`
          .toLowerCase()
          .includes(query.toLowerCase()),
      ),
    [items, query],
  );

  useEffect(() => {
    if (!filtered.length) {
      setFocusedId(null);
      return;
    }
    setFocusedId((prev) => (filtered.some((r) => r.id === prev) ? prev : filtered[0].id));
  }, [filtered]);

  const focusedLog = useMemo(
    () => filtered.find((r) => r.id === focusedId) || filtered[0] || null,
    [filtered, focusedId],
  );

  const handleApplyFilters = (e) => {
    e.preventDefault();
    if (filters.from && filters.to && filters.from > filters.to) {
      toast.error('Ngày kết thúc phải sau hoặc bằng ngày bắt đầu.');
      return;
    }
    setAppliedFilters({ ...filters });
  };

  const handleResetFilters = () => {
    setFilters(INITIAL_FILTERS);
    setAppliedFilters(INITIAL_FILTERS);
    setQuery('');
  };

  const hasActiveFilters =
    filters.entity !== 'ALL' ||
    Boolean(filters.action) ||
    Boolean(filters.from) ||
    Boolean(filters.to) ||
    appliedFilters.entity !== 'ALL' ||
    Boolean(appliedFilters.action) ||
    Boolean(appliedFilters.from) ||
    Boolean(appliedFilters.to) ||
    Boolean(query);

  const columns = [
    { key: 'time', label: 'Thời điểm', render: (r) => <span className="mono">{formatDate(r.createdAt, true)}</span> },
    {
      key: 'actor',
      label: 'Người thực hiện',
      render: (r) => (
        <div className="cell-main">
          <strong>{r.actor?.fullName || 'Hệ thống / Cron'}</strong>
          <small>{r.actor?.email || r.actorRole}</small>
        </div>
      ),
    },
    { key: 'role', label: 'Vai trò', render: (r) => <StatusBadge status={r.actorRole} /> },
    { key: 'action', label: 'Hành động', render: (r) => <b className="mono">{r.action}</b> },
    {
      key: 'target',
      label: 'Đối tượng',
      render: (r) => (
        <span className="mono">
          {r.entity} #{r.entityId}
        </span>
      ),
    },
    { key: 'reason', label: 'Lý do / Ghi chú', render: (r) => <span className="truncate-cell">{r.reason || '-'}</span> },
    {
      key: 'detail',
      label: 'Chi tiết',
      render: (r) => (
        <Button
          size="small"
          appearance="subtle"
          icon={<Eye />}
          onClick={(e) => {
            e.stopPropagation();
            setFocusedId(r.id);
            setDetailLog(r);
          }}
        >
          Chi tiết
        </Button>
      ),
    },
  ];

  const detailMetadataText = useMemo(() => {
    if (!detailLog || detailLog.metadata === null || detailLog.metadata === undefined) return '';
    try {
      return JSON.stringify(detailLog.metadata, null, 2);
    } catch {
      return String(detailLog.metadata);
    }
  }, [detailLog]);

  const handleCopyMetadata = async () => {
    if (!detailMetadataText) return;
    try {
      await navigator.clipboard.writeText(detailMetadataText);
      toast.success('Đã sao chép dữ liệu JSON metadata.');
    } catch {
      toast.error('Không thể sao chép vào bộ nhớ tạm.');
    }
  };

  const handleExportCsv = () => {
    const rows = [
      ['Thời điểm', 'Người thao tác', 'Vai trò', 'Hành động', 'Đối tượng', 'Lý do'],
      ...filtered.map((r) => [
        formatDate(r.createdAt, true),
        r.actor?.fullName ? `${r.actor.fullName}${r.actor.email ? ` (${r.actor.email})` : ''}` : 'Hệ thống / Cron',
        r.actorRole,
        r.action,
        `${r.entity} #${r.entityId}`,
        r.reason || '',
      ]),
    ];
    exportCsv(`nhat-ky-kiem-toan-${getCsvDateSuffix()}.csv`, rows);
    toast.success(`Đã xuất ${filtered.length} bản ghi kiểm toán ra tệp CSV.`);
  };

  return (
    <div className="page-stack">
      <PageHeader
        title="Nhật ký kiểm toán"
        description="Theo dõi tối đa 500 thao tác nghiệp vụ quan trọng gần nhất do nhân sự và hệ thống tự động thực hiện."
        actions={
          <>
            <Button appearance="secondary" icon={<DownloadSimple />} onClick={handleExportCsv} disabled={loading || !filtered.length}>
              Xuất CSV
            </Button>
            <Button appearance="secondary" onClick={refresh}>
              Làm mới
            </Button>
          </>
        }
      />
      <Scene3DLoader label="Đang tải chuỗi khối kiểm toán 3D...">
        <AuditLedger3D logs={filtered} selectedLog={focusedLog} onSelectLog={(row) => setFocusedId(row.id)} />
      </Scene3DLoader>
      <section className="bezel-shell">
        <form className="bezel-core report-filter-bar" onSubmit={handleApplyFilters}>
          <div className="report-filter-fields audit-filter-fields">
            <label>
              <span>Đối tượng</span>
              <select
                aria-label="Đối tượng"
                value={filters.entity}
                onChange={(e) => setFilters((prev) => ({ ...prev, entity: e.target.value }))}
              >
                {ENTITIES.map((item) => (
                  <option key={item} value={item}>
                    {item === 'ALL' ? 'Tất cả đối tượng' : item}
                  </option>
                ))}
              </select>
            </label>
            <label>
              <span>Hành động</span>
              <select
                aria-label="Hành động"
                value={filters.action}
                onChange={(e) => setFilters((prev) => ({ ...prev, action: e.target.value }))}
              >
                {actionOptions.map((item) => (
                  <option key={item.value || 'ALL'} value={item.value}>
                    {item.label}
                  </option>
                ))}
              </select>
            </label>
            <label>
              <span>Từ ngày</span>
              <input
                type="date"
                aria-label="Từ ngày"
                value={filters.from}
                max={filters.to || undefined}
                onChange={(e) => setFilters((prev) => ({ ...prev, from: e.target.value }))}
              />
            </label>
            <label>
              <span>Đến ngày</span>
              <input
                type="date"
                aria-label="Đến ngày"
                value={filters.to}
                min={filters.from || undefined}
                onChange={(e) => setFilters((prev) => ({ ...prev, to: e.target.value }))}
              />
            </label>
            <div className="audit-filter-buttons">
              <Button appearance="primary" type="submit" icon={<Funnel />} disabled={loading}>
                Lọc
              </Button>
              <Button
                appearance="secondary"
                type="button"
                icon={<ArrowCounterClockwise />}
                onClick={handleResetFilters}
                disabled={loading || !hasActiveFilters}
              >
                Đặt lại
              </Button>
            </div>
          </div>
        </form>
      </section>
      <Toolbar query={query} onQuery={setQuery} placeholder="Tìm nhanh theo hành động, mã đối tượng, người thao tác, lý do" />
      {error && <div className="error-banner">{error}</div>}
      <section className="bezel-shell">
        <div className="bezel-core data-panel">
          <header>
            <h2>Dấu vết kiểm toán (AuditLog)</h2>
            <span>{filtered.length} bản ghi</span>
          </header>
          <DataTable
            columns={columns}
            data={filtered}
            loading={loading}
            pageSize={15}
            onRowClick={(row) => setFocusedId(row.id)}
            selectedKey={focusedLog?.id ?? null}
            emptyTitle="Chưa có nhật ký kiểm toán"
            emptyDescription="Các thao tác duyệt, thu tiền, hoàn tiền, xác minh xe ra và phân quyền sẽ được ghi tại đây."
          />
        </div>
      </section>
      <Dialog open={Boolean(detailLog)} onOpenChange={(_, data) => !data.open && setDetailLog(null)}>
        <DialogSurface className="audit-detail-dialog">
          <DialogBody>
            <DialogTitle>Chi tiết bản ghi kiểm toán {detailLog ? `#${detailLog.id}` : ''}</DialogTitle>
            <DialogContent>
              {detailLog && (
                <div className="audit-detail-body">
                  <div className="audit-detail-grid">
                    <div className="audit-detail-item">
                      <span>Thời điểm</span>
                      <strong className="mono">{formatDate(detailLog.createdAt, true)}</strong>
                    </div>
                    <div className="audit-detail-item">
                      <span>Vai trò</span>
                      <div>
                        <StatusBadge status={detailLog.actorRole} />
                      </div>
                    </div>
                    <div className="audit-detail-item">
                      <span>Người thực hiện</span>
                      <strong>{detailLog.actor?.fullName || 'Hệ thống / Cron'}</strong>
                      <small>{detailLog.actor?.email || 'Tác vụ tự động'}</small>
                    </div>
                    <div className="audit-detail-item">
                      <span>Hành động</span>
                      <strong className="mono">{detailLog.action}</strong>
                    </div>
                    <div className="audit-detail-item">
                      <span>Đối tượng</span>
                      <strong className="mono">
                        {detailLog.entity} #{detailLog.entityId}
                      </strong>
                    </div>
                    <div className="audit-detail-item full-span">
                      <span>Lý do / Ghi chú</span>
                      <p>{detailLog.reason || 'Không có ghi chú'}</p>
                    </div>
                  </div>
                  <div className="audit-json-section">
                    <div className="audit-json-header">
                      <span>Dữ liệu JSON metadata</span>
                      {detailMetadataText && (
                        <Button size="small" appearance="subtle" icon={<Copy />} onClick={handleCopyMetadata}>
                          Sao chép JSON
                        </Button>
                      )}
                    </div>
                    {detailMetadataText ? (
                      <pre className="audit-json-pre">{detailMetadataText}</pre>
                    ) : (
                      <div className="audit-json-empty">Không có dữ liệu metadata đính kèm cho bản ghi này.</div>
                    )}
                  </div>
                </div>
              )}
            </DialogContent>
            <DialogActions>
              <Button appearance="primary" onClick={() => setDetailLog(null)}>
                Đóng
              </Button>
            </DialogActions>
          </DialogBody>
        </DialogSurface>
      </Dialog>
    </div>
  );
}
