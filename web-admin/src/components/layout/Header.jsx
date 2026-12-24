import { useEffect, useState } from 'react';
import { Bell, Devices, Key, List, SignOut, User } from '@phosphor-icons/react';
import { Button, Dialog, DialogActions, DialogBody, DialogContent, DialogSurface, DialogTitle } from '@fluentui/react-components';
import { Link, useLocation } from 'react-router-dom';
import FormDialog from '../common/FormDialog';
import { PAGE_META } from '../../constants/navigation';
import { useToast } from '../../context/ToastContext';
import { useAuth } from '../../hooks/useAuth';
import { changePassword, getSessions, logoutAll } from '../../services/authApi';
import { getNotifications } from '../../services/notificationApi';
import { formatDate } from '../../utils/formatDate';

const PASSWORD_FIELDS = [
  { key: 'currentPassword', label: 'Mật khẩu hiện tại', type: 'password', required: true, full: true },
  { key: 'newPassword', label: 'Mật khẩu mới (tối thiểu 8 ký tự)', type: 'password', required: true, full: true },
  { key: 'confirmPassword', label: 'Xác nhận mật khẩu mới', type: 'password', required: true, full: true },
];

const PROFILE_FIELDS = [
  { key: 'fullName', label: 'Họ và tên', required: true, full: true },
  { key: 'phone', label: 'Số điện thoại', required: false, full: true },
];

