import { useCallback, useEffect, useMemo, useState } from 'react';
import ResourcePage from '../../components/common/ResourcePage';
import StatusBadge from '../../components/common/StatusBadge';
import SummaryStrip from '../../components/common/SummaryStrip';
import * as api from '../../services/parkingApi';

const fields = [
  { key: 'code', label: 'Mã khu vực', required: true },
  { key: 'name', label: 'Tên khu vực', required: true },
  { key: 'location', label: 'Vị trí', required: true, full: true },
  { key: 'capacity', label: 'Sức chứa', type: 'number', min: 0, required: true },
  {
    key: 'status',
    label: 'Trạng thái',
    type: 'select',
    options: [
      { value: 'ACTIVE', label: 'Hoạt động' },
      { value: 'INACTIVE', label: 'Ngừng hoạt động' },
    ],
  },
];

const columns = [
  { key: 'code', label: 'Mã khu', render: (r) => <b className="mono">{r.code}</b> },
  { key: 'name', label: 'Tên khu' },
  { key: 'location', label: 'Vị trí' },
  { key: 'capacity', label: 'Sức chứa', render: (r) => <b className="mono">{r.capacity} chỗ</b> },
  { key: 'status', label: 'Trạng thái', render: (r) => <StatusBadge status={r.status} /> },
];

export default function ParkingAreas() {
  const [liveAreas, setLiveAreas] = useState([]);

  const loadLive = useCallback(async () => {
    try {
      const report = await api.getParkingReport();
      setLiveAreas(report || []);
    } catch {
      void 0;
    }
  }, []);

  useEffect(() => {
    loadLive();
  }, [loadLive]);

  const summary = useMemo(() => {
    const active = liveAreas.filter((a) => a.status === 'ACTIVE');
    const totalCap = active.reduce((sum, a) => sum + Number(a.capacity || 0), 0);
    const totalUsed = active.reduce((sum, a) => sum + Number(a._count?.sessions || 0), 0);
    const usage = totalCap ? Math.round((totalUsed / totalCap) * 100) : 0;
    return [
      { label: 'Tổng khu vực', value: liveAreas.length, hint: `${active.length} khu đang hoạt động` },
      { label: 'Tổng sức chứa', value: `${totalCap} chỗ`, tone: 'accent' },
      { label: 'Xe đang trong bãi', value: totalUsed, tone: 'success' },
      { label: 'Tỷ lệ lấp đầy', value: `${usage}%`, tone: usage >= 85 ? 'warning' : 'neutral' },
    ];
  }, [liveAreas]);

  const createArea = useCallback(
    async (body) => {
      const res = await api.createArea(body);
      loadLive();
      return res;
    },
    [loadLive],
  );

  const updateArea = useCallback(
    async (id, body) => {
      const res = await api.updateArea(id, body);
      loadLive();
      return res;
    },
    [loadLive],
  );

  const deleteArea = useCallback(
    async (id) => {
      const res = await api.deleteArea(id);
      loadLive();
      return res;
    },
    [loadLive],
  );

  return (
    <div className="page-stack">
      <ResourcePage
        title="Bãi xe"
        description="Quản lý khu vực, vị trí và sức chứa của bãi. Cho phép đặt sức chứa bằng 0 để tạm ngưng nhận đăng ký mới khi chưa có xe chiếm chỗ."
        loader={api.getAreas}
        creator={createArea}
        updater={updateArea}
        remover={deleteArea}
        columns={columns}
        fields={fields}
        emptyForm={{ code: '', name: '', location: '', capacity: '100', status: 'ACTIVE' }}
        searchText={(r) => `${r.code} ${r.name} ${r.location}`}
        serialize={(v) => ({ ...v, capacity: Number(v.capacity) })}
        renderHero={() =>
          liveAreas.length > 0 ? (
            <>
              <SummaryStrip items={summary} />
              <section className="area-capacity-grid">
                {liveAreas.map((a) => {
                  const used = a._count?.sessions || 0;
                  const pct = a.capacity ? Math.min(100, Math.round((used / a.capacity) * 100)) : 0;
                  return (
                    <article key={a.id} className="bezel-shell">
                      <div className="bezel-core area-capacity-card">
                        <header>
                          <div>
                            <span className="mono">{a.code}</span>
                            <h3>{a.name}</h3>
                          </div>
                          <StatusBadge status={a.status} />
                        </header>
                        <div className="area-capacity-bar">
                          <i style={{ width: `${pct}%` }} className={pct >= 85 ? 'is-warn' : ''} />
                        </div>
                        <footer>
                          <span>
                            Đang gửi: <strong>{used}</strong> / {a.capacity} chỗ ({pct}%)
                          </span>
                          <small>Vé hoạt động: {a.activeTickets ?? 0}</small>
                        </footer>
                      </div>
                    </article>
                  );
                })}
              </section>
            </>
          ) : null
        }
      />
    </div>
  );
}
