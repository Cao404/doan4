import { useRef, useState } from 'react';
import { ArrowsClockwise, ShieldCheck } from '@phosphor-icons/react';
import { useTilt3D } from '../../hooks/useMotion';
import StatusBadge from '../common/StatusBadge';
import { formatDate } from '../../utils/formatDate';
import { formatCurrency } from '../../utils/formatCurrency';

export default function TicketPass3D({ row, dataUrl, loading }) {
  const stageRef = useRef(null);
  const [flipped, setFlipped] = useState(false);
  useTilt3D(stageRef, flipped ? 0 : 8, [loading, flipped]);

  if (loading) return <div className="qr-loading" aria-label="Đang tạo mã QR" />;

  const onMove = (e) => {
    const el = stageRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const gx = Math.round(((e.clientX - rect.left) / rect.width) * 100);
    const gy = Math.round(((e.clientY - rect.top) / rect.height) * 100);
    el.style.setProperty('--gx', `${gx}%`);
    el.style.setProperty('--gy', `${gy}%`);
  };

  return (
    <div className="pass-3d-stage">
      <div
        ref={stageRef}
        className={`pass-3d-flipper ${flipped ? 'is-flipped' : ''}`}
        onPointerMove={onMove}
      >
        {/* Mặt trước: Mã QR + thông tin nhận diện tại bốt bảo vệ */}
        <article className="pass-3d-card pass-3d-face pass-3d-front">
          <div className="pass-3d-sheen" aria-hidden="true" />
          <header className="pass-3d-head">
            <div>
              <span className="pass-3d-kicker">VÉ THÁNG ĐIỆN TỬ · CHUNG CƯ AN BÌNH</span>
              <strong>{row?.vehicle?.licensePlate}</strong>
            </div>
            <StatusBadge status={row?.status} />
          </header>
          <div className="pass-3d-qr-frame">
            <img src={dataUrl} alt={`QR vé ${row?.ticketCode}`} />
            <span className="pass-3d-laser" aria-hidden="true" />
          </div>
          <dl className="pass-3d-meta">
            <div>
              <dt>Mã vé</dt>
              <dd className="mono">{row?.ticketCode}</dd>
            </div>
            <div>
              <dt>Chủ xe</dt>
              <dd>{row?.vehicle?.resident?.user?.fullName || '-'}</dd>
            </div>
            <div>
              <dt>Bãi xe</dt>
              <dd>{row?.area?.name || '-'}</dd>
            </div>
            <div>
              <dt>Hết hạn</dt>
              <dd className="mono">{formatDate(row?.endDate)}</dd>
            </div>
          </dl>
          <p className="pass-3d-note">QR chứa token bảo mật ngẫu nhiên do máy chủ cấp. Không chia sẻ ảnh công khai.</p>
        </article>

        {/* Mặt sau: Dải an ninh & quy định kiểm soát cổng thực tế */}
        <article className="pass-3d-card pass-3d-face pass-3d-back" aria-hidden={!flipped}>
          <div className="pass-3d-magstripe" />
          <div className="pass-3d-back-body">
            <div className="pass-3d-back-badge">
              <ShieldCheck size={18} weight="duotone" />
              <span>QUY ĐỊNH KIỂM SOÁT CỔNG CHUNG CƯ</span>
            </div>
            <dl className="pass-3d-meta">
              <div>
                <dt>Gói đăng ký</dt>
                <dd>{row?.plan?.name || 'Vé gửi xe tháng'}</dd>
              </div>
              <div>
                <dt>Phí đã chốt</dt>
                <dd className="mono">{formatCurrency(row?.price)}</dd>
              </div>
              <div>
                <dt>Hiệu lực từ</dt>
                <dd className="mono">{formatDate(row?.startDate)}</dd>
              </div>
              <div>
                <dt>Phiên bản QR</dt>
                <dd className="mono">v{row?.qrVersion || 1}</dd>
              </div>
            </dl>
            <ul className="pass-3d-rules">
              <li>Mỗi xe chỉ có 1 lượt đang gửi trong bãi (chống vào trùng anti-passback).</li>
              <li>Bảo vệ bắt buộc đối chiếu biển số vật lý khớp với thông tin trên vé trước khi mở barrier.</li>
              <li>Khi mất hoặc lộ mã QR, báo mất ngay trên ứng dụng để vô hiệu hóa mã cũ tức thì.</li>
            </ul>
          </div>
        </article>
      </div>

      <button
        type="button"
        className="pass-3d-flip-btn"
        aria-label={flipped ? 'Lật xem mã QR mặt trước' : 'Lật xem mặt sau & quy định an ninh'}
        onClick={() => setFlipped((v) => !v)}
      >
        <ArrowsClockwise size={15} aria-hidden="true" />
        <span>{flipped ? 'Lật xem mã QR mặt trước' : 'Lật xem mặt sau & quy định an ninh'}</span>
      </button>
    </div>
  );
}
