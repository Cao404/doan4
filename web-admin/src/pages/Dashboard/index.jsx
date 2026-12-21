import { useEffect, useMemo, useRef, useState } from 'react';
import { Button } from '@fluentui/react-components';
import {
  ArrowRight,
  Buildings,
  Car,
  CurrencyCircleDollar,
  CarProfile as Parking,
  Plus,
  Scan,
  Ticket,
  Users,
  Warning,
} from '@phosphor-icons/react';
import { Link } from 'react-router-dom';
import PageHeader from '../../components/common/PageHeader';
import DataTable from '../../components/common/DataTable';
import StatusBadge from '../../components/common/StatusBadge';
import ParkingTwin3D from '../../components/three/ParkingTwin3D';
import { getDashboard, getRevenue, getParking } from '../../services/reportApi';
import { getApartments } from '../../services/apartmentApi';
import { getRegistrations } from '../../services/registrationApi';
import { formatCurrency } from '../../utils/formatCurrency';
import { formatDate } from '../../utils/formatDate';
import { useAuth } from '../../hooks/useAuth';
import { useCountUp, usePageEntrance, useSpotlight, useTilt3D } from '../../hooks/useMotion';

const formatGreetingName = (fullName) => {
  const clean = fullName?.trim();
  if (!clean) return 'bạn';
  const parts = clean.split(/\s+/);
  if (parts.length <= 2) return clean;
  if (/^(quản trị|quản lý|bảo vệ|cư dân)/i.test(clean)) return clean;
  return parts.slice(-2).join(' ');
};

function MetricTile({ label, value, icon: Icon, formatted, wide = false }) {
  const ref = useRef(null);
  const animated = useCountUp(formatted ? 0 : value);
  useTilt3D(ref, 5);
  useSpotlight(ref);

  return (
    <article ref={ref} className={`metric-tile ${wide ? 'wide' : ''}`}>
      <span className="metric-icon">
        <Icon size={19} weight="duotone" />
      </span>
      <span className="metric-label">{label}</span>
      <strong>{formatted ?? animated}</strong>
    </article>
  );
}

