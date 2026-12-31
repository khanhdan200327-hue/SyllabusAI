import { Component, type ErrorInfo, type ReactNode } from 'react';

interface State {
  hasError: boolean;
  message: string;
  isReloading: boolean;
}

const CHUNK_RELOAD_FLAG = 'chunk_reload_once';

function isDynamicImportError(message: string): boolean {
  const m = message || '';
  return (
    m.includes('Failed to fetch dynamically imported module') ||
    m.includes('Importing a module script failed')
  );
}

export class ErrorBoundary extends Component<{ children: ReactNode }, State> {
  state: State = { hasError: false, message: '', isReloading: false };
  private clearFlagTimer: number | null = null;

  static getDerivedStateFromError(error: unknown): State {
    const message =
      error instanceof Error && error.message
        ? error.message
        : typeof error === 'string' && error
          ? error
          : 'Đã xảy ra lỗi hiển thị không mong muốn.';

    if (isDynamicImportError(message)) {
      try {
        if (window.sessionStorage.getItem(CHUNK_RELOAD_FLAG) !== '1') {
          window.sessionStorage.setItem(CHUNK_RELOAD_FLAG, '1');
          return {
            hasError: true,
            message,
            isReloading: true,
          };
        }
      } catch {
        // Bỏ qua nếu trình duyệt chặn sessionStorage
      }
    }

    return {
      hasError: true,
      message,
      isReloading: false,
    };
  }

  componentDidMount() {
    this.clearFlagTimer = window.setTimeout(() => {
      try {
        if (!this.state.hasError) {
          window.sessionStorage.removeItem(CHUNK_RELOAD_FLAG);
        }
      } catch {
        // ignore
      }
    }, 5000);
  }

  componentWillUnmount() {
    if (this.clearFlagTimer !== null) {
      window.clearTimeout(this.clearFlagTimer);
      this.clearFlagTimer = null;
    }
  }

  componentDidCatch(error: unknown, info: ErrorInfo) {
    console.error('UI ErrorBoundary caught:', error, info.componentStack);
    const msg =
      error instanceof Error && error.message
        ? error.message
        : typeof error === 'string'
          ? error
          : '';
    if (this.state.isReloading && isDynamicImportError(msg)) {
      window.location.reload();
    }
  }

  private handleReload = () => {
    try {
      window.sessionStorage.removeItem(CHUNK_RELOAD_FLAG);
    } catch {
      // ignore
    }
    window.location.reload();
  };

  private handleClearLocalStorage = () => {
    try {
      window.sessionStorage.removeItem(CHUNK_RELOAD_FLAG);
      window.localStorage.clear();
    } catch {
      // Bỏ qua nếu trình duyệt hạn chế truy cập localStorage
    }
    window.location.reload();
  };

  render() {
    if (!this.state.hasError) return this.props.children;
    if (this.state.isReloading) {
      return (
        <div className="flex min-h-screen items-center justify-center bg-[#05080d] p-6 text-slate-200">
          <p className="text-sm font-medium">Đang cập nhật phiên bản mới, vui lòng chờ giây lát...</p>
        </div>
      );
    }
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#05080d] p-6 text-slate-100">
        <div className="w-full max-w-lg rounded-2xl border border-white/15 bg-slate-950/90 p-6 shadow-[0_20px_50px_rgba(0,0,0,0.65)]">
          <h2 className="text-lg font-semibold text-white">
            Không thể hiển thị màn hình
          </h2>
          <p className="mt-2 text-xs text-slate-400">
            Ứng dụng gặp sự cố trong quá trình khởi chạy hoặc kết xuất giao diện:
          </p>
          <div className="mt-3 rounded-xl border border-red-400/30 bg-red-950/40 px-3.5 py-2.5 font-mono text-xs break-words text-red-200">
            {this.state.message}
          </div>
          <div className="mt-5 flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={this.handleReload}
              className="rounded-lg bg-[#0F9D81] px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-[#0d886f]"
            >
              Tải lại
            </button>
            <button
              type="button"
              onClick={this.handleClearLocalStorage}
              className="rounded-lg border border-white/20 bg-white/8 px-4 py-2 text-sm font-medium text-slate-100 transition-colors hover:bg-white/16"
            >
              Xóa localStorage
            </button>
          </div>
        </div>
      </div>
    );
  }
}
