import { useMemo, useState } from 'react';
import { Button } from '@fluentui/react-components';
import { DownloadSimple } from '@phosphor-icons/react';
import PageHeader from '../../components/common/PageHeader';
import Toolbar from '../../components/common/Toolbar';
import DataTable from '../../components/common/DataTable';
import StatusBadge from '../../components/common/StatusBadge';
import { useResource } from '../../hooks/useResource';
import { getPayments } from '../../services/registrationApi';
import { useToast } from '../../context/ToastContext';
import { formatDate } from '../../utils/formatDate';
import { formatCurrency } from '../../utils/formatCurrency';
import { exportCsv, getCsvDateSuffix } from '../../utils/exportCsv';

const METHOD_LABEL = {
  CASH: 'Tiền mặt',
  BANK_TRANSFER: 'Chuyển khoản',
};

const STATUS_LABEL = {
  PAID: 'Đã thanh toán',
  PENDING: 'Chờ xử lý',
  FAILED: 'Thất bại',
  REFUNDED: 'Đã hoàn tiền',
};

export default function Payments() {
  const { items, loading, error, refresh } = useResource(getPayments);
  const toast = useToast();
  const [query, setQuery] = useState('');
  const [status, setStatus] = useState('ALL');

  const filtered = useMemo(
    () =>
      items.filter(
        (r) =>
          (status === 'ALL' || r.status === status) &&
          `${r.paymentCode} ${r.reference || ''} ${r.registration?.vehicle?.licensePlate || ''} ${r.registration?.resident?.user?.fullName || ''} ${r.registration?.resident?.residentCode || ''} ${r.ticket?.ticketCode || ''}`
            .toLowerCase()
            .includes(query.toLowerCase()),
      ),
    [items, query, status],
  );

  const handleExportCsv = () => {
    const rows = [
      ['Mã thanh toán', 'Biển số', 'Cư dân', 'Số tiền (VND)', 'Phương thức', 'Trạng thái', 'Thời điểm thu', 'Mã tham chiếu'],
      ...filtered.map((r) => [
        r.paymentCode,
        r.registration?.vehicle?.licensePlate || '',
        r.registration?.resident?.user?.fullName || r.registration?.resident?.residentCode || '',
        Number(r.amount || 0),
        METHOD_LABEL[r.method] || r.method,
        STATUS_LABEL[r.status] || r.status,
        formatDate(r.paidAt || r.createdAt, true),
        r.reference || '',
      ]),
    ];
    exportCsv(`giao-dich-thanh-toan-${getCsvDateSuffix()}.csv`, rows);
    toast.success(`Đã xuất ${filtered.length} giao dịch thanh toán ra tệp CSV.`);
  };

  const columns = [
    {
      key: 'code',
      label: 'Mã thanh toán',
      render: (r) => (
        <div className="cell-main">
          <b className="mono">{r.paymentCode}</b>
          <small className="mono">{r.reference || '-'}</small>
        </div>
      ),
    },
    {
      key: 'plate',
      label: 'Biển số',
      render: (r) => <b className="plate">{r.registration?.vehicle?.licensePlate || '-'}</b>,
    },
    {
      key: 'resident',
      label: 'Cư dân',
      render: (r) => (
        <div className="cell-main">
          <strong>{r.registration?.resident?.user?.fullName || '-'}</strong>
          <small>{r.registration?.resident?.residentCode || '-'}</small>
        </div>
      ),
    },
    {
      key: 'plan',
      label: 'Gói / vé',
      render: (r) => (
        <div className="cell-main">
          <strong>{r.registration?.plan?.name || '-'}</strong>
          <small className="mono">{r.ticket?.ticketCode || 'Chưa cấp vé'}</small>
        </div>
      ),
    },
    { key: 'amount', label: 'Số tiền', render: (r) => <strong>{formatCurrency(r.amount)}</strong> },
    { key: 'method', label: 'Phương thức', render: (r) => METHOD_LABEL[r.method] || r.method },
    { key: 'status', label: 'Trạng thái', render: (r) => <StatusBadge status={r.status} /> },
    {
      key: 'paidAt',
      label: 'Thời điểm thu',
      render: (r) => (
        <div className="cell-main">
          <span className="mono">{formatDate(r.paidAt || r.createdAt, true)}</span>
          <small>{r.confirmedBy?.fullName || '-'}</small>
        </div>
      ),
    },
  ];

  return (
    <div className="page-stack">
      <PageHeader
        title="Giao dịch thanh toán"
        description="Đối soát toàn bộ giao dịch thu tiền vé tháng và hoàn tiền theo trạng thái thực tế."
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
      <Toolbar query={query} onQuery={setQuery} placeholder="Tìm mã thanh toán, biển số, cư dân, mã tham chiếu">
        <select value={status} onChange={(e) => setStatus(e.target.value)}>
          <option value="ALL">Tất cả trạng thái</option>
          <option value="PAID">Đã thanh toán</option>
          <option value="PENDING">Chờ xử lý</option>
          <option value="FAILED">Thất bại</option>
          <option value="REFUNDED">Đã hoàn tiền</option>
        </select>
      </Toolbar>
      {error && <div className="error-banner">{error}</div>}
      <section className="bezel-shell">
        <div className="bezel-core data-panel">
          <header>
            <h2>Sổ giao dịch thanh toán</h2>
            <span>{filtered.length} giao dịch</span>
          </header>
          <DataTable
            columns={columns}
            data={filtered}
            loading={loading}
            emptyTitle="Chưa có giao dịch thanh toán"
            emptyDescription="Các khoản thu tiền vé tháng và hoàn tiền sẽ xuất hiện tại đây."
          />
        </div>
      </section>
    </div>
  );
}
