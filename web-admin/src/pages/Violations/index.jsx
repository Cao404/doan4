import { useEffect, useMemo, useState } from 'react';
import {
  Button,
  Dialog,
  DialogActions,
  DialogBody,
  DialogContent,
  DialogSurface,
  DialogTitle,
  Field,
  Textarea,
} from '@fluentui/react-components';
import { CheckCircle, PencilSimple, Plus } from '@phosphor-icons/react';
import PageHeader from '../../components/common/PageHeader';
import Toolbar from '../../components/common/Toolbar';
import DataTable from '../../components/common/DataTable';
import StatusBadge from '../../components/common/StatusBadge';
import FormDialog from '../../components/common/FormDialog';
import SummaryStrip from '../../components/common/SummaryStrip';
import { useResource } from '../../hooks/useResource';
import { createViolation, getViolations, resolveViolation, updateViolation } from '../../services/violationApi';
import { getVehicles } from '../../services/vehicleApi';
import { useToast } from '../../context/ToastContext';
import { formatDate } from '../../utils/formatDate';
import { formatCurrency } from '../../utils/formatCurrency';

const LABEL = {
  INVALID_QR: 'QR không hợp lệ',
  EXPIRED_TICKET: 'Vé hết hạn',
  WRONG_VEHICLE: 'Sai phương tiện',
  UNAUTHORIZED_VEHICLE: 'Xe chưa đăng ký',
  OTHER: 'Khác',
};
const TYPE_OPTIONS = Object.entries(LABEL).map(([value, label]) => ({ value, label }));

