import {
  Building2,
  Lock,
  PencilLine,
  Plus,
  Search,
  Shield,
  Trash2,
  Unlock,
  UserCheck,
  UserLock,
  Users,
  X,
} from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { ConfirmDialog } from '../components/ConfirmDialog.tsx';
import {
  extractFriendlyError,
  formatDateTime,
  ROLE_LABELS,
  USER_STATUS_LABELS,
} from '../lib/format.ts';
import {
  createOrInviteUser,
  deleteUserAccount,
  listAllUsers,
  updateUserRoleOrStatus,
} from '../services/repository.ts';
import type { UserProfile, UserRole } from '../types.ts';

interface UsersPageProps {
  user: UserProfile;
}

function normalizeVi(s: string): string {
  return (s || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'D')
    .toLowerCase();
}

export function UsersPage({ user }: UsersPageProps) {
  const isAdmin = user.role === 'admin';
  const [users, setUsers] = useState<UserProfile[]>([]);
  const [loading, setLoading] = useState(false);
  const [search, setSearch] = useState('');
  const [roleFilter, setRoleFilter] = useState<'all' | UserRole>('all');
  const [statusFilter, setStatusFilter] = useState<'all' | 'active' | 'locked'>('all');
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [busyUid, setBusyUid] = useState<string | null>(null);

  // Dialog states
  const [lockTarget, setLockTarget] = useState<UserProfile | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<UserProfile | null>(null);
  const [deptTarget, setDeptTarget] = useState<UserProfile | null>(null);
  const [deptDraft, setDeptDraft] = useState('');
  const [savingDept, setSavingDept] = useState(false);

  const [inviteOpen, setInviteOpen] = useState(false);
  const [inviteName, setInviteName] = useState('');
  const [inviteEmail, setInviteEmail] = useState('');
  const [inviteRole, setInviteRole] = useState<UserRole>('editor');
  const [inviteDept, setInviteDept] = useState('');
  const [inviting, setInviting] = useState(false);
  const [inviteError, setInviteError] = useState('');

  const loadUsers = async () => {
    if (!isAdmin) return;
    setLoading(true);
    setError('');
    try {
      const rows = await listAllUsers();
      setUsers(rows);
    } catch (err) {
      setError(extractFriendlyError(err));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadUsers();
  }, [isAdmin]);

  const stats = useMemo(() => {
    const total = users.length;
    const admins = users.filter((u) => u.role === 'admin').length;
    const editors = users.filter((u) => u.role === 'editor').length;
    const locked = users.filter((u) => u.status === 'locked').length;
    return { total, admins, editors, locked };
  }, [users]);

  const activeAdminCount = useMemo(
    () => users.filter((u) => u.role === 'admin' && u.status === 'active').length,
    [users]
  );

  const totalAdminCount = stats.admins;

  const filtered = useMemo(() => {
    const q = normalizeVi(search.trim());
    return users.filter((u) => {
      if (roleFilter !== 'all' && u.role !== roleFilter) return false;
      if (statusFilter !== 'all' && u.status !== statusFilter) return false;
      if (!q) return true;
      return (
        normalizeVi(u.displayName || '').includes(q) ||
        normalizeVi(u.email || '').includes(q) ||
        normalizeVi(u.department || '').includes(q)
      );
    });
  }, [users, search, roleFilter, statusFilter]);

  if (!isAdmin) {
    return (
      <div className="space-y-6">
        <div className="df-glass rounded-2xl border p-6">
          <h1 className="text-2xl font-semibold tracking-tight text-slate-900 dark:text-white">
            Người dùng &amp; Phân quyền
          </h1>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-300">
            Phân hệ này chỉ dành cho Quản trị viên.
          </p>
        </div>
        <div className="df-glass max-w-xl rounded-2xl border p-6">
          <h2 className="text-sm font-semibold text-slate-900 dark:text-white">Hồ sơ của bạn</h2>
          <dl className="mt-4 space-y-2.5 text-sm">
            <div className="flex justify-between gap-4 border-b border-slate-900/10 pb-2 dark:border-white/12">
              <dt className="text-slate-600 dark:text-slate-300">Họ tên</dt>
              <dd className="font-medium text-slate-900 dark:text-white">{user.displayName}</dd>
            </div>
            <div className="flex justify-between gap-4 border-b border-slate-900/10 pb-2 dark:border-white/12">
              <dt className="text-slate-600 dark:text-slate-300">Email</dt>
              <dd className="font-mono text-xs text-slate-800 dark:text-slate-200">{user.email}</dd>
            </div>
            <div className="flex justify-between gap-4 border-b border-slate-900/10 pb-2 dark:border-white/12">
              <dt className="text-slate-600 dark:text-slate-300">Vai trò hiện tại</dt>
              <dd className="font-medium text-[#0F2942] dark:text-emerald-300">
                {ROLE_LABELS[user.role]}
              </dd>
            </div>
            <div className="flex justify-between gap-4">
              <dt className="text-slate-600 dark:text-slate-300">Trạng thái tài khoản</dt>
              <dd className="font-medium text-emerald-700 dark:text-emerald-300">
                {USER_STATUS_LABELS[user.status]}
              </dd>
            </div>
          </dl>
        </div>
      </div>
    );
  }

  const isLastAdminAccount = (u: UserProfile) => u.role === 'admin' && totalAdminCount <= 1;
  const isLastActiveAdmin = (u: UserProfile) =>
    u.role === 'admin' && u.status === 'active' && activeAdminCount <= 1;

  const handleRoleChange = async (target: UserProfile, newRole: UserRole) => {
    if (target.uid === user.uid) return;
    if (isLastActiveAdmin(target) && newRole !== 'admin') {
      setError('Không thể hạ vai trò Quản trị viên hoạt động cuối cùng.');
      return;
    }
    setBusyUid(target.uid);
    setError('');
    setNotice('');
    try {
      await updateUserRoleOrStatus({
        actor: user,
        targetUid: target.uid,
        targetEmail: target.email,
        updates: { role: newRole },
      });
      setUsers((prev) =>
        prev.map((item) => (item.uid === target.uid ? { ...item, role: newRole } : item))
      );
      await loadUsers();
      setNotice(`Đã cập nhật vai trò của ${target.email} sang ${ROLE_LABELS[newRole]}.`);
    } catch (err) {
      setError(extractFriendlyError(err));
    } finally {
      setBusyUid(null);
    }
  };

  const handleConfirmToggleLock = async () => {
    if (!lockTarget) return;
    if (lockTarget.uid === user.uid) {
      setLockTarget(null);
      return;
    }
    const nextStatus = lockTarget.status === 'active' ? 'locked' : 'active';
    if (nextStatus === 'locked' && isLastActiveAdmin(lockTarget)) {
      setError('Không thể khóa Quản trị viên hoạt động cuối cùng.');
      setLockTarget(null);
      return;
    }
    setBusyUid(lockTarget.uid);
    setError('');
    setNotice('');
    try {
      await updateUserRoleOrStatus({
        actor: user,
        targetUid: lockTarget.uid,
        targetEmail: lockTarget.email,
        updates: { status: nextStatus },
      });
      await loadUsers();
      setNotice(
        `${nextStatus === 'locked' ? 'Đã khóa' : 'Đã mở khóa'} tài khoản ${lockTarget.email}.`
      );
      setLockTarget(null);
    } catch (err) {
      setError(extractFriendlyError(err));
    } finally {
      setBusyUid(null);
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    if (deleteTarget.uid === user.uid) {
      setError('Không thể tự xóa tài khoản đang đăng nhập.');
      setDeleteTarget(null);
      return;
    }
    if (isLastAdminAccount(deleteTarget)) {
      setError('Không thể xóa Quản trị viên cuối cùng của hệ thống.');
      setDeleteTarget(null);
      return;
    }
    setBusyUid(deleteTarget.uid);
    setError('');
    setNotice('');
    try {
      await deleteUserAccount({
        actor: user,
        targetUid: deleteTarget.uid,
        targetEmail: deleteTarget.email,
      });
      await loadUsers();
      setNotice(`Đã xóa tài khoản ${deleteTarget.email} khỏi hệ thống.`);
      setDeleteTarget(null);
    } catch (err) {
      setError(extractFriendlyError(err));
    } finally {
      setBusyUid(null);
    }
  };

  const handleOpenEditDept = (target: UserProfile) => {
    setDeptTarget(target);
    setDeptDraft(target.department || '');
  };

  const handleSaveDepartment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!deptTarget) return;
    setSavingDept(true);
    setError('');
    setNotice('');
    try {
      const cleanDept = deptDraft.trim().slice(0, 100);
      await updateUserRoleOrStatus({
        actor: user,
        targetUid: deptTarget.uid,
        targetEmail: deptTarget.email,
        updates: { department: cleanDept },
      });
      await loadUsers();
      setNotice(
        `Đã cập nhật phòng ban của ${deptTarget.email} thành "${cleanDept || 'Chưa phân bổ'}".`
      );
      setDeptTarget(null);
    } catch (err) {
      setError(extractFriendlyError(err));
    } finally {
      setSavingDept(false);
    }
  };

  const handleSubmitInvite = async (e: React.FormEvent) => {
    e.preventDefault();
    setInviteError('');
    setError('');
    setNotice('');
    setInviting(true);
    try {
      const created = await createOrInviteUser({
        actor: user,
        displayName: inviteName,
        email: inviteEmail,
        role: inviteRole,
        department: inviteDept,
      });
      await loadUsers();
      setNotice(`Đã thêm tài khoản ${created.displayName} (${created.email}) vào danh sách.`);
      setInviteOpen(false);
      setInviteName('');
      setInviteEmail('');
      setInviteRole('editor');
      setInviteDept('');
    } catch (err) {
      setInviteError(extractFriendlyError(err));
    } finally {
      setInviting(false);
    }
  };

  const statCards = [
    {
      label: 'Tổng tài khoản',
      value: stats.total,
      icon: Users,
      tone: 'bg-sky-500/15 text-sky-700 dark:bg-sky-400/18 dark:text-sky-300',
    },
    {
      label: 'Quản trị viên',
      value: stats.admins,
      icon: Shield,
      tone: 'bg-emerald-500/15 text-emerald-700 dark:bg-emerald-400/18 dark:text-emerald-300',
    },
    {
      label: 'Biên tập viên',
      value: stats.editors,
      icon: UserCheck,
      tone: 'bg-indigo-500/15 text-indigo-700 dark:bg-indigo-400/18 dark:text-indigo-300',
    },
    {
      label: 'Đang bị khóa',
      value: stats.locked,
      icon: UserLock,
      tone: 'bg-rose-500/15 text-rose-700 dark:bg-rose-400/18 dark:text-rose-300',
    },
  ];

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="df-glass flex flex-wrap items-center justify-between gap-4 rounded-2xl border p-5 sm:p-6">
        <div className="flex items-center gap-3.5">
          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[#0F9D81]/18 text-[#0B735F] dark:bg-[#0F9D81]/28 dark:text-emerald-300">
            <Users className="h-6 w-6" />
          </div>
          <div>
            <h1 className="text-2xl font-semibold tracking-tight text-slate-900 dark:text-white">
              Người dùng &amp; Phân quyền
            </h1>
            <p className="mt-0.5 text-sm text-slate-600 dark:text-slate-300">
              Quản trị danh sách tài khoản, phân quyền vai trò, phòng ban và kiểm soát trạng thái truy cập.
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={() => {
            setInviteError('');
            setInviteOpen(true);
          }}
          className="inline-flex items-center gap-2 rounded-xl bg-[#0F9D81] px-4 py-2.5 text-sm font-semibold text-white shadow-[0_8px_20px_rgba(15,157,129,0.3)] transition-colors hover:bg-[#0D8A72] whitespace-nowrap"
        >
          <Plus className="h-4 w-4" />
          <span>Mời / Thêm người dùng</span>
        </button>
      </div>

      {/* 4 Quick Stat Cards */}
      <div className="grid grid-cols-2 gap-3.5 lg:grid-cols-4">
        {statCards.map((card) => {
          const Icon = card.icon;
          return (
            <div
              key={card.label}
              className="df-glass flex items-center justify-between gap-3 rounded-2xl border p-4 sm:p-5"
            >
              <div className="min-w-0">
                <div className="text-xs font-medium text-slate-600 dark:text-slate-300 truncate">
                  {card.label}
                </div>
                <div className="mt-1.5 text-2xl sm:text-3xl font-bold tabular-nums text-slate-900 dark:text-white">
                  {loading ? '—' : card.value}
                </div>
              </div>
              <div
                className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl ${card.tone}`}
              >
                <Icon className="h-5 w-5" />
              </div>
            </div>
          );
        })}
      </div>

      {/* Filter Toolbar */}
      <div className="df-glass flex flex-col gap-3 rounded-2xl border p-4 sm:flex-row sm:flex-wrap sm:items-center">
        <div className="relative flex-1 min-w-[220px]">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500 dark:text-slate-400" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Tìm theo tên, email hoặc phòng ban..."
            className="w-full rounded-xl border border-slate-900/15 bg-white/75 pl-9 pr-3 py-2 text-sm text-slate-900 placeholder:text-slate-500 focus:border-[#0F9D81] focus:outline-none dark:border-white/20 dark:bg-slate-950/45 dark:text-white dark:placeholder:text-slate-400"
          />
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <select
            aria-label="Lọc theo vai trò"
            value={roleFilter}
            onChange={(e) => setRoleFilter(e.target.value as 'all' | UserRole)}
            className="rounded-xl border border-slate-900/15 bg-white/75 px-3 py-2 text-sm text-slate-900 focus:border-[#0F9D81] focus:outline-none dark:border-white/20 dark:bg-slate-950/45 dark:text-white"
          >
            <option value="all">Vai trò: Tất cả</option>
            <option value="admin">Quản trị viên</option>
            <option value="editor">Biên tập viên</option>
            <option value="viewer">Người xem</option>
          </select>

          <select
            aria-label="Lọc theo trạng thái"
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value as 'all' | 'active' | 'locked')}
            className="rounded-xl border border-slate-900/15 bg-white/75 px-3 py-2 text-sm text-slate-900 focus:border-[#0F9D81] focus:outline-none dark:border-white/20 dark:bg-slate-950/45 dark:text-white"
          >
            <option value="all">Trạng thái: Tất cả</option>
            <option value="active">Đang hoạt động</option>
            <option value="locked">Đã khóa</option>
          </select>
        </div>
      </div>

      {error && (
        <div className="rounded-xl border border-red-300/60 bg-red-50/90 px-4 py-3 text-sm text-red-900 backdrop-blur-md dark:border-rose-400/35 dark:bg-rose-950/70 dark:text-rose-100">
          {error}
        </div>
      )}
      {notice && (
        <div className="rounded-xl border border-emerald-300/60 bg-emerald-50/90 px-4 py-3 text-sm text-emerald-900 backdrop-blur-md dark:border-emerald-400/35 dark:bg-emerald-950/70 dark:text-emerald-100">
          {notice}
        </div>
      )}

      {(() => {
        const adminRows = filtered.filter((u) => u.role === 'admin');
        const memberRows = filtered.filter((u) => u.role === 'editor' || u.role === 'viewer');
        const showAdminSection = roleFilter === 'all' || roleFilter === 'admin';
        const showMemberSection =
          roleFilter === 'all' || roleFilter === 'editor' || roleFilter === 'viewer';

        const renderTableSection = (opts: {
          title: string;
          subtitle: string;
          rows: UserProfile[];
          emptyText: string;
          accent: 'emerald' | 'sky';
          icon: typeof Shield;
        }) => {
          const Icon = opts.icon;
          const isEmerald = opts.accent === 'emerald';
          const frameCls = isEmerald
            ? 'border-emerald-500/40 dark:border-emerald-400/35'
            : 'border-sky-400/45 dark:border-sky-400/35';
          const headerBgCls = isEmerald
            ? 'bg-emerald-500/10 border-emerald-500/20 dark:bg-emerald-500/12 dark:border-emerald-400/20'
            : 'bg-sky-500/10 border-sky-400/25 dark:bg-sky-500/12 dark:border-sky-400/20';
          const iconCls = isEmerald
            ? 'bg-emerald-500/20 text-emerald-700 dark:bg-emerald-400/20 dark:text-emerald-300'
            : 'bg-sky-500/20 text-sky-700 dark:bg-sky-400/20 dark:text-sky-300';
          const badgeCls = isEmerald
            ? 'bg-emerald-600/15 text-emerald-800 border-emerald-500/30 dark:bg-emerald-400/18 dark:text-emerald-200 dark:border-emerald-400/30'
            : 'bg-sky-500/15 text-sky-800 border-sky-400/35 dark:bg-sky-400/18 dark:text-sky-200 dark:border-sky-400/30';

          return (
            <section className={`df-glass overflow-hidden rounded-2xl border-2 ${frameCls}`}>
              <div
                className={`flex flex-wrap items-center justify-between gap-3 border-b px-5 py-3.5 ${headerBgCls}`}
              >
                <div className="flex items-center gap-3 min-w-0">
                  <div
                    className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ${iconCls}`}
                  >
                    <Icon className="h-4 w-4" />
                  </div>
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <h2 className="text-sm sm:text-base font-semibold text-slate-900 dark:text-white">
                        {opts.title}
                      </h2>
                      <span
                        className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-[11px] font-semibold tabular-nums ${badgeCls}`}
                      >
                        {loading ? '—' : `${opts.rows.length} tài khoản`}
                      </span>
                    </div>
                    <p className="text-xs text-slate-600 dark:text-slate-300 truncate">
                      {opts.subtitle}
                    </p>
                  </div>
                </div>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead>
                    <tr className="border-b border-slate-900/10 bg-white/35 text-xs font-medium text-slate-700 dark:border-white/12 dark:bg-slate-950/35 dark:text-slate-300">
                      <th className="px-5 py-3">Người dùng</th>
                      <th className="px-4 py-3">Phòng ban</th>
                      <th className="px-4 py-3">Vai trò</th>
                      <th className="px-4 py-3">Trạng thái</th>
                      <th className="px-4 py-3">Cập nhật gần nhất</th>
                      <th className="px-4 py-3 text-right">Thao tác</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-900/8 dark:divide-white/10">
                    {loading ? (
                      <tr>
                        <td
                          colSpan={6}
                          className="px-5 py-8 text-center text-sm text-slate-600 dark:text-slate-300"
                        >
                          Đang tải danh sách tài khoản...
                        </td>
                      </tr>
                    ) : opts.rows.length === 0 ? (
                      <tr>
                        <td
                          colSpan={6}
                          className="px-5 py-8 text-center text-sm text-slate-600 dark:text-slate-300"
                        >
                          {opts.emptyText}
                        </td>
                      </tr>
                    ) : (
                      opts.rows.map((u) => {
                        const isSelf = u.uid === user.uid;
                        const lastAdmin = isLastAdminAccount(u);
                        const lastActiveAdmin = isLastActiveAdmin(u);
                        const lockDisabled =
                          busyUid === u.uid || isSelf || (u.status === 'active' && lastActiveAdmin);
                        const deleteDisabled = busyUid === u.uid || isSelf || lastAdmin;
                        const roleDisabled = busyUid === u.uid || isSelf || lastActiveAdmin;

                        return (
                          <tr
                            key={u.uid}
                            className="transition-colors hover:bg-slate-900/5 dark:hover:bg-white/8"
                          >
                            <td className="px-5 py-3.5">
                              <div className="font-medium text-slate-900 dark:text-white">
                                {u.displayName}
                                {isSelf && (
                                  <span className="ml-2 text-xs font-medium text-[#0D8A72] dark:text-emerald-300">
                                    (Bạn)
                                  </span>
                                )}
                              </div>
                              <div className="font-mono text-xs text-slate-600 dark:text-slate-400">
                                {u.email}
                              </div>
                            </td>
                            <td className="px-4 py-3.5 text-xs text-slate-700 dark:text-slate-300">
                              <span className="inline-flex items-center gap-1.5">
                                <Building2 className="h-3.5 w-3.5 text-slate-400 shrink-0" />
                                <span>{u.department || '—'}</span>
                              </span>
                            </td>
                            <td className="px-4 py-3.5">
                              <select
                                value={u.role}
                                disabled={roleDisabled}
                                title={
                                  isSelf
                                    ? 'Không thể tự đổi vai trò tài khoản của chính mình'
                                    : lastActiveAdmin
                                    ? 'Không thể hạ vai trò Quản trị viên cuối cùng'
                                    : undefined
                                }
                                onChange={(e) =>
                                  void handleRoleChange(u, e.target.value as UserRole)
                                }
                                className="rounded-lg border border-slate-900/15 bg-white/80 px-2.5 py-1.5 text-xs font-medium text-slate-900 disabled:cursor-not-allowed disabled:opacity-55 dark:border-white/20 dark:bg-slate-900/75 dark:text-white"
                              >
                                <option value="admin">Quản trị viên</option>
                                <option value="editor">Biên tập viên</option>
                                <option value="viewer">Người xem</option>
                              </select>
                            </td>
                            <td className="px-4 py-3.5 text-xs font-medium whitespace-nowrap">
                              <span
                                className={
                                  u.status === 'active'
                                    ? 'text-emerald-700 dark:text-emerald-300'
                                    : 'text-rose-700 dark:text-rose-300'
                                }
                              >
                                {USER_STATUS_LABELS[u.status]}
                              </span>
                            </td>
                            <td className="px-4 py-3.5 font-mono text-xs text-slate-600 dark:text-slate-400 tabular-nums whitespace-nowrap">
                              {formatDateTime(u.updatedAt)}
                            </td>
                            <td className="px-4 py-3.5 text-right">
                              <div className="inline-flex flex-wrap items-center justify-end gap-1.5">
                                <button
                                  type="button"
                                  disabled={busyUid === u.uid}
                                  onClick={() => handleOpenEditDept(u)}
                                  className="inline-flex items-center gap-1 rounded-lg border border-slate-900/15 bg-white/75 px-2.5 py-1.5 text-xs font-medium text-slate-700 whitespace-nowrap transition-colors hover:bg-slate-100 disabled:cursor-not-allowed disabled:opacity-50 dark:border-white/20 dark:bg-white/8 dark:text-slate-200 dark:hover:bg-white/15"
                                >
                                  <PencilLine className="h-3.5 w-3.5" />
                                  <span>Sửa phòng ban</span>
                                </button>

                                <button
                                  type="button"
                                  disabled={lockDisabled}
                                  title={
                                    isSelf
                                      ? 'Không thể tự khóa tài khoản đang đăng nhập'
                                      : u.status === 'active' && lastActiveAdmin
                                      ? 'Không thể khóa Quản trị viên cuối cùng'
                                      : undefined
                                  }
                                  onClick={() => setLockTarget(u)}
                                  className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1.5 text-xs font-medium whitespace-nowrap transition-colors disabled:cursor-not-allowed disabled:opacity-45 ${
                                    u.status === 'active'
                                      ? 'border-amber-300/75 bg-amber-50/75 text-amber-800 hover:bg-amber-100 dark:border-amber-400/35 dark:bg-amber-500/15 dark:text-amber-200 dark:hover:bg-amber-500/25'
                                      : 'border-emerald-300/75 bg-emerald-50/75 text-emerald-700 hover:bg-emerald-100 dark:border-emerald-400/35 dark:bg-emerald-500/15 dark:text-emerald-200 dark:hover:bg-emerald-500/25'
                                  }`}
                                >
                                  {u.status === 'active' ? (
                                    <>
                                      <Lock className="h-3.5 w-3.5" />
                                      <span>Khóa</span>
                                    </>
                                  ) : (
                                    <>
                                      <Unlock className="h-3.5 w-3.5" />
                                      <span>Mở khóa</span>
                                    </>
                                  )}
                                </button>

                                <button
                                  type="button"
                                  disabled={deleteDisabled}
                                  title={
                                    isSelf
                                      ? 'Không thể tự xóa tài khoản đang đăng nhập'
                                      : lastAdmin
                                      ? 'Không thể xóa Quản trị viên cuối cùng'
                                      : 'Xóa tài khoản khỏi hệ thống'
                                  }
                                  onClick={() => setDeleteTarget(u)}
                                  className="inline-flex items-center gap-1 rounded-lg border border-rose-300/70 bg-rose-50/75 px-2.5 py-1.5 text-xs font-medium text-rose-700 whitespace-nowrap transition-colors hover:bg-rose-100 disabled:cursor-not-allowed disabled:opacity-45 dark:border-rose-400/35 dark:bg-rose-500/12 dark:text-rose-200 dark:hover:bg-rose-500/22"
                                >
                                  <Trash2 className="h-3.5 w-3.5" />
                                  <span>Xóa</span>
                                </button>
                              </div>
                            </td>
                          </tr>
                        );
                      })
                    )}
                  </tbody>
                </table>
              </div>
            </section>
          );
        };

        return (
          <div className="space-y-5">
            {showAdminSection &&
              renderTableSection({
                title: 'Quản trị viên',
                subtitle: 'Các tài khoản có vai trò Quản trị viên, toàn quyền cấu hình và phân quyền hệ thống.',
                rows: adminRows,
                emptyText: 'Không có tài khoản Quản trị viên phù hợp với bộ lọc hiện tại.',
                accent: 'emerald',
                icon: Shield,
              })}

            {showMemberSection &&
              renderTableSection({
                title: 'Người dùng',
                subtitle: 'Các tài khoản Biên tập viên và Người xem tham gia biên soạn, rà soát đề cương.',
                rows: memberRows,
                emptyText: 'Không có tài khoản Biên tập viên / Người xem phù hợp với bộ lọc hiện tại.',
                accent: 'sky',
                icon: Users,
              })}
          </div>
        );
      })()}

      {/* Confirm Lock / Unlock */}
      <ConfirmDialog
        open={Boolean(lockTarget)}
        title={lockTarget?.status === 'active' ? 'Khóa tài khoản người dùng' : 'Mở khóa tài khoản'}
        description={
          lockTarget?.status === 'active'
            ? `Tài khoản ${lockTarget?.email} sẽ không thể truy cập hoặc chỉnh sửa đề cương sau khi bị khóa.`
            : `Khôi phục quyền truy cập cho tài khoản ${lockTarget?.email}?`
        }
        confirmLabel={lockTarget?.status === 'active' ? 'Khóa tài khoản' : 'Mở khóa'}
        destructive={lockTarget?.status === 'active'}
        busy={Boolean(lockTarget && busyUid === lockTarget.uid)}
        onConfirm={() => void handleConfirmToggleLock()}
        onCancel={() => setLockTarget(null)}
      />

      {/* Confirm Delete */}
      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Xóa tài khoản người dùng?"
        description={`Tài khoản "${deleteTarget?.displayName ?? ''}" (${deleteTarget?.email ?? ''}) sẽ bị xóa hẳn khỏi danh sách người dùng và cơ sở dữ liệu. Hành động này không thể hoàn tác.`}
        confirmLabel="Xóa hẳn tài khoản"
        destructive
        busy={Boolean(deleteTarget && busyUid === deleteTarget.uid)}
        onConfirm={() => void handleConfirmDelete()}
        onCancel={() => setDeleteTarget(null)}
      />

      {/* Edit Department Modal */}
      {deptTarget && (
        <div
          className="fixed inset-0 z-[80] flex items-center justify-center bg-slate-950/55 p-4 backdrop-blur-sm"
          role="dialog"
          aria-modal="true"
          aria-labelledby="edit-dept-title"
          onClick={() => !savingDept && setDeptTarget(null)}
        >
          <form
            onSubmit={(e) => void handleSaveDepartment(e)}
            onClick={(e) => e.stopPropagation()}
            className="df-glass w-full max-w-md rounded-2xl border shadow-2xl"
          >
            <div className="flex items-center justify-between gap-3 border-b border-slate-900/10 px-5 py-4 dark:border-white/12">
              <h3
                id="edit-dept-title"
                className="text-base font-semibold text-slate-900 dark:text-white"
              >
                Sửa phòng ban
              </h3>
              <button
                type="button"
                disabled={savingDept}
                onClick={() => setDeptTarget(null)}
                className="rounded-lg p-1 text-slate-500 hover:bg-slate-900/8 dark:text-slate-400 dark:hover:bg-white/10"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="space-y-3 px-5 py-4">
              <div className="text-xs text-slate-600 dark:text-slate-300">
                Tài khoản:{' '}
                <strong className="text-slate-900 dark:text-white">
                  {deptTarget.displayName}
                </strong>{' '}
                ({deptTarget.email})
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-200">
                  Tên phòng ban / đơn vị
                </label>
                <input
                  type="text"
                  maxLength={100}
                  value={deptDraft}
                  onChange={(e) => setDeptDraft(e.target.value)}
                  placeholder="VD: Phòng Đào tạo, Khoa Công nghệ thông tin..."
                  autoFocus
                  className="w-full rounded-xl border border-slate-900/15 bg-white/80 px-3 py-2 text-sm text-slate-900 focus:border-[#0F9D81] focus:outline-none dark:border-white/20 dark:bg-slate-950/50 dark:text-white"
                />
              </div>
            </div>
            <div className="flex items-center justify-end gap-2 border-t border-slate-900/10 bg-white/35 px-5 py-3 rounded-b-2xl dark:border-white/12 dark:bg-slate-950/30">
              <button
                type="button"
                disabled={savingDept}
                onClick={() => setDeptTarget(null)}
                className="rounded-lg border border-slate-300/80 bg-white/70 px-4 py-2 text-sm font-medium text-slate-800 hover:bg-white dark:border-white/20 dark:bg-white/8 dark:text-slate-100"
              >
                Hủy
              </button>
              <button
                type="submit"
                disabled={savingDept}
                className="rounded-lg bg-[#0F9D81] px-4 py-2 text-sm font-medium text-white hover:bg-[#0D8A72] disabled:opacity-60"
              >
                {savingDept ? 'Đang lưu...' : 'Lưu phòng ban'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Invite / Add User Modal */}
      {inviteOpen && (
        <div
          className="fixed inset-0 z-[80] flex items-center justify-center bg-slate-950/55 p-4 backdrop-blur-sm"
          role="dialog"
          aria-modal="true"
          aria-labelledby="invite-user-title"
          onClick={() => !inviting && setInviteOpen(false)}
        >
          <form
            onSubmit={(e) => void handleSubmitInvite(e)}
            onClick={(e) => e.stopPropagation()}
            className="df-glass w-full max-w-lg rounded-2xl border shadow-2xl"
          >
            <div className="flex items-center justify-between gap-3 border-b border-slate-900/10 px-5 py-4 dark:border-white/12">
              <h3
                id="invite-user-title"
                className="text-base font-semibold text-slate-900 dark:text-white"
              >
                Mời / Thêm người dùng mới
              </h3>
              <button
                type="button"
                disabled={inviting}
                onClick={() => setInviteOpen(false)}
                className="rounded-lg p-1 text-slate-500 hover:bg-slate-900/8 dark:text-slate-400 dark:hover:bg-white/10"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="space-y-3.5 px-5 py-4">
              {inviteError && (
                <div className="rounded-lg border border-red-300/60 bg-red-50/90 px-3 py-2 text-xs text-red-800 dark:border-rose-400/35 dark:bg-rose-950/70 dark:text-rose-100">
                  {inviteError}
                </div>
              )}
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-200">
                  Họ và tên
                </label>
                <input
                  type="text"
                  required
                  maxLength={120}
                  value={inviteName}
                  onChange={(e) => setInviteName(e.target.value)}
                  placeholder="VD: Nguyễn Minh Anh"
                  className="w-full rounded-xl border border-slate-900/15 bg-white/80 px-3 py-2 text-sm text-slate-900 focus:border-[#0F9D81] focus:outline-none dark:border-white/20 dark:bg-slate-950/50 dark:text-white"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-200">
                  Email công vụ
                </label>
                <input
                  type="email"
                  required
                  maxLength={200}
                  value={inviteEmail}
                  onChange={(e) => setInviteEmail(e.target.value)}
                  placeholder="VD: minhanh@vanlanguni.edu.vn"
                  className="w-full rounded-xl border border-slate-900/15 bg-white/80 px-3 py-2 text-sm text-slate-900 focus:border-[#0F9D81] focus:outline-none dark:border-white/20 dark:bg-slate-950/50 dark:text-white"
                />
              </div>
              <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-200">
                    Vai trò
                  </label>
                  <select
                    value={inviteRole}
                    onChange={(e) => setInviteRole(e.target.value as UserRole)}
                    className="w-full rounded-xl border border-slate-900/15 bg-white/80 px-3 py-2 text-sm text-slate-900 focus:border-[#0F9D81] focus:outline-none dark:border-white/20 dark:bg-slate-950/50 dark:text-white"
                  >
                    <option value="admin">Quản trị viên</option>
                    <option value="editor">Biên tập viên</option>
                    <option value="viewer">Người xem</option>
                  </select>
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-200">
                    Phòng ban
                  </label>
                  <input
                    type="text"
                    maxLength={100}
                    value={inviteDept}
                    onChange={(e) => setInviteDept(e.target.value)}
                    placeholder="VD: Phòng Đào tạo"
                    className="w-full rounded-xl border border-slate-900/15 bg-white/80 px-3 py-2 text-sm text-slate-900 focus:border-[#0F9D81] focus:outline-none dark:border-white/20 dark:bg-slate-950/50 dark:text-white"
                  />
                </div>
              </div>
            </div>
            <div className="flex items-center justify-end gap-2 border-t border-slate-900/10 bg-white/35 px-5 py-3 rounded-b-2xl dark:border-white/12 dark:bg-slate-950/30">
              <button
                type="button"
                disabled={inviting}
                onClick={() => setInviteOpen(false)}
                className="rounded-lg border border-slate-300/80 bg-white/70 px-4 py-2 text-sm font-medium text-slate-800 hover:bg-white dark:border-white/20 dark:bg-white/8 dark:text-slate-100"
              >
                Hủy
              </button>
              <button
                type="submit"
                disabled={inviting}
                className="rounded-lg bg-[#0F9D81] px-4 py-2 text-sm font-medium text-white hover:bg-[#0D8A72] disabled:opacity-60"
              >
                {inviting ? 'Đang thêm...' : 'Thêm người dùng'}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
