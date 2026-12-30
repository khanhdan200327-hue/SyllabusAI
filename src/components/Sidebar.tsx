import {
  CheckSquare,
  Cpu,
  FilePlus2,
  FileText,
  History,
  Image as ImageIcon,
  LayoutDashboard,
  Layers,
  LogOut,
  Menu,
  PenSquare,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import { ROLE_LABELS } from '../lib/format.ts';
import type { UserProfile } from '../types.ts';
import { DefaultVanLangCrest } from './hero/UniversityBadge.tsx';

export type NavTab =
  | 'overview'
  | 'documents'
  | 'create'
  | 'editor'
  | 'review'
  | 'audit'
  | 'templates'
  | 'covers'
  | 'llm'
  | 'profile';

interface SidebarProps {
  activeTab: NavTab;
  user: UserProfile;
  logoUrl?: string | null;
  avatarUrl?: string | null;
  isOpen?: boolean;
  onSelect: (tab: NavTab) => void;
  onSignOut: () => void;
  onCloseSidebar?: () => void;
}

const NAV_ITEMS: Array<{
  id: NavTab;
  label: string;
  icon: typeof LayoutDashboard;
}> = [
  { id: 'overview', label: 'Tổng quan', icon: LayoutDashboard },
  { id: 'documents', label: 'Quản lý Đề cương', icon: FileText },
  { id: 'create', label: 'Tạo Đề cương mới', icon: FilePlus2 },
  { id: 'editor', label: 'Trình soạn thảo', icon: PenSquare },
  { id: 'review', label: 'Kiểm duyệt & Duyệt', icon: CheckSquare },
  { id: 'audit', label: 'Lịch sử Phiên bản', icon: History },
  { id: 'templates', label: 'Quản lý Biểu mẫu', icon: Layers },
  { id: 'covers', label: 'Quản lý Ảnh bìa', icon: ImageIcon },
  { id: 'llm', label: 'Cấu hình Hệ thống', icon: Cpu },
];

export function Sidebar({
  activeTab,
  user,
  logoUrl,
  avatarUrl,
  isOpen = true,
  onSelect,
  onSignOut,
  onCloseSidebar,
}: SidebarProps) {
  const [imgFailed, setImgFailed] = useState(false);
  const [avatarFailed, setAvatarFailed] = useState(false);

  useEffect(() => {
    setImgFailed(false);
  }, [logoUrl]);

  useEffect(() => {
    setAvatarFailed(false);
  }, [avatarUrl]);

  const initials = (user.displayName || user.email || 'U')
    .trim()
    .split(/\s+/)
    .slice(-2)
    .map((part) => part.charAt(0).toUpperCase())
    .join('');

  return (
    <aside
      aria-hidden={!isOpen}
      className={`fixed inset-y-0 left-0 z-30 flex w-64 flex-col border-r border-white/60 bg-white/68 text-slate-900 shadow-[0_0_40px_rgba(15,23,42,0.16)] backdrop-blur-xl transition-transform duration-200 ease-out dark:border-white/14 dark:bg-slate-950/60 dark:text-slate-100 dark:shadow-[0_0_48px_rgba(0,0,0,0.42)] select-none ${
        isOpen ? 'translate-x-0' : '-translate-x-full pointer-events-none'
      }`}
    >
      {/* Brand lockup with Van Lang emblem & hide button */}
      <div className="flex h-16 shrink-0 items-center justify-between gap-2 border-b border-slate-900/10 px-4 dark:border-white/10">
        <div className="flex min-w-0 items-center gap-2.5">
          <div className="flex h-8 w-8 shrink-0 items-center justify-center">
            {logoUrl && !imgFailed ? (
              <img
                src={logoUrl}
                alt="Logo thương hiệu"
                referrerPolicy="no-referrer"
                onError={() => setImgFailed(true)}
                className="h-full w-full object-contain drop-shadow-[0_2px_6px_rgba(0,0,0,0.3)]"
              />
            ) : (
              <DefaultVanLangCrest className="h-8 w-8 shrink-0" />
            )}
          </div>
          <div className="min-w-0 leading-tight">
            <div className="truncate font-display text-[15px] font-bold tracking-tight text-slate-900 dark:text-white">
              DocuFlow Enterprise
            </div>
            <div className="truncate text-[10.5px] text-slate-600 dark:text-white/65">
              Đại học Văn Lang
            </div>
          </div>
        </div>

        {onCloseSidebar && (
          <button
            type="button"
            onClick={onCloseSidebar}
            title="Ẩn thanh menu (Ctrl+B)"
            aria-label="Ẩn thanh menu"
            className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-slate-900/12 bg-white/50 text-slate-600 transition-colors hover:bg-slate-900/8 hover:text-slate-900 dark:border-white/15 dark:bg-white/8 dark:text-slate-300 dark:hover:bg-white/14 dark:hover:text-white"
          >
            <Menu className="h-4 w-4" />
          </button>
        )}
      </div>

      {/* Navigation items */}
      <nav
        className="flex-1 overflow-y-auto px-3 py-3 space-y-0.5"
        aria-label="Điều hướng chính"
      >
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          const isActive = activeTab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => onSelect(item.id)}
              aria-current={isActive ? 'page' : undefined}
              className={`flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-[13.5px] font-medium transition-colors duration-150 whitespace-nowrap ${
                isActive
                  ? 'bg-[#0F9D81] text-white shadow-[0_8px_20px_rgba(15,157,129,0.34)]'
                  : 'text-slate-700 hover:bg-slate-900/8 hover:text-slate-950 dark:text-slate-200/85 dark:hover:bg-white/10 dark:hover:text-white'
              }`}
            >
              <Icon
                className={`h-4 w-4 shrink-0 ${
                  isActive ? 'text-white' : 'text-slate-500 dark:text-slate-300/80'
                }`}
              />
              <span className="truncate">{item.label}</span>
            </button>
          );
        })}
      </nav>

      {/* Bottom user account footer */}
      <div className="shrink-0 border-t border-slate-900/10 bg-white/30 p-3.5 space-y-2.5 dark:border-white/12 dark:bg-slate-950/30">
        <button
          type="button"
          onClick={() => onSelect('profile')}
          title="Mở trang Thông tin cá nhân"
          aria-current={activeTab === 'profile' ? 'page' : undefined}
          className={`flex w-full items-center gap-2.5 rounded-xl p-1.5 text-left transition-colors ${
            activeTab === 'profile'
              ? 'bg-[#0F9D81]/18 ring-1 ring-[#0F9D81]/45 dark:bg-[#0F9D81]/24 dark:ring-emerald-300/40'
              : 'hover:bg-slate-900/6 dark:hover:bg-white/10'
          }`}
        >
          <div className="flex h-9 w-9 shrink-0 items-center justify-center overflow-hidden rounded-full border border-slate-900/15 bg-[#0F9D81]/18 text-xs font-semibold text-[#0B735F] dark:border-white/20 dark:bg-[#0F9D81]/28 dark:text-emerald-200">
            {avatarUrl && !avatarFailed ? (
              <img
                src={avatarUrl}
                alt={user.displayName}
                onError={() => setAvatarFailed(true)}
                className="h-full w-full object-cover"
              />
            ) : (
              <span>{initials || 'U'}</span>
            )}
          </div>
          <div className="min-w-0 flex-1 leading-snug">
            <div className="truncate text-[13px] font-semibold text-slate-900 dark:text-white">
              {user.displayName}
            </div>
            <div className="truncate text-[11px] text-slate-600 dark:text-slate-300">
              {user.email}
            </div>
            <div className="mt-0.5 truncate text-[10.5px] font-medium text-[#0D8A72] dark:text-emerald-300/90">
              {ROLE_LABELS[user.role]}
            </div>
          </div>
        </button>
        <button
          type="button"
          onClick={onSignOut}
          className="flex w-full items-center justify-center gap-2 rounded-lg border border-slate-900/15 bg-white/60 px-3 py-2 text-xs font-medium text-slate-800 transition-colors hover:bg-white/90 dark:border-white/20 dark:bg-white/8 dark:text-slate-100 dark:hover:bg-white/16"
        >
          <LogOut className="h-3.5 w-3.5" />
          Đăng xuất
        </button>
      </div>
    </aside>
  );
}
