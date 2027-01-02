import { useEffect, useState } from 'react';
import ResourcePage from '../../components/common/ResourcePage';
import StatusBadge from '../../components/common/StatusBadge';
import SummaryStrip from '../../components/common/SummaryStrip';
import * as api from '../../services/vehicleApi';
import { getResidents } from '../../services/residentApi';

const TYPES = [
  { value: 'MOTORBIKE', label: 'Xe máy' },
  { value: 'CAR', label: 'Ô tô' },
  { value: 'BICYCLE', label: 'Xe đạp' },
  { value: 'ELECTRIC_BIKE', label: 'Xe điện' },
];

const TYPE_LABELS = Object.fromEntries(TYPES.map((x) => [x.value, x.label]));

export default function Vehicles() {
  const [residents, setResidents] = useState([]);
  const [typeFilter, setTypeFilter] = useState('ALL');

  useEffect(() => {
    getResidents().then(setResidents).catch(() => {});
  }, []);

  const fields = (editing) => [
    { key: 'licensePlate', label: 'Biển số', required: true },
    { key: 'type', label: 'Loại xe', type: 'select', required: true, options: TYPES },
    ...(!editing
      ? [
          {
            key: 'residentId',
            label: 'Chủ xe',
            type: 'select',
            required: true,
            options: residents.map((x) => ({ value: x.id, label: `${x.user.fullName} · ${x.residentCode}` })),
          },
        ]
      : []),
    { key: 'brand', label: 'Hãng xe' },
    { key: 'model', label: 'Dòng xe' },
    { key: 'color', label: 'Màu xe' },
    ...(editing
      ? [
          {
            key: 'status',
            label: 'Trạng thái',
            type: 'select',
            options: [
              { value: 'ACTIVE', label: 'Hoạt động' },
              { value: 'INACTIVE', label: 'Ngừng sử dụng' },
            ],
          },
        ]
      : []),
  ];

  const columns = [
    { key: 'plate', label: 'Biển số', render: (r) => <b className="plate">{r.licensePlate}</b> },
    { key: 'type', label: 'Loại xe', render: (r) => TYPE_LABELS[r.type] },
    { key: 'owner', label: 'Chủ xe', render: (r) => r.resident?.user?.fullName || '-' },
    { key: 'brand', label: 'Hãng / màu', render: (r) => `${r.brand || '-'} / ${r.color || '-'}` },
    { key: 'status', label: 'Trạng thái', render: (r) => <StatusBadge status={r.status} /> },
  ];

  return (
    <ResourcePage
      title="Phương tiện"
      description="Quản lý xe theo đúng chủ sở hữu và biển số chuẩn hóa."
      loader={api.getVehicles}
      creator={api.createVehicle}
      updater={api.updateVehicle}
      remover={api.deleteVehicle}
      columns={columns}
      fields={fields}
      emptyForm={{ licensePlate: '', type: 'MOTORBIKE', residentId: '', brand: '', model: '', color: '', status: 'ACTIVE' }}
      searchText={(r) => `${r.licensePlate} ${r.resident?.user?.fullName || ''} ${r.brand || ''}`}
      normalize={(r) => ({
        licensePlate: r.licensePlate,
        type: r.type,
        brand: r.brand || '',
        model: r.model || '',
        color: r.color || '',
        status: r.status,
      })}
      serialize={(v, editing) => {
        const p = { ...v };
        if (!editing) p.residentId = Number(v.residentId);
        else delete p.residentId;
        return p;
      }}
      filterFn={(r) => typeFilter === 'ALL' || r.type === typeFilter}
      toolbarExtra={
        <select value={typeFilter} onChange={(e) => setTypeFilter(e.target.value)} aria-label="Lọc loại phương tiện">
          <option value="ALL">Tất cả loại xe</option>
          {TYPES.map((t) => (
            <option key={t.value} value={t.value}>
              {t.label}
            </option>
          ))}
        </select>
      }
      renderHero={({ items }) => (
        <SummaryStrip
          items={[
            { label: 'Tất cả phương tiện', value: items.length, active: typeFilter === 'ALL', onClick: () => setTypeFilter('ALL') },
            {
              label: 'Xe máy',
              value: items.filter((x) => x.type === 'MOTORBIKE').length,
              tone: 'accent',
              active: typeFilter === 'MOTORBIKE',
              onClick: () => setTypeFilter('MOTORBIKE'),
            },
            {
              label: 'Ô tô',
              value: items.filter((x) => x.type === 'CAR').length,
              tone: 'success',
              active: typeFilter === 'CAR',
              onClick: () => setTypeFilter('CAR'),
            },
            {
              label: 'Xe điện / Xe đạp',
              value: items.filter((x) => x.type === 'ELECTRIC_BIKE' || x.type === 'BICYCLE').length,
            },
          ]}
        />
      )}
    />
  );
}