export default function Dashboard() {
  const { user } = useAuth();
  const rootRef = useRef(null);
  const [state, setState] = useState({ summary: null, revenue: [], parking: [], apartments: [], registrations: [] });
  const [selectedAreaId, setSelectedAreaId] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const load = async () => {
    setLoading(true);
    setError('');
    try {
      const [summary, revenue, parking, apartments, registrations] = await Promise.all([
        getDashboard(),
        getRevenue(),
        getParking(),
        getApartments(),
        getRegistrations(),
      ]);
      setState({ summary, revenue, parking, apartments, registrations });
      if (parking?.length) setSelectedAreaId((prev) => prev ?? parking[0].id);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  usePageEntrance(rootRef, [loading]);

  const pending = useMemo(() => state.registrations.filter((x) => x.status === 'PENDING'), [state.registrations]);

  if (loading) {
    return (
      <div className="dashboard-skeleton" aria-label="Đang tải tổng quan">
        <span />
        <span />
        <span />
        <span />
        <b />
        <b />
      </div>
    );
  }

  const s = state.summary || {};
  const greetingName = formatGreetingName(user?.fullName);
  const totalRevenue = state.revenue.reduce((a, x) => a + Number(x._sum?.amount || 0), 0) || 0;

  const columns = [
    { key: 'time', label: 'Ngày đăng ký', render: (r) => formatDate(r.createdAt, true) },
    {
      key: 'resident',
      label: 'Cư dân',
      render: (r) => (
        <div className="cell-main">
          <strong>{r.resident.user.fullName}</strong>
          <small>{r.resident.residentCode}</small>
        </div>
      ),
    },
    { key: 'plate', label: 'Biển số', render: (r) => <b className="plate">{r.vehicle.licensePlate}</b> },
    { key: 'plan', label: 'Gói gửi', render: (r) => r.plan.name },
    { key: 'status', label: 'Trạng thái', render: (r) => <StatusBadge status={r.status} /> },
  ];

  return (
    <div ref={rootRef} className="page-stack dashboard-page">
      <PageHeader
        title="Tổng quan vận hành"
        description="Theo dõi sức chứa hầm xe 3D, hồ sơ chờ duyệt và trạng thái ra vào trong ngày."
        actions={
          <Button appearance="secondary" onClick={load}>
            Làm mới
          </Button>
        }
      />

      {error && (
        <div className="error-banner" role="alert">
          <div>
            <strong>Không thể đồng bộ dashboard</strong>
            <span>{error}</span>
          </div>
          <button onClick={load}>Thử lại</button>
        </div>
      )}

      <section className="bezel-shell" data-reveal>
        <div className="bezel-core dashboard-command">
          <div className="dashboard-welcome">
            <span className="eyebrow live-eyebrow">
              <i className="live-dot" aria-hidden="true" />
              TRUNG TÂM ĐIỀU HÀNH 3D
            </span>
            <h2>
              Chào {greetingName},
              <br />
              mọi thông số đã sẵn sàng.
            </h2>
            <p>
              {pending.length
                ? `Hiện có ${pending.length} hồ sơ đăng ký đang chờ xác minh sức chứa và phê duyệt.`
                : 'Không có đăng ký tồn đọng. Bãi xe đang vận hành ổn định.'}
            </p>
            <div className="hero-actions">
              <Link className="cta-pill" to="/registrations">
                <span>Xử lý đăng ký</span>
                <span className="btn-trail-icon">
                  <ArrowRight size={15} />
                </span>
              </Link>
              <Link className="cta-secondary" to="/parking-sessions">
                Xem lượt ra vào
              </Link>
            </div>
            <div className="quick-dock">
              <Link to="/registrations">
                <Plus size={15} />
                Duyệt đăng ký
              </Link>
              <Link to="/parking-sessions">
                <Scan size={15} />
                Xác minh lượt ra
              </Link>
              <Link to="/violations">
                <Warning size={15} />
                Biên bản vi phạm
              </Link>
            </div>
          </div>

          <div className="dashboard-twin-wrap">
            <ParkingTwin3D
              areas={state.parking}
              selectedId={selectedAreaId}
              onSelectArea={setSelectedAreaId}
              compact
            />
          </div>
        </div>
      </section>

      <section className="bezel-shell" data-reveal>
        <div className="bezel-core metric-strip">
          <MetricTile label="Cư dân" value={s.residents ?? 0} icon={Users} />
          <MetricTile label="Căn hộ" value={state.apartments.length} icon={Buildings} />
          <MetricTile label="Phương tiện" value={s.vehicles ?? 0} icon={Car} />
          <MetricTile label="Vé hoạt động" value={s.activeTickets ?? 0} icon={Ticket} />
          <MetricTile label="Xe trong bãi" value={s.vehiclesParking ?? 0} icon={Parking} />
          <MetricTile label="Doanh thu" formatted={formatCurrency(s.revenue)} icon={CurrencyCircleDollar} wide />
        </div>
      </section>

      <section className="dashboard-analytics" data-reveal>
        <div className="bezel-shell">
          <article className="bezel-core analytics-panel">
            <header>
              <div>
                <h2>Doanh thu theo phương thức</h2>
                <p>Dữ liệu thanh toán đã xác nhận (PAID) từ hệ thống.</p>
              </div>
              <b>{formatCurrency(totalRevenue)}</b>
            </header>
            <div className="revenue-bars">
              {state.revenue.length ? (
                state.revenue.map((item) => {
                  const amount = Number(item._sum?.amount || 0);
                  const pct = totalRevenue ? Math.round((amount / totalRevenue) * 100) : 0;
                  return (
                    <div key={item.method} className="revenue-item">
                      <div className="revenue-row-head">
                        <span>{item.method === 'CASH' ? 'Tiền mặt' : 'Chuyển khoản'}</span>
                        <small>{item._count} giao dịch · {pct}%</small>
                        <strong>{formatCurrency(amount)}</strong>
                      </div>
                      <div className="revenue-track">
                        <i style={{ width: `${Math.max(4, pct)}%` }} />
                      </div>
                    </div>
                  );
                })
              ) : (
                <p className="analytics-empty">Chưa có giao dịch đã xác nhận.</p>
              )}
            </div>
            <div className="dashboard-alerts-inline">
              <article>
                <Warning size={22} weight="duotone" />
                <div>
                  <strong>{s.openViolations || 0} vi phạm chưa xử lý</strong>
                  <span>Cần cập nhật kết quả xử lý biên bản.</span>
                </div>
                <Link to="/violations">Mở danh sách</Link>
              </article>
              <article>
                <Ticket size={22} weight="duotone" />
                <div>
                  <strong>{s.expiringTickets || 0} vé sắp hết hạn</strong>
                  <span>Hệ thống tự động nhắc hạn ở mốc 7/3/1/0 ngày.</span>
                </div>
                <Link to="/parking-tickets">Kiểm tra vé</Link>
              </article>
            </div>
          </article>
        </div>

        <div className="bezel-shell">
          <article className="bezel-core occupancy-panel">
            <header>
              <div>
                <h2>Công suất bãi xe</h2>
                <p>Tính trên các khu vực đang hoạt động</p>
              </div>
              <span>{s.parkingUsageRate || 0}%</span>
            </header>
            <div className="occupancy-gauge" style={{ '--usage': `${Math.min(100, s.parkingUsageRate || 0)}%` }}>
              <strong>{s.vehiclesParking || 0}</strong>
              <small>xe đang gửi</small>
            </div>
            <div className="area-list">
              {state.parking.map((a) => {
                const used = a._count?.sessions || 0;
                const active = a.id === selectedAreaId;
                return (
                  <button
                    type="button"
                    key={a.id}
                    className={`area-list-row ${active ? 'is-selected' : ''}`}
                    onClick={() => setSelectedAreaId(a.id)}
                  >
                    <span>
                      {a.name}
                      {a.status !== 'ACTIVE' ? ' (Đóng)' : ''}
                    </span>
                    <b>
                      {used}/{a.capacity}
                    </b>
                  </button>
                );
              })}
            </div>
            <Link to="/parking-areas">
              Xem các bãi xe <ArrowRight size={14} />
            </Link>
          </article>
        </div>
      </section>

      <section className="bezel-shell" data-reveal>
        <div className="bezel-core data-panel">
          <header>
            <div>
              <h2>Đăng ký chờ duyệt</h2>
              <p>Cần xác minh xe, gói gửi và sức chứa trước khi phê duyệt giữ chỗ.</p>
            </div>
            <Link to="/registrations">
              Xem tất cả ({pending.length}) <ArrowRight size={14} />
            </Link>
          </header>
          <DataTable
            columns={columns}
            data={pending.slice(0, 6)}
            emptyTitle="Không có hồ sơ chờ duyệt"
            emptyDescription="Các đăng ký mới sẽ xuất hiện tại đây."
          />
        </div>
      </section>
    </div>
  );
}
