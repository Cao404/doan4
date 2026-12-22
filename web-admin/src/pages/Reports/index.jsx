import { lazy, useCallback, useEffect, useState } from 'react';
import { Button } from '@fluentui/react-components';
import { ChartBar, CarProfile as Parking, DownloadSimple, Funnel, Warning } from '@phosphor-icons/react';
import PageHeader from '../../components/common/PageHeader';
import Scene3DLoader from '../../components/three/Scene3DLoader';
import { getDashboard, getParking, getRevenue, getViolationReport } from '../../services/reportApi';
import { formatCurrency } from '../../utils/formatCurrency';

const ReportAnalytics3D = lazy(() => import('../../components/three/ReportAnalytics3D'));

const TYPE_LABEL = {
  INVALID_QR: 'QR không hợp lệ',
  EXPIRED_TICKET: 'Vé hết hạn',
  WRONG_VEHICLE: 'Sai phương tiện',
  UNAUTHORIZED_VEHICLE: 'Xe chưa đăng ký',
  OTHER: 'Khác',
};

const VEHICLE_OPTIONS = [
  { value: '', label: 'Tất cả loại xe' },
  { value: 'MOTORBIKE', label: 'Xe máy' },
  { value: 'CAR', label: 'Ô tô' },
  { value: 'ELECTRIC_BIKE', label: 'Xe điện' },
  { value: 'BICYCLE', label: 'Xe đạp' },
];

const todayVN = () => new Date(Date.now() + 7 * 3600000).toISOString().slice(0, 10);
const daysAgoVN = (days) => new Date(Date.now() + 7 * 3600000 - days * 86400000).toISOString().slice(0, 10);
const monthStartVN = () => `${todayVN().slice(0, 8)}01`;

