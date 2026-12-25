import { lazy, useEffect, useMemo, useState } from 'react';
import { Button } from '@fluentui/react-components';
import { DownloadSimple } from '@phosphor-icons/react';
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

const ENTITIES = ['ALL', 'ParkingRegistration', 'Payment', 'ParkingTicket', 'ParkingSession', 'Violation', 'PriceConfig', 'User'];

export default function AuditLogs() {
  const { items, loading, error, refresh } = useResource(getAuditLogs);
  const toast = useToast();
  const [query, setQuery] = useState('');
  const [entity, setEntity] = useState('ALL');
  const [focusedId, setFocusedId] = useState(null);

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
            onRowClick={(row) => setFocusedId(row.id)}
            selectedKey={focusedLog?.id ?? null}
            emptyTitle="Chưa có nhật ký kiểm toán"
            emptyDescription="Các thao tác duyệt, thu tiền, hoàn tiền, xác minh xe ra và phân quyền sẽ được ghi tại đây."
          />
        </div>
      </section>
    </div>
  );
}
