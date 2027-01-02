import { ShieldCheck } from '@phosphor-icons/react';
import StatusBadge from './StatusBadge';
import { formatDate } from '../../utils/formatDate';

export default function TicketQrCard({ row, dataUrl, loading }) {
  if (loading) {
    return (
      <div className="qr-card-2d is-loading">
        <div className="qr-card-skeleton" />
        <p>Đang tải mã QR bảo mật từ máy chủ...</p>
      </div>
    );
  }

  return (
    <div className="qr-card-2d">
      <header className="qr-card-head">
        <div>
          <span className="qr-card-kicker">THẺ VÉ GỬI XE THÁNG</span>
          <strong className="qr-card-plate">{row?.vehicle?.licensePlate || '—'}</strong>
        </div>
        {row?.status ? <StatusBadge status={row.status} /> : null}
      </header>

      <div className="qr-card-code-wrap">
        {dataUrl ? <img src={dataUrl} alt={`Mã QR vé ${row?.ticketCode || ''}`} /> : <span>Không có dữ liệu QR</span>}
      </div>

      <dl className="qr-card-meta">
        <div>
          <dt>Mã vé</dt>
          <dd className="mono">{row?.ticketCode || '—'}</dd>
        </div>
        <div>
          <dt>Chủ xe</dt>
          <dd>{row?.vehicle?.resident?.user?.fullName || '—'}</dd>
        </div>
        <div>
          <dt>Bãi xe</dt>
          <dd>{row?.area?.name || '—'}</dd>
        </div>
        <div>
          <dt>Hiệu lực</dt>
          <dd className="mono">
            {formatDate(row?.startDate)} → {formatDate(row?.endDate)}
          </dd>
        </div>
      </dl>

      <footer className="qr-card-note">
        <ShieldCheck size={16} weight="duotone" />
        <span>Mã QR do máy chủ phát hành và đối chiếu trực tiếp khi xe qua cổng; vô hiệu ngay khi báo mất hoặc khóa vé.</span>
      </footer>
    </div>
  );
}
