import { lazy, useEffect, useMemo, useState } from 'react';
import { Button } from '@fluentui/react-components';
import { Check, MegaphoneSimple } from '@phosphor-icons/react';
import PageHeader from '../../components/common/PageHeader';
import Toolbar from '../../components/common/Toolbar';
import FormDialog from '../../components/common/FormDialog';
import Scene3DLoader from '../../components/three/Scene3DLoader';
import { useResource } from '../../hooks/useResource';
import { broadcastNotification, getNotifications, markAllRead, markRead } from '../../services/notificationApi';
import { getAreas } from '../../services/parkingApi';
import { getResidents } from '../../services/residentApi';
import { useToast } from '../../context/ToastContext';
import { formatDate } from '../../utils/formatDate';

const NotificationBroadcast3D = lazy(() => import('../../components/three/NotificationBroadcast3D'));

const AUDIENCE_OPTIONS = [
  { value: 'ALL_RESIDENTS', label: 'Tất cả cư dân đang hoạt động' },
  { value: 'AREA_RESIDENTS', label: 'Cư dân đang có vé theo bãi xe' },
  { value: 'EXPIRING_RESIDENTS', label: 'Cư dân có vé sắp hết hạn (7 ngày)' },
  { value: 'ALL_GUARDS', label: 'Toàn bộ bảo vệ trực ca' },
  { value: 'RESIDENT', label: 'Gửi riêng 1 cư dân cụ thể' },
];

const TYPE_OPTIONS = [
  { value: 'SYSTEM', label: 'Thông báo vận hành BQL' },
  { value: 'TICKET_EXPIRING', label: 'Nhắc gia hạn vé tháng' },
  { value: 'VIOLATION', label: 'Nhắc nhở nội quy / an toàn PCCC' },
];

