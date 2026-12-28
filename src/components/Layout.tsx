import type { ReactNode } from 'react';
import {
  LayoutDashboard,
  NotebookPen,
  ReceiptIndianRupee,
  CalendarRange,
  BarChart3,
  Settings,
  Plus,
  BookOpen,
} from 'lucide-react';
import type { AppPage } from '../types';
import { useLedger } from '../context/LedgerContext';

interface NavItem {
  id: AppPage;
  label: string;
  mobileLabel: string;
  icon: typeof LayoutDashboard;
}

const NAV_ITEMS: NavItem[] = [
  { id: 'dashboard', label: 'Dashboard', mobileLabel: 'Home', icon: LayoutDashboard },
  { id: 'records', label: 'Daily Records', mobileLabel: 'Records', icon: NotebookPen },
  { id: 'expenses', label: 'Expenses', mobileLabel: 'Expenses', icon: ReceiptIndianRupee },
  { id: 'events', label: 'Festivals & Seasons', mobileLabel: 'Events', icon: CalendarRange },
  { id: 'analytics', label: 'Analytics', mobileLabel: 'Analytics', icon: BarChart3 },
  { id: 'settings', label: 'Settings', mobileLabel: 'Settings', icon: Settings },
];

const PAGE_TITLES: Record<AppPage, string> = {
  dashboard: 'Dashboard',
  records: 'Daily Records',
  expenses: 'Expenses',
  events: 'Festivals & Seasons',
  analytics: 'Analytics & Reports',
  settings: 'Settings & Backup',
};

interface LayoutProps {
  activePage: AppPage;
  onNavigate: (page: AppPage) => void;
  onQuickAddRecord: () => void;
  children: ReactNode;
}

export function Layout({
  activePage,
  onNavigate,
  onQuickAddRecord,
  children,
}: LayoutProps) {
  const { profile, user } = useLedger();

  const shopName = profile?.shopName || 'My Retail Shop';
  const ownerName = profile?.ownerName || user?.displayName || 'Shop Owner';

  return (
    <div className="min-h-screen bg-canvas flex">
      {/* Desktop sidebar */}
      <aside className="hidden lg:flex lg:flex-col lg:w-64 lg:fixed lg:inset-y-0 bg-surface border-r border-line z-30">
        <div className="h-16 px-6 flex items-center gap-2.5 border-b border-line shrink-0">
          <BookOpen className="w-5 h-5 text-brand shrink-0" />
          <span className="font-display text-lg font-bold tracking-tight text-ink whitespace-nowrap">
            ShopLedger
          </span>
        </div>

        <nav className="flex-1 px-3 py-5 space-y-1 overflow-y-auto" aria-label="Main navigation">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = activePage === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onNavigate(item.id)}
                className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors whitespace-nowrap cursor-pointer ${
                  active
                    ? 'bg-brand-soft/60 text-brand-ink font-semibold'
                    : 'text-muted hover:text-ink hover:bg-slate-100'
                }`}
              >
                <Icon className={`w-[18px] h-[18px] shrink-0 ${active ? 'text-brand' : 'text-subtle'}`} />
                <span className="truncate">{item.label}</span>
              </button>
            );
          })}
        </nav>

        <div className="p-4 border-t border-line shrink-0">
          <button
            type="button"
            onClick={() => onNavigate('settings')}
            className="w-full text-left px-3 py-2 rounded-lg hover:bg-slate-50 transition-colors cursor-pointer"
          >
            <p className="text-sm font-semibold text-ink truncate">{shopName}</p>
            <p className="text-xs text-subtle truncate">{ownerName}</p>
          </button>
        </div>
      </aside>

      {/* Main area */}
      <div className="flex-1 lg:pl-64 flex flex-col min-w-0">
        {/* Top bar (56px mobile, 64px desktop) */}
        <header className="sticky top-0 z-20 h-14 lg:h-16 bg-surface/95 backdrop-blur-sm border-b border-line px-4 sm:px-6 lg:px-8 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <BookOpen className="w-5 h-5 text-brand lg:hidden shrink-0" />
            <h1 className="text-base sm:text-lg font-bold text-ink truncate whitespace-nowrap">
              {PAGE_TITLES[activePage]}
            </h1>
          </div>

          <div className="flex items-center gap-2 sm:gap-3 shrink-0">
            <button
              type="button"
              onClick={() => onNavigate('settings')}
              className="lg:hidden p-2 rounded-lg text-muted hover:text-ink hover:bg-slate-100 transition-colors"
              aria-label="Open Settings"
            >
              <Settings className="w-5 h-5" />
            </button>
            <button
              type="button"
              onClick={onQuickAddRecord}
              className="inline-flex items-center gap-1.5 px-3.5 sm:px-4 py-2 rounded-lg bg-brand text-white text-sm font-semibold hover:bg-brand-hover transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Plus className="w-4 h-4 shrink-0" />
              <span className="hidden sm:inline">Add Daily Record</span>
              <span className="sm:hidden">Add Day</span>
            </button>
          </div>
        </header>

        {/* Scrollable content */}
        <main className="flex-1 w-full max-w-[1200px] mx-auto px-4 sm:px-6 lg:px-8 py-6 pb-24 lg:pb-10">
          {children}
        </main>
      </div>

      {/* Mobile bottom nav (60px height; total mobile sticky = 116px, compact & thumb-friendly) */}
      <nav
        className="lg:hidden fixed bottom-0 inset-x-0 z-30 h-[60px] bg-surface border-t border-line grid grid-cols-5"
        aria-label="Mobile navigation"
      >
        {NAV_ITEMS.filter((i) => i.id !== 'settings').map((item) => {
          const Icon = item.icon;
          const active = activePage === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => onNavigate(item.id)}
              className={`flex flex-col items-center justify-center gap-0.5 text-[11px] font-medium transition-colors cursor-pointer ${
                active ? 'text-brand font-semibold' : 'text-subtle'
              }`}
            >
              <Icon className="w-5 h-5" />
              <span className="whitespace-nowrap">{item.mobileLabel}</span>
            </button>
          );
        })}
      </nav>
    </div>
  );
}
