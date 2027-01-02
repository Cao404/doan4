import { useMemo, useState } from 'react';
import { Button } from '@fluentui/react-components';
import { DownloadSimple, PencilSimple } from '@phosphor-icons/react';
import PageHeader from '../../components/common/PageHeader';
import Toolbar from '../../components/common/Toolbar';
import DataTable from '../../components/common/DataTable';
import StatusBadge from '../../components/common/StatusBadge';
import FormDialog from '../../components/common/FormDialog';
import SummaryStrip from '../../components/common/SummaryStrip';
import { useResource } from '../../hooks/useResource';
import { getSessions, manualCheckout, correctSession } from '../../services/sessionApi';
import { useToast } from '../../context/ToastContext';
import { formatDate } from '../../utils/formatDate';
import { exportCsv, getCsvDateSuffix } from '../../utils/exportCsv';

export default function ParkingSessions() {
  const { items, loading, error, refresh } = useResource(getSessions);
  const [query, setQuery] = useState('');
  const [status, setStatus] = useState('ALL');
  const [selected, setSelected] = useState(null);
  const [values, setValues] = useState({ gate: '', reason: '' });
  const [correcting, setCorrecting] = useState(null);
  const [correctValues, setCorrectValues] = useState({ checkInGate: '', checkOutGate: '', abnormalReason: '', reason: '' });
  const [busy, setBusy] = useState(false);
  const toast = useToast();

  const filtered = useMemo(
    () =>
      items.filter(
        (r) =>
          (status === 'ALL' || r.status === status) &&
          `${r.vehicle.licensePlate} ${r.ticket.ticketCode} ${r.area.name}`
            .toLowerCase()
            .includes(query.toLowerCase()),
      ),
    [items, query, status],
  );

  const summary = useMemo(
    () => [
      { label: 'Tổng lượt ghi nhận', value: items.length, active: status === 'ALL', onClick: () => setStatus('ALL') },
      {
        label: 'Đang trong bãi',
        value: items.filter((r) => r.status === 'PARKING').length,
        tone: 'accent',
        active: status === 'PARKING',
        onClick: () => setStatus('PARKING'),
      },
      {
        label: 'Đã ra hợp lệ',
        value: items.filter((r) => r.status === 'COMPLETED').length,
        tone: 'success',
        active: status === 'COMPLETED',
        onClick: () => setStatus('COMPLETED'),
      },
      {
        label: 'Ra qua xác minh',
        value: items.filter((r) => r.status === 'ABNORMAL').length,
        tone: 'warning',
        active: status === 'ABNORMAL',
        onClick: () => setStatus('ABNORMAL'),
      },
    ],
    [items, status],
  );

  const saveManual = async (event) => {
    event.preventDefault();
    if (values.reason.trim().length < 3 || values.gate.trim().length < 2) {
      return toast.error('Nhập cổng ra và lý do xác minh.');
    }
    setBusy(true);
    try {
      await manualCheckout(selected.id, { gate: values.gate.trim(), reason: values.reason.trim() });
      toast.success('Đã ghi nhận xe ra và lưu lý do xác minh.');
      setSelected(null);
      await refresh();
    } catch (err) {
      toast.error(err.message);
    } finally {
      setBusy(false);
    }
  };

  const openCorrect = (row) => {
    setCorrecting(row);
    setCorrectValues({
      checkInGate: row.checkInGate || '',
      checkOutGate: row.checkOutGate || '',
      abnormalReason: row.abnormalReason || '',
      reason: '',
    });
  };

  const saveCorrect = async (event) => {
    event.preventDefault();
    if (correctValues.reason.trim().length < 3) {
      return toast.error('Nhập lý do hiệu chỉnh ít nhất 3 ký tự.');
    }
    setBusy(true);
    try {
      const payload = {
        reason: correctValues.reason.trim(),
        ...(correctValues.checkInGate.trim() && { checkInGate: correctValues.checkInGate.trim() }),
        ...(correctValues.checkOutGate.trim() && { checkOutGate: correctValues.checkOutGate.trim() }),
        ...(correcting.status === 'ABNORMAL'
          ? { abnormalReason: correctValues.abnormalReason.trim() }
          : correctValues.abnormalReason.trim()
            ? { abnormalReason: correctValues.abnormalReason.trim() }
            : {}),
      };
      await correctSession(correcting.id, payload);
      toast.success('Đã hiệu chỉnh lượt ra vào và ghi nhật ký kiểm toán.');
      setCorrecting(null);
      await refresh();
    } catch (err) {
      toast.error(err.message);
    } finally {
      setBusy(false);
    }
  };

  const handleExportCsv = () => {
    const statusLabel = (row) => {
      if (row.status === 'PARKING') return 'Đang trong bãi';
      if (row.status === 'COMPLETED') return 'Đã ra';
      return row.checkOutAt ? 'Ra qua xác minh' : 'Cần xác minh giờ ra';
    };
    const rows = [
      ['Mã lượt', 'Biển số', 'Mã vé', 'Bãi xe', 'Cổng vào', 'Giờ vào', 'Cổng ra', 'Giờ ra', 'Trạng thái', 'Ghi chú'],
      ...filtered.map((r) => [
        r.id,
        r.vehicle?.licensePlate || '',
        r.ticket?.ticketCode || '',
        r.area?.name || '',
        r.checkInGate || '',
        formatDate(r.checkInAt, true),
        r.checkOutGate || '',
        r.checkOutAt ? formatDate(r.checkOutAt, true) : '',
        statusLabel(r),
        r.abnormalReason || '',
      ]),
    ];
    exportCsv(`luot-ra-vao-${getCsvDateSuffix()}.csv`, rows);
    toast.success(`Đã xuất ${filtered.length} lượt ra vào ra tệp CSV.`);
  };

  const columns = [
    {
      key: 'plate',
      label: 'Xe / Vé',
      render: (r) => (
        <div className="cell-main">
          <b className="plate">{r.vehicle.licensePlate}</b>
          <small className="mono">{r.ticket.ticketCode}</small>
        </div>
      ),
    },
    { key: 'area', label: 'Khu vực', render: (r) => r.area.name },
    {
      key: 'in',
      label: 'Thời gian vào',
      render: (r) => (
        <div className="cell-main">
          <strong>{formatDate(r.checkInAt, true)}</strong>
          <small>
            {r.checkInGate} · {r.checkInGuard?.fullName}
          </small>
        </div>
      ),
    },
    {
      key: 'out',
      label: 'Thời gian ra',
      render: (r) => (
        <div className="cell-main">
          <strong>{formatDate(r.checkOutAt, true)}</strong>
          <small>
            {r.checkOutGate || '-'} · {r.checkOutGuard?.fullName || '-'}
          </small>
        </div>
      ),
    },
    {
      key: 'status',
      label: 'Trạng thái',
      render: (r) => (
        <div className="cell-main">
          {r.status === 'ABNORMAL' && !r.checkOutAt ? (
            <StatusBadge status="ABNORMAL" label="Cần xác minh giờ ra" />
          ) : (
            <StatusBadge status={r.status} />
          )}
          {r.abnormalReason ? <small>{r.abnormalReason}</small> : null}
        </div>
      ),
    },
    {
      key: 'actions',
      label: 'Xử lý',
      render: (r) =>
        r.status === 'PARKING' || (r.status === 'ABNORMAL' && !r.checkOutAt) ? (
          <Button
            onClick={() => {
              setSelected(r);
              setValues({ gate: '', reason: '' });
            }}
          >
            Xác minh xe ra
          </Button>
        ) : (
          <div className="row-actions">
            <button
              aria-label="Hiệu chỉnh lượt"
              title="Hiệu chỉnh thông tin cổng / ghi chú (lưu kiểm toán)"
              onClick={() => openCorrect(r)}
            >
              <PencilSimple />
            </button>
          </div>
        ),
    },
  ];

  return (
    <div className="page-stack">
      <PageHeader
        title="Lượt ra vào"
        description="Xe gửi qua đêm vẫn chiếm chỗ. Chỉ đóng lượt sau khi xác minh xe thực tế đã ra; lượt đã đóng có thể hiệu chỉnh kèm nhật ký kiểm toán."
        actions={
          <Button appearance="secondary" icon={<DownloadSimple />} onClick={handleExportCsv} disabled={loading || !filtered.length}>
            Xuất CSV
          </Button>
        }
      />
      <SummaryStrip items={summary} />
      <Toolbar query={query} onQuery={setQuery} placeholder="Tìm biển số, mã vé, khu vực">
        <select value={status} onChange={(e) => setStatus(e.target.value)}>
          <option value="ALL">Tất cả trạng thái</option>
          <option value="PARKING">Đang trong bãi</option>
          <option value="COMPLETED">Đã ra</option>
          <option value="ABNORMAL">Ra qua xác minh</option>
        </select>
      </Toolbar>
      {error && <div className="error-banner">{error}</div>}
      <section className="bezel-shell">
        <div className="bezel-core data-panel">
          <header>
            <h2>Nhật ký cổng xe</h2>
            <span>{filtered.length} lượt</span>
          </header>
          <DataTable columns={columns} data={filtered} loading={loading} />
        </div>
      </section>

      <FormDialog
        open={Boolean(selected)}
        title={`Xác minh xe ${selected?.vehicle.licensePlate || ''} đã ra`}
        fields={[
          { key: 'gate', label: 'Cổng ra thực tế', required: true },
          {
            key: 'reason',
            label: 'Lý do và căn cứ đối chiếu chủ xe/camera (mất QR, vé khóa...)',
            type: 'textarea',
            required: true,
            full: true,
          },
        ]}
        values={values}
        setValues={setValues}
        onSubmit={saveManual}
        onClose={() => !busy && setSelected(null)}
        busy={busy}
        submitLabel="Đã đối chiếu và xác nhận xe ra"
      />

      <FormDialog
        open={Boolean(correcting)}
        title={`Hiệu chỉnh lượt #${correcting?.id || ''} · ${correcting?.vehicle.licensePlate || ''}`}
        fields={[
          { key: 'checkInGate', label: 'Cổng vào', required: true },
          { key: 'checkOutGate', label: 'Cổng ra', required: true },
          {
            key: 'abnormalReason',
            label: 'Ghi chú lượt xe',
            type: 'textarea',
            required: correcting?.status === 'ABNORMAL',
            full: true,
          },
          {
            key: 'reason',
            label: 'Lý do hiệu chỉnh (lưu AuditLog)',
            type: 'textarea',
            required: true,
            full: true,
          },
        ]}
        values={correctValues}
        setValues={setCorrectValues}
        onSubmit={saveCorrect}
        onClose={() => !busy && setCorrecting(null)}
        busy={busy}
        submitLabel="Lưu hiệu chỉnh"
      />
    </div>
  );
}