export default function Notifications() {
  const { items, loading, error, refresh } = useResource(getNotifications);
  const toast = useToast();
  const [query, setQuery] = useState('');
  const [areas, setAreas] = useState([]);
  const [residents, setResidents] = useState([]);
  const [broadcastOpen, setBroadcastOpen] = useState(false);
  const [previewAudience, setPreviewAudience] = useState('ALL_RESIDENTS');
  const [selectedItem, setSelectedItem] = useState(null);
  const [pulseSeq, setPulseSeq] = useState(0);
  const [values, setValues] = useState({ audience: 'ALL_RESIDENTS', areaId: '', residentId: '', type: 'SYSTEM', title: '', message: '' });
  const [formError, setFormError] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    Promise.all([getAreas().catch(() => []), getResidents().catch(() => [])]).then(([a, r]) => {
      setAreas(a || []);
      setResidents(r || []);
    });
  }, []);

  const filtered = useMemo(
    () => items.filter((x) => `${x.title} ${x.message}`.toLowerCase().includes(query.toLowerCase())),
    [items, query],
  );

  const broadcastFields = useMemo(() => {
    const base = [
      { key: 'audience', label: 'Nhóm đối tượng nhận', type: 'select', required: true, options: AUDIENCE_OPTIONS, full: true },
    ];
    if (values.audience === 'AREA_RESIDENTS') {
      base.push({
        key: 'areaId',
        label: 'Chọn bãi / hầm xe',
        type: 'select',
        required: true,
        options: areas.map((a) => ({ value: String(a.id), label: `${a.name} (${a.code})` })),
        full: true,
      });
    }
    if (values.audience === 'RESIDENT') {
      base.push({
        key: 'residentId',
        label: 'Chọn cư dân',
        type: 'select',
        required: true,
        options: residents
          .filter((r) => r.status === 'ACTIVE')
          .map((r) => ({ value: String(r.id), label: `${r.user?.fullName || r.residentCode} (${r.residentCode})` })),
        full: true,
      });
    }
    base.push(
      { key: 'type', label: 'Phân loại thông báo', type: 'select', required: true, options: TYPE_OPTIONS, full: true },
      { key: 'title', label: 'Tiêu đề thông báo', required: true, full: true },
      { key: 'message', label: 'Nội dung chi tiết', type: 'textarea', required: true, full: true },
    );
    return base;
  }, [values.audience, areas, residents]);

  const read = async (id) => {
    try {
      id ? await markRead(id) : await markAllRead();
      await refresh();
      toast.success('Đã cập nhật trạng thái thông báo.');
    } catch (err) {
      toast.error(err.message);
    }
  };

  const openBroadcast = (initialAudience = 'ALL_RESIDENTS') => {
    const nextAud = typeof initialAudience === 'string' ? initialAudience : 'ALL_RESIDENTS';
    setFormError('');
    setValues({ audience: nextAud, areaId: '', residentId: '', type: 'SYSTEM', title: '', message: '' });
    setBroadcastOpen(true);
  };

  const sendBroadcast = async (e) => {
    e.preventDefault();
    setBusy(true);
    setFormError('');
    try {
      const payload = {
        audience: values.audience,
        type: values.type,
        title: values.title.trim(),
        message: values.message.trim(),
        ...(values.audience === 'AREA_RESIDENTS' && values.areaId ? { areaId: Number(values.areaId) } : {}),
        ...(values.audience === 'RESIDENT' && values.residentId ? { residentId: Number(values.residentId) } : {}),
      };
      const res = await broadcastNotification(payload);
      toast.success(`Đã phát thông báo thành công tới ${res.sentCount} người nhận.`);
      setPreviewAudience(values.audience);
      setPulseSeq((v) => v + 1);
      setBroadcastOpen(false);
    } catch (err) {
      setFormError(err.message);
      toast.error(err.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="page-stack">
      <PageHeader
        title="Thông báo"
        description="Theo dõi thông báo quản trị và phát thông báo vận hành trực tiếp tới cư dân hoặc đội bảo vệ."
        actions={
          <div className="toolbar-actions">
            <Button appearance="primary" icon={<MegaphoneSimple />} onClick={() => openBroadcast(previewAudience)}>
              Phát thông báo
            </Button>
            <Button appearance="secondary" icon={<Check />} onClick={() => read()}>
              Đánh dấu đã đọc
            </Button>
          </div>
        }
      />
      <Toolbar query={query} onQuery={setQuery} placeholder="Tìm nội dung thông báo" />
      <Scene3DLoader label="Đang tải trạm phát thông báo BQL 3D...">
        <NotificationBroadcast3D
          notifications={filtered}
          areas={areas}
          residents={residents}
          audience={previewAudience}
          onChangeAudience={setPreviewAudience}
          onOpenCompose={(aud) => openBroadcast(aud)}
          selectedItem={selectedItem}
          pulseSeq={pulseSeq}
        />
      </Scene3DLoader>
      {error && <div className="error-banner">{error}</div>}
      <section className="bezel-shell">
        <div className="bezel-core notification-list">
          {loading ? (
            Array.from({ length: 5 }, (_, i) => <div className="notification-skeleton" key={i} />)
          ) : filtered.length ? (
            filtered.map((item) => (
              <article
                key={item.id}
                className={`notification-item ${item.readAt ? 'read' : ''} ${selectedItem?.id === item.id ? 'is-selected' : ''}`}
                onClick={() => {
                  setSelectedItem(item);
                  if (!item.readAt) read(item.id);
                }}
              >
                <i />
                <div>
                  <header>
                    <strong>{item.title}</strong>
                    <time>{formatDate(item.createdAt, true)}</time>
                  </header>
                  <p>{item.message}</p>
                  <small>{item.type.replaceAll('_', ' ')}</small>
                </div>
              </article>
            ))
          ) : (
            <div className="empty-state">
              <strong>Không có thông báo</strong>
              <p>Thông báo mới sẽ xuất hiện tại đây.</p>
            </div>
          )}
        </div>
      </section>
      <FormDialog
        open={broadcastOpen}
        title="Phát thông báo vận hành BQL"
        submitLabel="Gửi thông báo"
        fields={broadcastFields}
        values={values}
        setValues={setValues}
        onSubmit={sendBroadcast}
        onClose={() => setBroadcastOpen(false)}
        busy={busy}
        error={formError}
      />
    </div>
  );
}
