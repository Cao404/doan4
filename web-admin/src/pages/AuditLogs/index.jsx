import { useMemo, useState } from 'react';
import { Button } from '@fluentui/react-components';
import PageHeader from '../../components/common/PageHeader';
import Toolbar from '../../components/common/Toolbar';
import DataTable from '../../components/common/DataTable';
import StatusBadge from '../../components/common/StatusBadge';
import { useResource } from '../../hooks/useResource';
import { getAuditLogs } from '../../services/auditApi';
import { formatDate } from '../../utils/formatDate';

const ENTITIES = ['ALL', 'ParkingRegistration', 'Payment', 'ParkingTicket', 'ParkingSession', 'Violation', 'PriceConfig', 'User'];

export default function AuditLogs() {
  const { items, loading, error, refresh } = useResource(getAuditLogs);
  const [query, setQuery] = useState('');
  const [entity, setEntity] = useState('ALL');

  const filtered = useMemo(
    () =>
      items.filter(
        (r) =>
          (entity === 'ALL' || r.entity === entity) &&
          `${r.action} ${r.entity} ${r.entityId} ${r.reason || ''} ${r.actor?.fullName || ''} ${r.actor?.email || ''}`
            .toLowerCase()
            .includes(query.toLowerCase()),
      ),
    [items, query, entity],
  );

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
  ];

  return (
    <div className="page-stack">
      <PageHeader
        title="Nhật ký kiểm toán"
        description="Theo dõi tối đa 500 thao tác nghiệp vụ quan trọng gần nhất do nhân sự và hệ thống tự động thực hiện."
        actions={
          <Button appearance="secondary" onClick={refresh}>
            Làm mới
          </Button>
        }
      />
      <Toolbar query={query} onQuery={setQuery} placeholder="Tìm hành động, mã đối tượng, người thao tác, lý do">
        <select value={entity} onChange={(e) => setEntity(e.target.value)}>
          {ENTITIES.map((item) => (
            <option key={item} value={item}>
              {item === 'ALL' ? 'Tất cả đối tượng' : item}
            </option>
          ))}
        </select>
      </Toolbar>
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
            emptyTitle="Chưa có nhật ký kiểm toán"
            emptyDescription="Các thao tác duyệt, thu tiền, hoàn tiền, xác minh xe ra và phân quyền sẽ được ghi tại đây."
          />
        </div>
      </section>
    </div>
  );
}
