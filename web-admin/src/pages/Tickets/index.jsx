import { useMemo, useState } from 'react';
import { Button, Dialog, DialogBody, DialogContent, DialogSurface, DialogTitle } from '@fluentui/react-components';
import { DownloadSimple, Lock, LockOpen, QrCode, ShieldWarning, X, XCircle } from '@phosphor-icons/react';
import PageHeader from '../../components/common/PageHeader';
import Toolbar from '../../components/common/Toolbar';
import DataTable from '../../components/common/DataTable';
import StatusBadge from '../../components/common/StatusBadge';
import FormDialog from '../../components/common/FormDialog';
import ConfirmModal from '../../components/common/ConfirmModal';
import SummaryStrip from '../../components/common/SummaryStrip';
import TicketQrCard from '../../components/common/TicketQrCard';
import { useResource } from '../../hooks/useResource';
import { cancelTicket, getTicketQr, getTickets, lockTicket, unlockTicket, regenerateQr } from '../../services/ticketApi';
import { useToast } from '../../context/ToastContext';
import { formatDate } from '../../utils/formatDate';
import { formatCurrency } from '../../utils/formatCurrency';
import { exportCsv, getCsvDateSuffix } from '../../utils/exportCsv';

const TICKET_STATUS_LABEL = {
  PENDING: 'Chờ hiệu lực',
  ACTIVE: 'Đang hoạt động',
  EXPIRED: 'Hết hạn',
  LOCKED: 'Đã khóa',
  CANCELLED: 'Đã hủy',
  REVOKED: 'Đã thu hồi',
};

