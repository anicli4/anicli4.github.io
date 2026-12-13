import { Menu, Plus } from 'lucide-react';
import type { AppView } from '../types/trackx.ts';

interface TopBarProps {
  activeView: AppView;
  onNewCheck: () => void;
  onOpenMobileMenu: () => void;
}

const VIEW_TITLES: Record<AppView, string> = {
  dashboard: 'Dashboard',
  search: 'Search',
  results: 'Results',
  history: 'History',
};

export function TopBar({ activeView, onNewCheck, onOpenMobileMenu }: TopBarProps) {
  return (
    <header className="no-print sticky top-0 z-30 flex items-center justify-between gap-8 border-b border-neutral-900 bg-[#050505]/95 px-6 py-3.5 backdrop-blur-sm">
      <div className="flex items-center gap-3 min-w-0">
        <button
          type="button"
          onClick={onOpenMobileMenu}
          aria-label="Open navigation"
          className="rounded-full border border-neutral-800 p-2 text-neutral-300 hover:bg-neutral-900 hover:text-white lg:hidden"
        >
          <Menu className="h-4 w-4" />
        </button>
        <div className="flex items-center gap-2 text-sm min-w-0">
          <span className="font-medium text-neutral-500 whitespace-nowrap">TrackX</span>
          <span className="text-neutral-700" aria-hidden="true">
            /
          </span>
          <span className="font-semibold text-white truncate">{VIEW_TITLES[activeView]}</span>
        </div>
      </div>

      <div className="shrink-0">
        <button
          type="button"
          onClick={onNewCheck}
          className="inline-flex items-center gap-2 rounded-full bg-white px-4 py-2 text-sm font-medium text-black transition-colors duration-150 hover:bg-neutral-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/40 whitespace-nowrap shrink-0"
        >
          <Plus className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span>New Check</span>
        </button>
      </div>
    </header>
  );
}
