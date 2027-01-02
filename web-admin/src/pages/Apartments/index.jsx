import ResourcePage from '../../components/common/ResourcePage';
import StatusBadge from '../../components/common/StatusBadge';
import SummaryStrip from '../../components/common/SummaryStrip';
import * as api from '../../services/apartmentApi';

const fields = [
  { key: 'building', label: 'Tòa nhà', required: true },
  { key: 'floor', label: 'Tầng', type: 'number', min: 0, required: true },
  { key: 'apartmentNumber', label: 'Số căn hộ', required: true },
  { key: 'ownerName', label: 'Chủ hộ', required: true },
  {
    key: 'status',
    label: 'Trạng thái',
    type: 'select',
    options: [
      { value: 'ACTIVE', label: 'Hoạt động' },
      { value: 'INACTIVE', label: 'Ngừng sử dụng' },
    ],
  },
];

const columns = [
  { key: 'apartment', label: 'Căn hộ', render: (r) => <b className="mono">{r.building}-{r.apartmentNumber}</b> },
  { key: 'floor', label: 'Tầng' },
  { key: 'ownerName', label: 'Chủ hộ' },
  { key: 'residents', label: 'Cư dân', render: (r) => r._count?.residents ?? 0 },
  { key: 'status', label: 'Trạng thái', render: (r) => <StatusBadge status={r.status} /> },
];

export default function Apartments() {
  return (
    <ResourcePage
      title="Căn hộ"
      description="Theo dõi căn hộ, chủ hộ và số cư dân đang sinh sống."
      loader={api.getApartments}
      creator={api.createApartment}
      updater={api.updateApartment}
      remover={api.deleteApartment}
      columns={columns}
      fields={fields}
      emptyForm={{ building: 'A', floor: '1', apartmentNumber: '', ownerName: '', status: 'ACTIVE' }}
      searchText={(r) => `${r.building}-${r.apartmentNumber} ${r.building}${r.apartmentNumber} ${r.building} ${r.apartmentNumber} ${r.ownerName}`}
      serialize={(v) => ({ ...v, floor: Number(v.floor) })}
      renderHero={({ items }) => {
        const buildings = new Set(items.map((x) => x.building)).size;
        const active = items.filter((x) => x.status === 'ACTIVE').length;
        const totalResidents = items.reduce((sum, x) => sum + (x._count?.residents ?? 0), 0);
        return (
          <SummaryStrip
            items={[
              { label: 'Tổng căn hộ', value: items.length },
              { label: 'Đang sử dụng', value: active, tone: 'success' },
              { label: 'Số tòa nhà', value: buildings, tone: 'accent' },
              { label: 'Tổng cư dân liên kết', value: totalResidents },
            ]}
          />
        );
      }}
    />
  );
}