export default function Tickets() {
  const { items, loading, error, refresh } = useResource(getTickets);
  const toast = useToast();
  const [query, setQuery] = useState('');
  const [status, setStatus] = useState('ALL');
  const [action, setAction] = useState(null);
  const [qr, setQr] = useState(null);
  const [busy, setBusy] = useState(false);
  const [lockValues, setLockValues] = useState({ reason: '' });

  const filtered = useMemo(
    () =>
      items.filter(
        (r) =>
          (status === 'ALL' || r.status === status) &&
          `${r.ticketCode} ${r.vehicle.licensePlate} ${r.vehicle.resident.user.fullName}`
            .toLowerCase()
            .includes(query.toLowerCase()),
      ),
    [items, query, status],
  );

  const summary = useMemo(
    () => [
      { label: 'Tổng vé tháng', value: items.length, active: status === 'ALL', onClick: () => setStatus('ALL') },
      {
        label: 'Đang hoạt động',
        value: items.filter((r) => r.status === 'ACTIVE').length,
        tone: 'success',
        active: status === 'ACTIVE',
        onClick: () => setStatus('ACTIVE'),
      },
      {
        label: 'Đang khóa',
        value: items.filter((r) => r.status === 'LOCKED').length,
        tone: 'warning',
        active: status === 'LOCKED',
        onClick: () => setStatus('LOCKED'),
      },
      {
        label: 'Hết hạn / Thu hồi',
        value: items.filter((r) => ['EXPIRED', 'REVOKED', 'CANCELLED'].includes(r.status)).length,
        active: status === 'EXPIRED',
        onClick: () => setStatus('EXPIRED'),
      },
    ],
    [items, status],
  );

  const run = async () => {
    setBusy(true);
    try {
      if (action.kind === 'lock') await lockTicket(action.row.id, lockValues.reason.trim());
      if (action.kind === 'unlock') {
        if (action.row.lostReportedAt) await regenerateQr(action.row.id);
        else await unlockTicket(action.row.id);
      }
      if (action.kind === 'cancel') await cancelTicket(action.row.id);
      toast.success('Đã cập nhật trạng thái vé.');
      setAction(null);
      await refresh();
    } catch (err) {
      toast.error(err.message);
    } finally {
      setBusy(false);
    }
  };

  const showQr = async (row) => {
    try {
      setQr({ loading: true, row });
      setQr({ row, ...(await getTicketQr(row.id)) });
    } catch (err) {
      setQr(null);
      toast.error(err.message);
    }
  };

  const handleExportCsv = () => {
    const rows = [
      ['Mã vé', 'Biển số', 'Cư dân', 'Bãi xe', 'Gói', 'Hiệu lực từ', 'Hiệu lực đến', 'Giá vé (VND)', 'Trạng thái'],
      ...filtered.map((r) => [
        r.ticketCode,
        r.vehicle?.licensePlate || '',
        r.vehicle?.resident?.user?.fullName || '',
        r.area?.name || '',
        r.plan?.name || '',
        formatDate(r.startDate),
        formatDate(r.endDate),
        Number(r.price || 0),
        TICKET_STATUS_LABEL[r.status] || r.status,
      ]),
    ];
    exportCsv(`danh-sach-ve-thang-${getCsvDateSuffix()}.csv`, rows);
    toast.success(`Đã xuất ${filtered.length} vé tháng ra tệp CSV.`);
  };

  const columns = [
    { key: 'code', label: 'Mã vé', render: (r) => <b className="mono">{r.ticketCode}</b> },
    { key: 'owner', label: 'Cư dân', render: (r) => r.vehicle.resident.user.fullName },
    { key: 'plate', label: 'Biển số', render: (r) => <b className="plate">{r.vehicle.licensePlate}</b> },
    {
      key: 'plan',
      label: 'Gói / giá',
      render: (r) => (
        <div className="cell-main">
          <strong>{r.plan.name}</strong>
          <small>{formatCurrency(r.price)}</small>
        </div>
      ),
    },
    {
      key: 'period',
      label: 'Hiệu lực',
      render: (r) => (
        <div className="cell-main">
          <strong>{formatDate(r.startDate)}</strong>
          <small>đến {formatDate(r.endDate)}</small>
        </div>
      ),
    },
    {
      key: 'status',
      label: 'Trạng thái',
      render: (r) => (
        <div className="cell-main">
          <StatusBadge status={r.status} />
          {r.status === 'LOCKED' && (
            <small>{r.lostReportedAt ? 'Cư dân báo mất QR' : r.lockReason || 'Quản lý khóa xác minh'}</small>
          )}
        </div>
      ),
    },
    {
      key: 'actions',
      label: 'Thao tác',
      render: (r) => (
        <div className="row-actions">
          {r.status === 'ACTIVE' && (
            <button onClick={() => showQr(r)} aria-label="Xem QR" title="Xem thẻ QR">
              <QrCode />
            </button>
          )}
          {(r.status === 'ACTIVE' || (r.status === 'LOCKED' && r.lostReportedAt)) && (
            <button
              aria-label={r.status === 'LOCKED' ? 'Khóa xác minh quản lý' : 'Khóa vé'}
              title={
                r.status === 'LOCKED'
                  ? 'Khóa xác minh quản lý (chặn cư dân tự cấp lại QR)'
                  : 'Khóa vé'
              }
              onClick={() => {
                setLockValues({ reason: '' });
                setAction({ kind: 'lock', row: r });
              }}
            >
              {r.status === 'LOCKED' ? <ShieldWarning /> : <Lock />}
            </button>
          )}
          {r.status === 'LOCKED' && (
            <button
              className="approve"
              aria-label={r.lostReportedAt ? 'Cấp lại QR' : 'Mở khóa vé'}
              title={r.lostReportedAt ? 'Cấp lại QR mới và mở vé' : 'Mở khóa vé'}
              onClick={() => setAction({ kind: 'unlock', row: r })}
            >
              <LockOpen />
            </button>
          )}
          {['PENDING', 'ACTIVE', 'LOCKED'].includes(r.status) && (
            <button className="danger" aria-label="Hủy vé" title="Hủy vé" onClick={() => setAction({ kind: 'cancel', row: r })}>
              <XCircle />
            </button>
          )}
        </div>
      ),
    },
  ];

  return (
    <div className="page-stack">
      <PageHeader
        title="Vé tháng"
        description="Vé luôn gắn với phương tiện; theo dõi hiệu lực, mã QR xác thực, khóa xác minh tranh chấp và cấp lại mã."
        actions={
          <Button appearance="secondary" icon={<DownloadSimple />} onClick={handleExportCsv} disabled={loading || !filtered.length}>
            Xuất CSV
          </Button>
        }
      />
      <SummaryStrip items={summary} />
      <Toolbar query={query} onQuery={setQuery} placeholder="Tìm mã vé, biển số, cư dân">
        <select value={status} onChange={(e) => setStatus(e.target.value)} aria-label="Lọc trạng thái vé">
          <option value="ALL">Tất cả trạng thái</option>
          {['PENDING', 'ACTIVE', 'EXPIRED', 'LOCKED', 'CANCELLED', 'REVOKED'].map((x) => (
            <option key={x} value={x}>
              {TICKET_STATUS_LABEL[x] || x}
            </option>
          ))}
        </select>
      </Toolbar>
      {error && <div className="error-banner">{error}</div>}
      <section className="bezel-shell">
        <div className="bezel-core data-panel">
          <header>
            <h2>Danh sách vé</h2>
            <span>{filtered.length} vé</span>
          </header>
          <DataTable columns={columns} data={filtered} loading={loading} />
        </div>
      </section>

      <FormDialog
        open={action?.kind === 'lock'}
        title={action?.row?.lostReportedAt ? 'Khóa xác minh quản lý' : 'Khóa vé'}
        fields={[
          {
            key: 'reason',
            label: action?.row?.lostReportedAt
              ? 'Lý do khóa xác minh (sẽ chặn cư dân tự cấp lại QR cho đến khi quản lý mở)'
              : 'Lý do khóa vé',
            type: 'textarea',
            required: true,
            full: true,
          },
        ]}
        values={lockValues}
        setValues={setLockValues}
        onSubmit={(e) => {
          e.preventDefault();
          if (lockValues.reason.trim().length < 3) return toast.error('Nhập lý do ít nhất 3 ký tự.');
          run();
        }}
        onClose={() => !busy && setAction(null)}
        busy={busy}
      />

      <ConfirmModal
        open={Boolean(action) && action.kind !== 'lock'}
        danger={action?.kind === 'cancel'}
        title={action?.kind === 'unlock' ? (action?.row?.lostReportedAt ? 'Cấp lại QR mới' : 'Mở khóa vé') : 'Hủy vé'}
        message={
          action?.kind === 'cancel'
            ? 'Hủy quyền sử dụng vé; thao tác này không ghi nhận hoàn tiền. Nếu hoàn tiền, xử lý tại Đăng ký gửi xe.'
            : action?.row?.lostReportedAt
              ? 'Cấp QR mới và mở lại vé đã báo mất sau khi xác minh chủ xe.'
              : 'Xác nhận đã xử lý nguyên nhân khóa vé để mở lại.'
        }
        onConfirm={run}
        onClose={() => setAction(null)}
        busy={busy}
      />

      <Dialog open={Boolean(qr)} onOpenChange={(_, d) => !d.open && setQr(null)}>
        <DialogSurface className="qr-dialog">
          <DialogBody>
            <DialogTitle
              action={
                <Button
                  appearance="subtle"
                  aria-label="Đóng hộp thoại QR"
                  icon={<X size={16} />}
                  onClick={() => setQr(null)}
                />
              }
            >
              QR vé {qr?.row.ticketCode}
            </DialogTitle>
            <DialogContent>
              <TicketQrCard row={qr?.row} dataUrl={qr?.dataUrl} loading={qr?.loading} />
            </DialogContent>
          </DialogBody>
        </DialogSurface>
      </Dialog>
    </div>
  );
}
