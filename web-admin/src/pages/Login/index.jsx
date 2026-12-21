import { useRef, useState } from 'react';
import { Button, Field, Input } from '@fluentui/react-components';
import { ArrowRight, Cube, Eye, EyeSlash, Fingerprint } from '@phosphor-icons/react';
import { Navigate, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../../hooks/useAuth';
import { usePageEntrance } from '../../hooks/useMotion';
import LoginGateScene3D from '../../components/three/LoginGateScene3D';

export default function Login() {
  const { isAuthenticated, loading, signIn } = useAuth();
  const [form, setForm] = useState({ email: '', password: '' });
  const [show, setShow] = useState(false);
  const [error, setError] = useState('');
  const [gateOpen, setGateOpen] = useState(false);
  const navigate = useNavigate();
  const location = useLocation();
  const rootRef = useRef(null);

  usePageEntrance(rootRef, []);

  if (isAuthenticated) return <Navigate to="/dashboard" replace />;

  const submit = async (e) => {
    e.preventDefault();
    setError('');
    setGateOpen(true);
    try {
      await signIn(form);
      navigate(location.state?.from || '/dashboard', { replace: true });
    } catch (err) {
      setGateOpen(false);
      setError(err.message);
    }
  };

  return (
    <main ref={rootRef} className="login-page">
      <section
        className="login-visual"
        onMouseEnter={() => setGateOpen(true)}
        onMouseLeave={() => setGateOpen(Boolean(form.email && form.password))}
      >
        <LoginGateScene3D gateOpen={gateOpen || Boolean(form.email && form.password)} />
        <div className="login-visual-overlay" />
        <header data-reveal>
          <strong>
            PARK<span>/OPS</span>
          </strong>
          <span className="login-live-chip">
            <Cube size={14} weight="duotone" />
            Tổ hợp chung cư · Hầm B1 3D
          </span>
        </header>
        <div className="login-statement" data-reveal>
          <h1>
            Rõ từng xe.
            <br />
            <em>Gọn từng lượt.</em>
          </h1>
          <p>Trung tâm điều hành vé tháng, sức chứa tầng hầm và kiểm soát QR thời gian thực.</p>
        </div>
        <footer data-reveal>
          <Fingerprint size={26} weight="duotone" />
          <span>
            <strong>Phân quyền &amp; kiểm toán tại máy chủ</strong>
            <small>Xác thực JWT xoay vòng, đối chiếu sức chứa đỉnh và lưu vết toàn bộ thao tác</small>
          </span>
        </footer>
      </section>

      <section className="login-form-wrap">
        <div className="bezel-shell login-bezel" data-reveal>
          <form
            className="bezel-core login-form"
            onSubmit={submit}
            onFocus={() => setGateOpen(true)}
          >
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
