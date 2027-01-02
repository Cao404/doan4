import { useRef, useState } from 'react';
import { Button, Field, Input } from '@fluentui/react-components';
import { ArrowRight, CheckCircle, Eye, EyeSlash, Fingerprint, ShieldCheck } from '@phosphor-icons/react';
import { Navigate, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../../hooks/useAuth';
import { usePageEntrance } from '../../hooks/useMotion';
import loginHero from '../../assets/visuals/login-parking-hero.webp';

export default function Login() {
  const { isAuthenticated, loading, signIn } = useAuth();
  const [form, setForm] = useState({ email: '', password: '' });
  const [show, setShow] = useState(false);
  const [error, setError] = useState('');
  const navigate = useNavigate();
  const location = useLocation();
  const rootRef = useRef(null);

  usePageEntrance(rootRef, []);

  if (isAuthenticated) return <Navigate to="/dashboard" replace />;

  const submit = async (e) => {
    e.preventDefault();
    setError('');
    try {
      await signIn(form);
      navigate(location.state?.from || '/dashboard', { replace: true });
    } catch (err) {
      setError(err.message);
    }
  };

  return (
    <main ref={rootRef} className="login-page">
      <section className="login-visual">
        <img className="login-hero-bg" src={loginHero} alt="" aria-hidden="true" />
        <div className="login-visual-overlay" />
        <header data-reveal>
          <strong>
            PARK<span>/OPS</span>
          </strong>
          <span className="login-live-chip">
            <ShieldCheck size={14} weight="duotone" />
            Quản lý gửi xe tháng chung cư
          </span>
        </header>
        <div className="login-statement" data-reveal>
          <h1>
            Rõ từng xe.
            <br />
            <em>Gọn từng lượt.</em>
          </h1>
          <p>
            Hệ thống quản lý tập trung hồ sơ cư dân, sức chứa bãi xe theo kỳ, thanh toán vé tháng và kiểm soát mã QR tại cổng.
          </p>
          <ul className="login-highlights">
            <li>
              <CheckCircle size={16} weight="fill" />
              <span>Kiểm soát công suất đỉnh &amp; giữ chỗ 30 ngày không vượt sức chứa</span>
            </li>
            <li>
              <CheckCircle size={16} weight="fill" />
              <span>Đối soát thanh toán, hoàn tiền &amp; xuất báo cáo CSV tức thì</span>
            </li>
            <li>
              <CheckCircle size={16} weight="fill" />
              <span>Liên thông trực tiếp với ứng dụng di động Cư dân và Bảo vệ</span>
            </li>
          </ul>
        </div>
        <footer data-reveal>
          <Fingerprint size={26} weight="duotone" />
          <span>
            <strong>Phân quyền &amp; kiểm toán tại máy chủ</strong>
            <small>Xác thực JWT xoay vòng, khóa giao dịch chống trùng lặp và lưu vết toàn bộ thao tác</small>
          </span>
        </footer>
      </section>

      <section className="login-form-wrap">
        <div className="bezel-shell login-bezel" data-reveal>
          <form className="bezel-core login-form" onSubmit={submit}>
            <div className="login-logo">
              PARK<span>/OPS</span>
              <small>APARTMENT PARKING OPERATIONS</small>
            </div>
            <div>
              <h2>Đăng nhập quản trị</h2>
              <p>Dành riêng cho Quản trị viên và Quản lý tòa nhà.</p>
            </div>
            {error && (
              <div className="inline-error" role="alert">
                {error}
              </div>
            )}
            <Field label="Email" required>
              <Input
                size="large"
                type="email"
                value={form.email}
                onChange={(_, d) => setForm({ ...form, email: d.value })}
                autoComplete="email"
                placeholder="admin@parking.local"
              />
            </Field>
            <Field label="Mật khẩu" required>
              <Input
                size="large"
                type={show ? 'text' : 'password'}
                value={form.password}
                onChange={(_, d) => setForm({ ...form, password: d.value })}
                autoComplete="current-password"
                contentAfter={
                  <Button
                    type="button"
                    appearance="subtle"
                    icon={show ? <EyeSlash /> : <Eye />}
                    onClick={() => setShow((x) => !x)}
                    aria-label={show ? 'Ẩn mật khẩu' : 'Hiện mật khẩu'}
                  />
                }
              />
            </Field>
            <Button className="login-submit" type="submit" size="large" disabled={loading}>
              {loading ? (
                'Đang xác thực...'
              ) : (
                <>
                  <span>Đăng nhập</span>
                  <span className="btn-trail-icon">
                    <ArrowRight size={16} />
                  </span>
                </>
              )}
            </Button>
            <p className="login-note">
              Demo: admin@parking.local · manager1@parking.local
              <br />
              Mật khẩu xem trong README của backend.
            </p>
          </form>
        </div>
      </section>
    </main>
  );
}
