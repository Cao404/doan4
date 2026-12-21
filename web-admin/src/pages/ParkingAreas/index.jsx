import { useCallback, useEffect, useState } from 'react';
import ResourcePage from '../../components/common/ResourcePage';
import StatusBadge from '../../components/common/StatusBadge';
import ParkingTwin3D from '../../components/three/ParkingTwin3D';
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
  const [selectedId, setSelectedId] = useState(null);

  const loadLive = useCallback(async () => {
    try {
      const report = await api.getParkingReport();
      setLiveAreas(report || []);
      if (report?.length) setSelectedId((prev) => prev ?? report[0].id);
    } catch {
      void 0;
    }
  }, []);

  useEffect(() => {
    loadLive();
  }, [loadLive]);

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
      {liveAreas.length > 0 && (
        <section className="bezel-shell">
          <div className="bezel-core areas-twin-card">
            <ParkingTwin3D areas={liveAreas} selectedId={selectedId} onSelectArea={setSelectedId} />
          </div>
        </section>
      )}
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
      />
    </div>
  );
}