export default function Reports() {
  const [data, setData] = useState({ dashboard: null, revenue: [], parking: [], violations: [] });
  const [filters, setFilters] = useState({ from: '', to: '', vehicleType: '' });
  const [applied, setApplied] = useState({ from: '', to: '', vehicleType: '' });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const loadReports = useCallback(async (params) => {
    setLoading(true);
    setError('');
    try {
      const [dashboard, revenue, parking, violations] = await Promise.all([
        getDashboard(),
        getRevenue(params),
        getParking(params),
        getViolationReport(params),
      ]);
      setData({ dashboard, revenue, parking, violations });
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadReports(applied);
  }, [applied, loadReports]);

  const applyFilters = (e) => {
    e.preventDefault();
    setApplied({ ...filters });
  };

  const applyPreset = (preset) => {
    const next =
      preset === 'ALL'
        ? { ...filters, from: '', to: '' }
        : preset === '7D'
          ? { ...filters, from: daysAgoVN(6), to: todayVN() }
          : preset === '30D'
            ? { ...filters, from: daysAgoVN(29), to: todayVN() }
            : { ...filters, from: monthStartVN(), to: todayVN() };
    setFilters(next);
    setApplied(next);
  };

  const totalRevenue = data.revenue.reduce((sum, x) => sum + Number(x._sum.amount || 0), 0);
  const totalTxCount = data.revenue.reduce((sum, x) => sum + Number(x._count || 0), 0);
  const maxViolation = Math.max(...data.violations.map((x) => x._count), 1);
  const activeAreas = data.parking.filter((a) => a.status === 'ACTIVE');
  const activeCapacity = activeAreas.reduce((sum, a) => sum + Number(a.capacity || 0), 0);
  const activeOccupied = activeAreas.reduce((sum, a) => sum + Number(a._count?.sessions || 0), 0);
  const filteredUsageRate = activeCapacity ? Number(((activeOccupied / activeCapacity) * 100).toFixed(2)) : 0;

  const exportCsv = () => {
    const rows = [
      ['Kỳ báo cáo', applied.from || 'Toàn kỳ', applied.to || 'Hiện tại', applied.vehicleType || 'Tất cả loại xe'],
      [],
      ['DOANH THU ĐÃ XÁC NHẬN', 'Số giao dịch', 'Số tiền (VND)'],
      ...data.revenue.map((x) => [x.method === 'CASH' ? 'Tiền mặt' : 'Chuyển khoản', x._count, Number(x._sum.amount || 0)]),
      ['Tổng cộng', totalTxCount, totalRevenue],
      [],
      ['BÃI XE', 'Trạng thái', 'Đang đỗ', 'Sức chứa', 'Vé còn hiệu lực', 'Lượt vào trong kỳ'],
      ...data.parking.map((a) => [a.name, a.status, a._count?.sessions || 0, a.capacity, a.activeTickets ?? 0, a.periodSessions ?? 0]),
      [],
      ['VI PHẠM', 'Trạng thái', 'Số lượng'],
      ...data.violations.map((v) => [TYPE_LABEL[v.type] || v.type, v.status === 'OPEN' ? 'Chưa xử lý' : 'Đã xử lý', v._count]),
    ];
    const csv = `\uFEFF${rows.map((r) => r.map((c) => `"${String(c ?? '').replaceAll('"', '""')}"`).join(',')).join('\n')}`;
    const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8;' }));
    const a = document.createElement('a');
    a.href = url;
    a.download = `bao-cao-gui-xe-${todayVN()}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="page-stack">
      <PageHeader
        title="Báo cáo vận hành"
        description="Đối soát doanh thu thực thu, công suất sử dụng hầm xe và vi phạm theo kỳ lọc & loại phương tiện."
        actions={
          <Button appearance="secondary" icon={<DownloadSimple />} onClick={exportCsv} disabled={loading}>
            Xuất CSV đối soát
          </Button>
        }
      />

      <section className="bezel-shell">
        <form className="bezel-core report-filter-bar" onSubmit={applyFilters}>
          <div className="report-filter-fields">
            <label>
              <span>Từ ngày</span>
              <input
                type="date"
                aria-label="Từ ngày"
                value={filters.from}
                onChange={(e) => setFilters((f) => ({ ...f, from: e.target.value }))}
              />
            </label>
            <label>
              <span>Đến ngày</span>
              <input
                type="date"
                aria-label="Đến ngày"
                value={filters.to}
                onChange={(e) => setFilters((f) => ({ ...f, to: e.target.value }))}
              />
            </label>
            <label>
              <span>Loại phương tiện</span>
              <select
                aria-label="Loại phương tiện"
                value={filters.vehicleType}
                onChange={(e) => setFilters((f) => ({ ...f, vehicleType: e.target.value }))}
              >
                {VEHICLE_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </label>
            <Button appearance="primary" type="submit" icon={<Funnel />} disabled={loading}>
              Lọc báo cáo
            </Button>
          </div>
          <div className="report-presets">
            <button type="button" className={!applied.from && !applied.to ? 'active' : ''} onClick={() => applyPreset('ALL')}>
              Toàn kỳ
            </button>
            <button type="button" className={applied.from === monthStartVN() && applied.to === todayVN() ? 'active' : ''} onClick={() => applyPreset('MONTH')}>
              Tháng này
            </button>
            <button type="button" className={applied.from === daysAgoVN(29) && applied.to === todayVN() ? 'active' : ''} onClick={() => applyPreset('30D')}>
              30 ngày
            </button>
            <button type="button" className={applied.from === daysAgoVN(6) && applied.to === todayVN() ? 'active' : ''} onClick={() => applyPreset('7D')}>
              7 ngày
            </button>
          </div>
        </form>
      </section>

      {error && <div className="error-banner">{error}</div>}
      {!loading && (
        <Scene3DLoader label="Đang tải trung tâm biểu đồ khối 3D...">
          <ReportAnalytics3D
            revenue={data.revenue}
            parking={data.parking}
            violations={data.violations}
            applied={applied}
            totalRevenue={totalRevenue}
            usageRate={filteredUsageRate}
          />
        </Scene3DLoader>
      )}
      {loading ? (
        <div className="report-skeleton">
          <span />
          <span />
          <span />
        </div>
      ) : (
        <section className="report-grid">
          <div className="bezel-shell">
            <article className="bezel-core report-block revenue-report">
              <header>
                <ChartBar weight="duotone" />
                <div>
                  <h2>Doanh thu đã xác nhận ({totalTxCount} giao dịch)</h2>
                  <strong>{formatCurrency(totalRevenue)}</strong>
                </div>
              </header>
              {data.revenue.length ? (
                data.revenue.map((item) => (
                  <div className="report-row" key={item.method}>
                    <span>
                      {item.method === 'CASH' ? 'Tiền mặt' : 'Chuyển khoản'} ({item._count})
                    </span>
                    <i>
                      <b style={{ width: `${totalRevenue ? (Number(item._sum.amount) / totalRevenue) * 100 : 0}%` }} />
                    </i>
                    <strong>{formatCurrency(item._sum.amount)}</strong>
                  </div>
                ))
              ) : (
                <div className="empty-state">
                  <strong>Không có doanh thu trong kỳ lọc</strong>
                  <p>Thử mở rộng khoảng ngày hoặc chọn Tất cả loại xe.</p>
                </div>
              )}
            </article>
          </div>

          <div className="bezel-shell">
            <article className="bezel-core report-block">
              <header>
                <Parking weight="duotone" />
                <div>
                  <h2>Sử dụng bãi xe</h2>
                  <strong>{filteredUsageRate}%</strong>
                </div>
              </header>
              <div className="report-scroll-body">
                {data.parking.map((item) => {
                  const used = item._count?.sessions || 0;
                  return (
                    <div className="area-report" key={item.id}>
                      <div>
                        <span>
                          {item.name}
                          {item.status !== 'ACTIVE' ? ' (Đóng)' : ''}
                        </span>
                        <strong>
                          {used}/{item.capacity} chỗ
                        </strong>
                      </div>
                      <i>
                        <b style={{ width: `${item.capacity ? Math.min(100, (used / item.capacity) * 100) : 0}%` }} />
                      </i>
                      <small className="area-submeta">
                        Vé còn hạn: {item.activeTickets ?? 0} · Lượt vào trong kỳ: {item.periodSessions ?? 0}
                      </small>
                    </div>
                  );
                })}
              </div>
            </article>
          </div>

          <div className="bezel-shell wide">
            <article className="bezel-core report-block wide">
              <header>
                <Warning weight="duotone" />
                <div>
                  <h2>Vi phạm theo loại</h2>
                  <strong>{data.violations.reduce((s, x) => s + x._count, 0)} biên bản</strong>
                </div>
              </header>
              {data.violations.length ? (
                <div className="violation-chart">
                  {data.violations.map((item) => (
                    <div key={`${item.type}-${item.status}`}>
                      <span>
                        {TYPE_LABEL[item.type]} · {item.status === 'OPEN' ? 'Chưa xử lý' : 'Đã xử lý'}
                      </span>
                      <i>
                        <b style={{ width: `${(item._count / maxViolation) * 100}%` }} />
                      </i>
                      <strong>{item._count}</strong>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="empty-state">
                  <strong>Không có biên bản vi phạm trong kỳ lọc</strong>
                  <p>Mọi phương tiện đều tuân thủ nội quy trong khoảng thời gian đã chọn.</p>
                </div>
              )}
            </article>
          </div>
        </section>
      )}
    </div>
  );
}
