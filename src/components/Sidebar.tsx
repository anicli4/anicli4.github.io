import { FileCheck2, History, LayoutDashboard, Search, Shield, X } from 'lucide-react';
import type { AppView } from '../types/trackx.ts';

interface SidebarProps {
  activeView: AppView;
  onNavigate: (view: AppView) => void;
  historyCount: number;
  hasActiveReport: boolean;
  mobileOpen: boolean;
  onCloseMobile: () => void;
}

const NAV_ITEMS: Array<{
  id: AppView;
  label: string;
  icon: typeof LayoutDashboard;
}> = [
  { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { id: 'search', label: 'Search', icon: Search },
  { id: 'results', label: 'Results', icon: FileCheck2 },
  { id: 'history', label: 'History', icon: History },
];

export function Sidebar({
  activeView,
  onNavigate,
  historyCount,
  hasActiveReport,
  mobileOpen,
  onCloseMobile,
}: SidebarProps) {
  const navContent = (
    <div className="flex h-full flex-col bg-[#0B0B0C] px-4 py-6">
      <div className="flex items-center justify-between px-2 pb-8">
        <button
          type="button"
          onClick={() => {
            onNavigate('dashboard');
            onCloseMobile();
          }}
          className="flex items-center gap-2.5 rounded-full text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/40"
        >
          <span className="flex h-9 w-9 items-center justify-center rounded-full border border-neutral-800 bg-neutral-900 text-white">
            <Shield className="h-4 w-4" aria-hidden="true" />
          </span>
          <span className="text-lg font-bold tracking-tight text-white whitespace-nowrap">
            TrackX
          </span>
        </button>
        <button
          type="button"
          onClick={onCloseMobile}
          aria-label="Close navigation"
          className="rounded-full p-1.5 text-neutral-400 hover:bg-neutral-900 hover:text-white lg:hidden"
        >
          <X className="h-5 w-5" />
        </button>
      </div>

      <nav className="space-y-1.5" aria-label="Primary navigation">
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          const isActive = activeView === item.id;
          const isDisabled = item.id === 'results' && !hasActiveReport;

          return (
            <button
              key={item.id}
              type="button"
              onClick={() => {
                onNavigate(item.id);
                onCloseMobile();
              }}
              className={`flex w-full items-center justify-between rounded-full px-4 py-2.5 text-sm font-medium transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/40 ${
                isActive
                  ? 'bg-white text-black'
                  : 'text-neutral-400 hover:bg-neutral-900 hover:text-white'
              }`}
            >
              <span className="flex items-center gap-2.5 whitespace-nowrap">
                <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>{item.label}</span>
              </span>
              {item.id === 'history' && historyCount > 0 && (
                <span
                  className={`text-xs tabular-nums ${
                    isActive ? 'text-neutral-700' : 'text-neutral-500'
                  }`}
                >
                  {historyCount}
                </span>
              )}
              {item.id === 'results' && isDisabled && (
                <span className={isActive ? 'text-neutral-600' : 'text-neutral-700'}>—</span>
              )}
            </button>
          );
        })}
      </nav>
    </div>
  );

  return (
    <>
      <aside className="no-print hidden w-60 shrink-0 border-r border-neutral-900 lg:block">
        <div className="sticky top-0 h-screen">{navContent}</div>
      </aside>

      {mobileOpen && (
        <div className="no-print fixed inset-0 z-50 flex lg:hidden">
          <div
            className="fixed inset-0 bg-black/80 backdrop-blur-xs"
            onClick={onCloseMobile}
            aria-hidden="true"
          />
          <aside className="relative z-10 w-64 max-w-[80vw] border-r border-neutral-900 bg-[#0B0B0C]">
            {navContent}
          </aside>
        </div>
      )}
    </>
  );
}
