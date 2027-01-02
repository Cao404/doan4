import { useMemo, useState } from 'react';
import { Button } from '@fluentui/react-components';
import { PencilSimple, Plus } from '@phosphor-icons/react';
import PageHeader from '../../components/common/PageHeader';
import Toolbar from '../../components/common/Toolbar';
import DataTable from '../../components/common/DataTable';
import StatusBadge from '../../components/common/StatusBadge';
import FormDialog from '../../components/common/FormDialog';
import SummaryStrip from '../../components/common/SummaryStrip';
import { useResource } from '../../hooks/useResource';
import { createUser, getUsers, updateUser } from '../../services/staffApi';
import { useToast } from '../../context/ToastContext';
import { formatDate } from '../../utils/formatDate';

const STAFF_ROLE_OPTIONS = [
  { value: 'GUARD', label: 'Bảo vệ' },
  { value: 'MANAGER', label: 'Quản lý' },
  { value: 'ADMIN', label: 'Quản trị viên' },
];

const STATUS_OPTIONS = [
  { value: 'ACTIVE', label: 'Hoạt động' },
  { value: 'INACTIVE', label: 'Ngừng hoạt động' },
  { value: 'LOCKED', label: 'Bị khóa' },
];

const createFields = [
  { key: 'fullName', label: 'Họ và tên', required: true },
  { key: 'email', label: 'Email đăng nhập', type: 'email', required: true },
  { key: 'password', label: 'Mật khẩu khởi tạo (≥ 8 ký tự)', type: 'password', required: true },
  { key: 'phone', label: 'Số điện thoại' },
  { key: 'role', label: 'Vai trò nhân sự', type: 'select', required: true, options: STAFF_ROLE_OPTIONS },
  { key: 'status', label: 'Trạng thái', type: 'select', required: true, options: STATUS_OPTIONS },
];

const editFields = [
  { key: 'fullName', label: 'Họ và tên', required: true },
  { key: 'phone', label: 'Số điện thoại' },
  { key: 'role', label: 'Vai trò', type: 'select', options: STAFF_ROLE_OPTIONS },
  { key: 'status', label: 'Trạng thái', type: 'select', options: STATUS_OPTIONS },
];

