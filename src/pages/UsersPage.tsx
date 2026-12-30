import { Lock, Search, Unlock } from 'lucide-react';
import { useEffect, useState } from 'react';
import { ConfirmDialog } from '../components/ConfirmDialog.tsx';
import {
  extractFriendlyError,
  formatDateTime,
  ROLE_LABELS,
  USER_STATUS_LABELS,
} from '../lib/format.ts';
import { listAllUsers, updateUserRoleOrStatus } from '../services/repository.ts';
import type { UserProfile, UserRole } from '../types.ts';

interface UsersPageProps {
  user: UserProfile;
}

export function UsersPage({ user }: UsersPageProps) {
  const isAdmin = user.role === 'admin';
  const [users, setUsers] = useState<UserProfile[]>([]);
  const [loading, setLoading] = useState(false);
  const [search, setSearch] = useState('');
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [busyUid, setBusyUid] = useState<string | null>(null);
  const [lockTarget, setLockTarget] = useState<UserProfile | null>(null);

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

  if (!isAdmin) {
    return (
      <div className="space-y-6">
        <div className="df-glass rounded-2xl border p-6">
          <h1 className="text-2xl font-semibold tracking-tight text-slate-900 dark:text-white">
            Quản lý người dùng &amp; Phân quyền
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
              <dd className="font-medium text-[#0F2942] dark:text-emerald-300">{ROLE_LABELS[user.role]}</dd>
            </div>
            <div className="flex justify-between gap-4">
              <dt className="text-slate-600 dark:text-slate-300">Trạng thái tài khoản</dt>
              <dd className="font-medium text-emerald-700 dark:text-emerald-300">{USER_STATUS_LABELS[user.status]}</dd>
            </div>
          </dl>
        </div>
      </div>
    );
  }

  const handleRoleChange = async (target: UserProfile, newRole: UserRole) => {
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
    const nextStatus = lockTarget.status === 'active' ? 'locked' : 'active';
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

  const filtered = users.filter((u) => {
    const q = search.trim().toLowerCase();
    if (!q) return true;
    return (
      (u.displayName || '').toLowerCase().includes(q) ||
      (u.email || '').toLowerCase().includes(q) ||
      (u.department || '').toLowerCase().includes(q)
    );
  });

  return (
    <div className="space-y-5">
      <div className="df-glass flex flex-wrap items-end justify-between gap-4 rounded-2xl border p-5 sm:p-6">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-slate-900 dark:text-white">
            Người dùng &amp; Phân quyền
          </h1>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-300">
            Gán vai trò Quản trị viên, Biên tập viên hoặc Người xem và khóa / mở khóa quyền truy cập hệ thống.
          </p>
        </div>
        <div className="relative w-full sm:w-72">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500 dark:text-slate-400" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Tìm tên, email hoặc phòng ban..."
            className="w-full rounded-xl border border-slate-900/15 bg-white/70 pl-9 pr-3 py-2 text-sm text-slate-900 placeholder:text-slate-500 focus:border-[#0F9D81] focus:outline-none dark:border-white/20 dark:bg-slate-950/45 dark:text-white dark:placeholder:text-slate-400"
          />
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

      <div className="df-glass overflow-x-auto rounded-2xl border">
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
                <td colSpan={6} className="px-5 py-8 text-center text-sm text-slate-600 dark:text-slate-300">
                  Đang tải danh sách tài khoản...
                </td>
              </tr>
            ) : filtered.length === 0 ? (
              <tr>
                <td colSpan={6} className="px-5 py-8 text-center text-sm text-slate-600 dark:text-slate-300">
                  Không tìm thấy người dùng phù hợp.
                </td>
              </tr>
            ) : (
              filtered.map((u) => {
                const isSelf = u.uid === user.uid;
                return (
                  <tr
                    key={u.uid}
                    className="transition-colors hover:bg-slate-900/5 dark:hover:bg-white/8"
                  >
                    <td className="px-5 py-3.5">
                      <div className="font-medium text-slate-900 dark:text-white">
                        {u.displayName}
                        {isSelf && (
                          <span className="ml-2 text-xs font-normal text-slate-500 dark:text-slate-400">
                            (Bạn)
                          </span>
                        )}
                      </div>
                      <div className="font-mono text-xs text-slate-600 dark:text-slate-400">
                        {u.email}
                      </div>
                    </td>
                    <td className="px-4 py-3.5 text-xs text-slate-700 dark:text-slate-300">
                      {u.department || '—'}
                    </td>
                    <td className="px-4 py-3.5">
                      <select
                        value={u.role}
                        disabled={busyUid === u.uid || isSelf}
                        onChange={(e) => handleRoleChange(u, e.target.value as UserRole)}
                        className="rounded-lg border border-slate-900/15 bg-white/80 px-2.5 py-1.5 text-xs font-medium text-slate-900 disabled:opacity-60 dark:border-white/20 dark:bg-slate-900/75 dark:text-white"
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
                      {!isSelf && (
                        <button
                          type="button"
                          disabled={busyUid === u.uid}
                          onClick={() => setLockTarget(u)}
                          className={`inline-flex items-center gap-1 rounded-lg border px-3 py-1.5 text-xs font-medium whitespace-nowrap transition-colors ${
                            u.status === 'active'
                              ? 'border-rose-300/70 bg-rose-50/70 text-rose-700 hover:bg-rose-100 dark:border-rose-400/35 dark:bg-rose-500/15 dark:text-rose-200 dark:hover:bg-rose-500/25'
                              : 'border-emerald-300/70 bg-emerald-50/70 text-emerald-700 hover:bg-emerald-100 dark:border-emerald-400/35 dark:bg-emerald-500/15 dark:text-emerald-200 dark:hover:bg-emerald-500/25'
                          }`}
                        >
                          {u.status === 'active' ? (
                            <>
                              <Lock className="h-3.5 w-3.5" /> Khóa
                            </>
                          ) : (
                            <>
                              <Unlock className="h-3.5 w-3.5" /> Mở khóa
                            </>
                          )}
                        </button>
                      )}
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>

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
        onConfirm={handleConfirmToggleLock}
        onCancel={() => setLockTarget(null)}
      />
    </div>
  );
}
