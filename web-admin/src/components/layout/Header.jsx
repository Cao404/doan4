import { useEffect, useState } from 'react';
import { Bell, Key, List } from '@phosphor-icons/react';
import { Link, useLocation } from 'react-router-dom';
import FormDialog from '../common/FormDialog';
import { PAGE_META } from '../../constants/navigation';
import { useToast } from '../../context/ToastContext';
import { useAuth } from '../../hooks/useAuth';
import { changePassword } from '../../services/authApi';
import { getNotifications } from '../../services/notificationApi';

const PASSWORD_FIELDS = [
  { key: 'currentPassword', label: 'Mật khẩu hiện tại', type: 'password', required: true, full: true },
  { key: 'newPassword', label: 'Mật khẩu mới (tối thiểu 8 ký tự)', type: 'password', required: true, full: true },
  { key: 'confirmPassword', label: 'Xác nhận mật khẩu mới', type: 'password', required: true, full: true },
];

export default function Header({ onMenu }) {
  const { pathname } = useLocation();
  const { user } = useAuth();
  const toast = useToast();
  const [unread, setUnread] = useState(0);
  const [pwdOpen, setPwdOpen] = useState(false);
  const [pwdValues, setPwdValues] = useState({ currentPassword: '', newPassword: '', confirmPassword: '' });
  const [pwdError, setPwdError] = useState('');
  const [pwdBusy, setPwdBusy] = useState(false);

  useEffect(() => {
    getNotifications()
      .then((items) => setUnread(items.filter((x) => !x.readAt).length))
      .catch(() => {});
  }, [pathname]);

  const openPasswordDialog = () => {
    setPwdValues({ currentPassword: '', newPassword: '', confirmPassword: '' });
    setPwdError('');
    setPwdOpen(true);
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