export default function Staff() {
  const { items, loading, error, refresh } = useResource(getUsers);
  const toast = useToast();
  const [query, setQuery] = useState('');
  const [roleFilter, setRoleFilter] = useState('');
  const [dialogMode, setDialogMode] = useState(null);
  const [selected, setSelected] = useState(null);
  const [values, setValues] = useState({});
  const [formError, setFormError] = useState('');
  const [busy, setBusy] = useState(false);

  const filtered = useMemo(
    () =>
      items.filter(
        (x) =>
          (!roleFilter || x.role === roleFilter) &&
          `${x.fullName} ${x.email} ${x.phone || ''} ${x.role}`.toLowerCase().includes(query.toLowerCase()),
      ),
    [items, query, roleFilter],
  );

  const summary = useMemo(
    () => [
      { label: 'Quản trị viên (ADMIN)', value: items.filter((u) => u.role === 'ADMIN').length, tone: 'accent', active: roleFilter === 'ADMIN', onClick: () => setRoleFilter(roleFilter === 'ADMIN' ? '' : 'ADMIN') },
      { label: 'Quản lý (MANAGER)', value: items.filter((u) => u.role === 'MANAGER').length, tone: 'success', active: roleFilter === 'MANAGER', onClick: () => setRoleFilter(roleFilter === 'MANAGER' ? '' : 'MANAGER') },
      { label: 'Bảo vệ (GUARD)', value: items.filter((u) => u.role === 'GUARD').length, tone: 'warning', active: roleFilter === 'GUARD', onClick: () => setRoleFilter(roleFilter === 'GUARD' ? '' : 'GUARD') },
      { label: 'Cư dân (RESIDENT)', value: items.filter((u) => u.role === 'RESIDENT').length, active: roleFilter === 'RESIDENT', onClick: () => setRoleFilter(roleFilter === 'RESIDENT' ? '' : 'RESIDENT') },
    ],
    [items, roleFilter],
  );

  const openCreate = () => {
    setSelected(null);
    setFormError('');
    setValues({ fullName: '', email: '', password: '', phone: '', role: 'GUARD', status: 'ACTIVE' });
    setDialogMode('create');
  };

  const openEdit = (row) => {
    setSelected(row);
    setFormError('');
    setValues({ fullName: row.fullName, phone: row.phone || '', role: row.role, status: row.status });
    setDialogMode('edit');
  };

  const closeDialog = () => {
    setDialogMode(null);
    setSelected(null);
    setFormError('');
  };

  const save = async (e) => {
    e.preventDefault();
    setBusy(true);
    setFormError('');
    try {
      if (dialogMode === 'create') {
        await createUser({
          fullName: values.fullName.trim(),
          email: values.email.trim(),
          password: values.password,
          ...(values.phone?.trim() ? { phone: values.phone.trim() } : {}),
          role: values.role,
          status: values.status,
        });
        toast.success('Đã tạo tài khoản nhân viên mới.');
      } else {
        const payload = {
          fullName: values.fullName.trim(),
          phone: values.phone?.trim() ? values.phone.trim() : null,
          status: values.status,
          ...(selected?.role !== 'RESIDENT' ? { role: values.role } : {}),
        };
        await updateUser(selected.id, payload);
        toast.success('Đã cập nhật tài khoản và phân quyền.');
      }
      closeDialog();
      await refresh();
    } catch (err) {
      setFormError(err.message);
      toast.error(err.message);
    } finally {
      setBusy(false);
    }
  };

  const columns = [
    {
      key: 'name',
      label: 'Nhân sự',
      render: (r) => (
        <div className="cell-main">
          <strong>{r.fullName}</strong>
          <small>{r.email}</small>
        </div>
      ),
    },
    { key: 'phone', label: 'Điện thoại', render: (r) => r.phone || '-' },
    { key: 'role', label: 'Vai trò', render: (r) => <StatusBadge status={r.role} /> },
    { key: 'status', label: 'Trạng thái', render: (r) => <StatusBadge status={r.status} /> },
    { key: 'date', label: 'Ngày tạo', render: (r) => formatDate(r.createdAt) },
    {
      key: 'actions',
      label: '',
      render: (r) => (
        <div className="row-actions">
          <button onClick={() => openEdit(r)} aria-label="Sửa tài khoản">
            <PencilSimple />
          </button>
        </div>
      ),
    },
  ];

  return (
    <div className="page-stack">
      <PageHeader
        title="Nhân viên & tài khoản"
        description="Tạo tài khoản nhân sự vận hành (Bảo vệ, Quản lý, Quản trị viên) và phân quyền. Hệ thống luôn bảo toàn ít nhất 1 ADMIN hoạt động."
        actions={
          <Button appearance="primary" icon={<Plus />} onClick={openCreate}>
            Tạo nhân viên
          </Button>
        }
      />
      <SummaryStrip items={summary} />
      <Toolbar query={query} onQuery={setQuery} placeholder="Tìm tên, email, SĐT hoặc vai trò">
        <select aria-label="Lọc theo vai trò" value={roleFilter} onChange={(e) => setRoleFilter(e.target.value)}>
          <option value="">Tất cả vai trò</option>
          <option value="ADMIN">Quản trị viên</option>
          <option value="MANAGER">Quản lý</option>
          <option value="GUARD">Bảo vệ</option>
          <option value="RESIDENT">Cư dân</option>
        </select>
      </Toolbar>
      {error && <div className="error-banner">{error}</div>}
      <section className="bezel-shell">
        <div className="bezel-core data-panel">
          <header>
            <h2>Danh sách tài khoản</h2>
            <span>{filtered.length} tài khoản</span>
          </header>
          <DataTable columns={columns} data={filtered} loading={loading} />
        </div>
      </section>
      <FormDialog
        open={Boolean(dialogMode)}
        title={dialogMode === 'create' ? 'Tạo tài khoản nhân viên' : 'Cập nhật tài khoản'}
        submitLabel={dialogMode === 'create' ? 'Tạo nhân viên' : 'Lưu thay đổi'}
        fields={
          dialogMode === 'create'
            ? createFields
            : editFields.filter((f) => f.key !== 'role' || selected?.role !== 'RESIDENT')
        }
        values={values}
        setValues={setValues}
        onSubmit={save}
        onClose={closeDialog}
        busy={busy}
        error={formError}
      />
    </div>
  );
}
