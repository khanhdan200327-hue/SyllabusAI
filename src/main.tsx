import { Suspense, lazy } from 'react';
import { createRoot } from 'react-dom/client';
import { ErrorBoundary } from './components/ErrorBoundary.tsx';
import './index.css';

const App = lazy(() => import('./App.tsx'));

(window as unknown as { __DOCUFLOW_MOUNTED__?: boolean }).__DOCUFLOW_MOUNTED__ = true;

const rootEl = document.getElementById('root');
if (rootEl) {
  createRoot(rootEl).render(
    <ErrorBoundary>
      <Suspense
        fallback={
          <div className="flex min-h-screen items-center justify-center bg-[#05080d] text-white">
            <div className="rounded-2xl border border-white/15 bg-slate-950/70 px-5 py-3.5 text-sm font-medium">
              Đang tải dữ liệu DocuFlow Enterprise...
            </div>
          </div>
        }
      >
        <App />
      </Suspense>
    </ErrorBoundary>
  );
}