export default function Header({ onMenu }) {
  const { pathname } = useLocation();
  const { user, signOut, updateProfile } = useAuth();
  const toast = useToast();
  const [unread, setUnread] = useState(0);
  const [profileOpen, setProfileOpen] = useState(false);
  const [profileValues, setProfileValues] = useState({ fullName: '', phone: '' });
  const [profileError, setProfileError] = useState('');
  const [profileBusy, setProfileBusy] = useState(false);
  const [pwdOpen, setPwdOpen] = useState(false);
  const [pwdValues, setPwdValues] = useState({ currentPassword: '', newPassword: '', confirmPassword: '' });
  const [pwdError, setPwdError] = useState('');
  const [pwdBusy, setPwdBusy] = useState(false);
  const [secOpen, setSecOpen] = useState(false);
  const [sessionState, setSessionState] = useState({ activeCount: 0, sessions: [] });
  const [secLoading, setSecLoading] = useState(false);
  const [secBusy, setSecBusy] = useState(false);
  const [secError, setSecError] = useState('');

  useEffect(() => {
    getNotifications()
      .then((items) => setUnread(items.filter((x) => !x.readAt).length))
      .catch(() => {});
  }, [pathname]);

  const loadSessions = async () => {
    setSecLoading(true);
    setSecError('');
    try {
      const data = await getSessions();
      setSessionState({
        activeCount: data?.activeCount ?? data?.sessions?.length ?? 0,
        sessions: Array.isArray(data?.sessions) ? data.sessions : [],
      });
    } catch (err) {
      setSecError(err.message || 'Không tải được danh sách phiên đăng nhập.');
    } finally {
      setSecLoading(false);
    }
  };

  const openSecurityDialog = () => {
    setSecOpen(true);
    loadSessions();
  };

  const handleLogoutAll = async () => {
    setSecBusy(true);
    setSecError('');
    try {
      const result = await logoutAll();
      setSecOpen(false);
      toast.success(`Đã thu hồi ${result?.revokedSessions ?? 0} phiên đăng nhập và đăng xuất tài khoản.`);
      await signOut();
    } catch (err) {
      setSecError(err.message || 'Không thể đăng xuất mọi thiết bị.');
      toast.error(err.message || 'Không thể đăng xuất mọi thiết bị.');
    } finally {
      setSecBusy(false);
    }
  };

  const openPasswordDialog = () => {
    setPwdValues({ currentPassword: '', newPassword: '', confirmPassword: '' });
    setPwdError('');
    setPwdOpen(true);
  };

  const openProfileDialog = () => {
    setProfileValues({ fullName: user?.fullName || '', phone: user?.phone || '' });
    setProfileError('');
    setProfileOpen(true);
  };

  const submitProfile = async (e) => {
    e.preventDefault();
    setProfileError('');
    const fullName = (profileValues.fullName || '').trim();
    const phone = (profileValues.phone || '').trim();
    if (fullName.length < 2) {
      setProfileError('Họ và tên phải có tối thiểu 2 ký tự.');
      return;
    }
    if (phone && (phone.length < 8 || phone.length > 20)) {
      setProfileError('Số điện thoại phải từ 8 đến 20 ký tự.');
      return;
    }
    setProfileBusy(true);
    try {
      await updateProfile({ fullName, phone: phone || null });
      setProfileOpen(false);
      toast.success('Đã cập nhật thông tin cá nhân.');
    } catch (err) {
      setProfileError(err.message);
      toast.error(err.message);
    } finally {
      setProfileBusy(false);
    }
  };

  const submitPassword = async (e) => {
    e.preventDefault();
    setPwdError('');
    if ((pwdValues.newPassword || '').length < 8) {
      setPwdError('Mật khẩu mới phải có tối thiểu 8 ký tự.');
      return;
    }
    if (pwdValues.newPassword !== pwdValues.confirmPassword) {
      setPwdError('Xác nhận mật khẩu mới không khớp.');
      return;
    }
    if (pwdValues.currentPassword === pwdValues.newPassword) {
      setPwdError('Mật khẩu mới phải khác mật khẩu hiện tại.');
      return;
    }
    setPwdBusy(true);
    try {
      await changePassword({
        currentPassword: pwdValues.currentPassword,
        newPassword: pwdValues.newPassword,
      });
      setPwdOpen(false);
      toast.success('Đã đổi mật khẩu thành công. Các phiên đăng nhập cũ đã được thu hồi.');
    } catch (err) {
      setPwdError(err.message);
      toast.error(err.message);
    } finally {
      setPwdBusy(false);
    }
  };

  return (
    <>
      <header className="app-header">
        <div className="header-context">
          <button className="menu-button" onClick={onMenu} aria-label="Mở menu">
            <List />
          </button>
          <div>
            <small>Không gian quản trị</small>
            <span>{PAGE_META[pathname] || 'Quản trị hệ thống'}</span>
          </div>
        </div>
        <div className="header-user">
          <time>
            {new Intl.DateTimeFormat('vi-VN', {
              weekday: 'short',
              day: '2-digit',
              month: '2-digit',
              year: 'numeric',
            }).format(new Date())}
          </time>
          <button
            type="button"
            className="notification-button"
            onClick={openProfileDialog}
            aria-label="Cập nhật hồ sơ cá nhân"
            title="Cập nhật hồ sơ cá nhân"
          >
            <User />
          </button>
          <button
            type="button"
            className="notification-button"
            onClick={openSecurityDialog}
            aria-label="Phiên đăng nhập và bảo mật"
            title="Phiên đăng nhập & bảo mật"
          >
            <Devices />
          </button>
          <button
            type="button"
            className="notification-button"
            onClick={openPasswordDialog}
            aria-label="Đổi mật khẩu"
            title="Đổi mật khẩu"
          >
            <Key />
          </button>
          <Link to="/notifications" className="notification-button" aria-label={`${unread} thông báo chưa đọc`}>
            <Bell />
            {unread > 0 && <b>{unread}</b>}
          </Link>
          <span>
            {user?.fullName}
            <small>{user?.role === 'ADMIN' ? 'Quản trị viên' : 'Quản lý'}</small>
          </span>
          <i>{user?.fullName?.trim().charAt(0) || 'A'}</i>
        </div>
      </header>
      <Dialog open={secOpen} onOpenChange={(_, data) => !data.open && !secBusy && setSecOpen(false)}>
        <DialogSurface className="form-dialog">
          <DialogBody>
            <DialogTitle>Phiên đăng nhập & bảo mật tài khoản</DialogTitle>
            <DialogContent>
              {secError && <div className="inline-error">{secError}</div>}
              <p style={{ margin: '0 0 12px' }}>
                Tài khoản <strong>{user?.email}</strong> hiện có{' '}
                <strong>{secLoading ? '...' : sessionState.activeCount}</strong> phiên đăng nhập còn hiệu lực.
              </p>
              {secLoading ? (
                <p>Đang tải danh sách phiên hoạt động...</p>
              ) : sessionState.sessions.length === 0 ? (
                <p>Không có phiên refresh token nào đang mở.</p>
              ) : (
                <div style={{ maxHeight: 220, overflowY: 'auto', display: 'grid', gap: 8 }}>
                  {sessionState.sessions.map((item, idx) => (
                    <div
                      key={item.id}
                      style={{
                        display: 'flex',
                        justifyContent: 'space-between',
                        gap: 12,
                        padding: '8px 10px',
                        borderRadius: 8,
                        border: '1px solid rgba(148, 163, 184, 0.28)',
                        fontSize: 13,
                      }}
                    >
                      <span>
                        <strong>Phiên #{idx + 1}</strong> (ID {item.id})
                      </span>
                      <span style={{ textAlign: 'right' }}>
                        Tạo: {formatDate(item.createdAt, true)}
                        <br />
                        Hết hạn: {formatDate(item.expiresAt, true)}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </DialogContent>
            <DialogActions>
              <Button appearance="secondary" onClick={loadSessions} disabled={secLoading || secBusy}>
                Làm mới
              </Button>
              <Button appearance="secondary" onClick={() => setSecOpen(false)} disabled={secBusy}>
                Đóng
              </Button>
              <Button
                appearance="primary"
                className="danger-button"
                icon={<SignOut size={16} />}
                onClick={handleLogoutAll}
                disabled={secBusy}
              >
                {secBusy ? 'Đang đăng xuất...' : 'Đăng xuất mọi thiết bị'}
              </Button>
            </DialogActions>
          </DialogBody>
        </DialogSurface>
      </Dialog>
      <FormDialog
        open={profileOpen}
        title="Cập nhật hồ sơ cá nhân"
        submitLabel="Lưu hồ sơ"
        fields={PROFILE_FIELDS}
        values={profileValues}
        setValues={setProfileValues}
        onSubmit={submitProfile}
        onClose={() => setProfileOpen(false)}
        busy={profileBusy}
        error={profileError}
      />
      <FormDialog
        open={pwdOpen}
        title="Đổi mật khẩu tài khoản"
        submitLabel="Cập nhật mật khẩu"
        fields={PASSWORD_FIELDS}
        values={pwdValues}
        setValues={setPwdValues}
        onSubmit={submitPassword}
        onClose={() => setPwdOpen(false)}
        busy={pwdBusy}
        error={pwdError}
      />
    </>
  );
}