export default function Violations() {
  const { items, loading, error, refresh } = useResource(getViolations);
  const toast = useToast();
  const [vehicles, setVehicles] = useState([]);
  const [query, setQuery] = useState('');
  const [status, setStatus] = useState('ALL');
  const [selected, setSelected] = useState(null);
  const [resolution, setResolution] = useState('');
  const [dialog, setDialog] = useState(null);
  const [values, setValues] = useState({});
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    getVehicles().then(setVehicles).catch(() => {});
  }, []);

  const filtered = useMemo(
    () =>
      items.filter(
        (r) =>
          (status === 'ALL' || r.status === status) &&
          `${r.vehicle.licensePlate} ${r.description} ${r.guard.fullName}`
            .toLowerCase()
            .includes(query.toLowerCase()),
      ),
    [items, query, status],
  );

  const summary = useMemo(() => {
    const openCount = items.filter((r) => r.status === 'OPEN').length;
    const resolvedCount = items.filter((r) => r.status === 'RESOLVED').length;
    const totalFine = items.reduce((sum, r) => sum + Number(r.fineAmount || 0), 0);
    return [
      { label: 'Tổng biên bản', value: items.length, active: status === 'ALL', onClick: () => setStatus('ALL') },
      {
        label: 'Chưa xử lý',
        value: openCount,
        tone: openCount > 0 ? 'danger' : 'neutral',
        active: status === 'OPEN',
        onClick: () => setStatus('OPEN'),
      },
      {
        label: 'Đã xử lý',
        value: resolvedCount,
        tone: 'success',
        active: status === 'RESOLVED',
        onClick: () => setStatus('RESOLVED'),
      },
      { label: 'Tổng mức phạt', value: formatCurrency(totalFine), tone: 'warning' },
    ];
  }, [items, status]);

  const openCreate = () => {
    setDialog({ kind: 'create', requestId: `admin-vio-${Date.now()}-${Math.random().toString(36).slice(2)}` });
    setValues({ vehicleId: '', type: 'OTHER', description: '', fineAmount: '0' });
  };

  const openEdit = (row) => {
    setDialog({ kind: 'edit', row });
    setValues({ description: row.description || '', fineAmount: String(row.fineAmount ?? '') });
  };

  const saveForm = async (e) => {
    e.preventDefault();
    if ((values.description || '').trim().length < 3) {
      return toast.error('Mô tả sự việc cần tối thiểu 3 ký tự.');
    }
    setBusy(true);
    try {
      if (dialog.kind === 'create') {
        await createViolation({
          vehicleId: Number(values.vehicleId),
          type: values.type,
          description: values.description.trim(),
          fineAmount: Number(values.fineAmount || 0),
          requestId: dialog.requestId,
        });
        toast.success('Đã lập biên bản và gửi thông báo tới cư dân.');
      } else {
        await updateViolation(dialog.row.id, {
          description: values.description.trim(),
          fineAmount: values.fineAmount === '' ? null : Number(values.fineAmount),
        });
        toast.success('Đã cập nhật biên bản vi phạm.');
      }
      setDialog(null);
      await refresh();
    } catch (err) {
      toast.error(err.message);
    } finally {
      setBusy(false);
    }
  };

  const resolve = async () => {
    setBusy(true);
    try {
      await resolveViolation(selected.id, resolution.trim());
      toast.success('Đã hoàn tất xử lý biên bản.');
      setSelected(null);
      setResolution('');
      await refresh();
    } catch (err) {
      toast.error(err.message);
    } finally {
      setBusy(false);
    }
  };

  const columns = [
    { key: 'id', label: 'Mã', render: (r) => <b className="mono">BB-{String(r.id).padStart(5, '0')}</b> },
    { key: 'vehicle', label: 'Phương tiện', render: (r) => <b className="plate">{r.vehicle.licensePlate}</b> },
    { key: 'type', label: 'Loại vi phạm', render: (r) => LABEL[r.type] },
    { key: 'description', label: 'Nội dung', render: (r) => <span className="truncate-cell">{r.description}</span> },
    { key: 'time', label: 'Thời gian', render: (r) => formatDate(r.occurredAt, true) },
    { key: 'guard', label: 'Người lập', render: (r) => r.guard.fullName },
    { key: 'fine', label: 'Mức phạt', render: (r) => (r.fineAmount ? formatCurrency(r.fineAmount) : '-') },
    { key: 'status', label: 'Trạng thái', render: (r) => <StatusBadge status={r.status} /> },
    {
      key: 'actions',
      label: 'Thao tác',
      render: (r) =>
        r.status === 'OPEN' ? (
          <div className="row-actions">
            <button onClick={() => openEdit(r)} aria-label="Sửa biên bản" title="Sửa nội dung / mức phạt">
              <PencilSimple />
            </button>
            <button className="approve" onClick={() => setSelected(r)} aria-label="Xử lý biên bản" title="Xử lý biên bản">
              <CheckCircle />
            </button>
          </div>
        ) : (
          '-'
        ),
    },
  ];

  const formFields =
    dialog?.kind === 'create'
      ? [
          {
            key: 'vehicleId',
            label: 'Phương tiện vi phạm',
            type: 'select',
            required: true,
            options: vehicles.map((v) => ({
              value: v.id,
              label: `${v.licensePlate} · ${v.resident?.user?.fullName || ''}`,
            })),
          },
          { key: 'type', label: 'Loại vi phạm', type: 'select', required: true, options: TYPE_OPTIONS },
          { key: 'fineAmount', label: 'Mức phạt (VND)', type: 'number', min: 0 },
          { key: 'description', label: 'Mô tả sự việc', type: 'textarea', required: true, full: true },
        ]
      : [
          { key: 'fineAmount', label: 'Mức phạt (VND)', type: 'number', min: 0, full: true },
          { key: 'description', label: 'Mô tả sự việc', type: 'textarea', required: true, full: true },
        ];

  return (
    <div className="page-stack">
      <PageHeader
        title="Vi phạm"
        description="Lập biên bản, điều chỉnh mức phạt khi còn mở và xác nhận kết quả xử lý (bất biến sau khi đóng)."
        actions={
          <Button appearance="primary" icon={<Plus />} onClick={openCreate}>
            Lập biên bản
          </Button>
        }
      />
      <SummaryStrip items={summary} />
      <Toolbar query={query} onQuery={setQuery} placeholder="Tìm biển số, nội dung, nhân viên">
        <select value={status} onChange={(e) => setStatus(e.target.value)}>
          <option value="ALL">Tất cả</option>
          <option value="OPEN">Chưa xử lý</option>
          <option value="RESOLVED">Đã xử lý</option>
        </select>
      </Toolbar>
      {error && <div className="error-banner">{error}</div>}
      <section className="bezel-shell">
        <div className="bezel-core data-panel">
          <header>
            <h2>Danh sách biên bản</h2>
            <span>{filtered.length} biên bản</span>
          </header>
          <DataTable columns={columns} data={filtered} loading={loading} />
        </div>
      </section>

      <FormDialog
        open={Boolean(dialog)}
        title={dialog?.kind === 'create' ? 'Lập biên bản vi phạm' : `Sửa biên bản BB-${String(dialog?.row?.id || '').padStart(5, '0')}`}
        fields={formFields}
        values={values}
        setValues={setValues}
        onSubmit={saveForm}
        onClose={() => !busy && setDialog(null)}
        busy={busy}
        submitLabel={dialog?.kind === 'create' ? 'Lưu biên bản' : 'Lưu thay đổi'}
      />

      <Dialog open={Boolean(selected)} onOpenChange={(_, d) => !d.open && setSelected(null)}>
        <DialogSurface>
          <DialogBody>
            <DialogTitle>Xử lý biên bản</DialogTitle>
            <DialogContent>
              <Field label="Cách xử lý" required>
                <Textarea value={resolution} onChange={(e) => setResolution(e.target.value)} />
              </Field>
            </DialogContent>
            <DialogActions>
              <Button onClick={() => setSelected(null)}>Hủy</Button>
              <Button appearance="primary" disabled={resolution.trim().length < 3 || busy} onClick={resolve}>
                Hoàn tất
              </Button>
            </DialogActions>
          </DialogBody>
        </DialogSurface>
      </Dialog>
    </div>
  );
}
