import { useMemo, useState } from 'react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
} from 'recharts';
import { ArrowRight, Plus, CalendarRange, AlertTriangle, Database } from 'lucide-react';
import { useLedger } from '../context/LedgerContext';
import type { AppPage } from '../types';
import { buildDailyTrends, computeSummary } from '../utils/calculations';
import {
  formatCompactINR,
  formatDateDayMonth,
  formatDateShort,
  formatINR,
  formatMonthLabel,
  getDayTypeLabel,
  getEventTypeLabel,
  getMonthBounds,
  getMonthKey,
  getTodayDateKey,
} from '../utils/format';

interface DashboardProps {
  onNavigate: (page: AppPage) => void;
  onOpenRecordModal: (dateKey?: string) => void;
}

export function Dashboard({ onNavigate, onOpenRecordModal }: DashboardProps) {
  const { records, expenses, events, loadingData, seedSampleData } = useLedger();
  const [trendRange, setTrendRange] = useState<14 | 30>(14);
  const [seeding, setSeeding] = useState(false);

  const today = getTodayDateKey();
  const monthKey = getMonthKey(today);
  const monthBounds = useMemo(() => getMonthBounds(monthKey), [monthKey]);

  const todayRecords = useMemo(
    () => records.filter((r) => r.dateKey === today),
    [records, today]
  );
  const todayExpenses = useMemo(
    () => expenses.filter((e) => e.dateKey === today),
    [expenses, today]
  );
  const todaySummary = useMemo(
    () => computeSummary(todayRecords, todayExpenses),
    [todayRecords, todayExpenses]
  );
  const todayRecord = todayRecords[0] ?? null;

  const monthRecords = useMemo(
    () => records.filter((r) => r.dateKey >= monthBounds.start && r.dateKey <= monthBounds.end),
    [records, monthBounds]
  );
  const monthExpenses = useMemo(
    () => expenses.filter((e) => e.dateKey >= monthBounds.start && e.dateKey <= monthBounds.end),
    [expenses, monthBounds]
  );
  const monthSummary = useMemo(
    () => computeSummary(monthRecords, monthExpenses, monthBounds.start, monthBounds.end),
    [monthRecords, monthExpenses, monthBounds]
  );

  const trendStart = useMemo(() => {
    const [y, m, d] = today.split('-').map(Number);
    const dt = new Date(Date.UTC(y, m - 1, d - (trendRange - 1)));
    return dt.toISOString().slice(0, 10);
  }, [today, trendRange]);

  const trendData = useMemo(
    () => buildDailyTrends(records, expenses, trendStart, today),
    [records, expenses, trendStart, today]
  );

  const expByDate = useMemo(() => {
    const map = new Map<string, number>();
    for (const e of expenses) {
      map.set(e.dateKey, (map.get(e.dateKey) ?? 0) + e.amountPaise);
    }
    return map;
  }, [expenses]);

  const recentRecords = useMemo(() => records.slice(0, 6), [records]);

  const upcomingEvents = useMemo(
    () =>
      events
        .filter((ev) => ev.endDateKey >= today)
        .sort((a, b) => a.startDateKey.localeCompare(b.startDateKey))
        .slice(0, 4),
    [events, today]
  );

  const handleLoadSample = async () => {
    setSeeding(true);
    try {
      await seedSampleData();
    } finally {
      setSeeding(false);
    }
  };

  if (loadingData) {
    return (
      <div className="space-y-6 animate-pulse">
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          {[1, 2, 3, 4].map((i) => (
            <div key={i} className="h-24 bg-slate-200/70 rounded-xl" />
          ))}
        </div>
        <div className="h-72 bg-slate-200/70 rounded-xl" />
      </div>
    );
  }

  if (records.length === 0 && expenses.length === 0) {
    return (
      <div className="bg-surface border border-line rounded-2xl p-8 sm:p-12 text-center max-w-2xl mx-auto mt-6">
        <h2 className="text-2xl font-bold text-ink mb-2">Welcome to ShopLedger</h2>
        <p className="text-sm text-muted max-w-md mx-auto leading-relaxed mb-8">
          Start by logging today&apos;s sales and expenses, or load a small set of sample shop records to explore the dashboard and analytics.
        </p>
        <div className="flex flex-col sm:flex-row items-center justify-center gap-3">
          <button
            type="button"
            onClick={() => onOpenRecordModal(today)}
            className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-5 py-3 rounded-xl bg-brand text-white text-sm font-semibold hover:bg-brand-hover transition-colors cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            Add Today&apos;s Record
          </button>
          <button
            type="button"
            onClick={handleLoadSample}
            disabled={seeding}
            className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-5 py-3 rounded-xl border border-line bg-surface text-ink text-sm font-semibold hover:bg-slate-50 transition-colors disabled:opacity-60 cursor-pointer"
          >
            <Database className="w-4 h-4 text-subtle" />
            {seeding ? 'Loading sample...' : 'Load Sample Records'}
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-8">
      {/* Today's section */}
      <section className="space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h2 className="text-lg font-bold text-ink">Today&apos;s Snapshot</h2>
            <p className="text-xs text-subtle mt-0.5">
              {formatDateShort(today)} ·{' '}
              {todayRecord
                ? todayRecord.isShopClosed
                  ? 'Marked as shop closed'
                  : 'Record logged'
                : 'Not logged yet'}
            </p>
          </div>
          <button
            type="button"
            onClick={() => onOpenRecordModal(today)}
            className="self-start sm:self-auto inline-flex items-center gap-1.5 text-sm font-semibold text-brand hover:text-brand-hover cursor-pointer"
          >
            {todayRecord ? "Edit Today's Record" : "Log Today's Sales"}
            <ArrowRight className="w-4 h-4" />
          </button>
        </div>

        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="bg-surface border border-line rounded-xl p-4 sm:p-5">
            <p className="text-xs font-medium text-subtle">Today&apos;s sales</p>
            <p className="text-xl sm:text-2xl font-mono font-semibold text-ink tabular-nums mt-1.5">
              {formatINR(todaySummary.totalSalesPaise)}
            </p>
            <p className="text-xs text-subtle mt-1.5 tabular-nums">
              Cash {formatCompactINR(todaySummary.cashSalesPaise)} · UPI {formatCompactINR(todaySummary.upiSalesPaise)}
            </p>
          </div>

          <div className="bg-surface border border-line rounded-xl p-4 sm:p-5">
            <p className="text-xs font-medium text-subtle">Operating expenses</p>
            <p className="text-xl sm:text-2xl font-mono font-semibold text-ink tabular-nums mt-1.5">
              {formatINR(todaySummary.operatingExpensesPaise)}
            </p>
            <p className="text-xs text-subtle mt-1.5">Excludes stock purchases</p>
          </div>

          <div className="bg-surface border border-line rounded-xl p-4 sm:p-5">
            <p className="text-xs font-medium text-subtle">Stock purchases</p>
            <p className="text-xl sm:text-2xl font-mono font-semibold text-ink tabular-nums mt-1.5">
              {formatINR(todaySummary.stockPurchasesPaise)}
            </p>
            <p className="text-xs text-subtle mt-1.5">Inventory restocking</p>
          </div>

          <div className="bg-surface border border-line rounded-xl p-4 sm:p-5">
            <p className="text-xs font-medium text-subtle">Est. operating surplus</p>
            <p
              className={`text-xl sm:text-2xl font-mono font-semibold tabular-nums mt-1.5 ${
                todaySummary.estimatedOperatingSurplusPaise < 0 ? 'text-red-700' : 'text-emerald-700'
              }`}
            >
              {formatINR(todaySummary.estimatedOperatingSurplusPaise)}
            </p>
            <p className="text-xs text-subtle mt-1.5">Sales − operating exp.</p>
          </div>
        </div>
      </section>

      {/* Missing-days prompt */}
      {monthSummary.missingDaysCount > 0 && (
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 px-4 py-3 rounded-xl bg-amber-50 border border-amber-200 text-amber-900">
          <div className="flex items-start gap-2.5 text-sm">
            <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5 text-amber-700" />
            <span>
              <strong>{monthSummary.missingDaysCount}</strong> unrecorded{' '}
              {monthSummary.missingDaysCount === 1 ? 'day' : 'days'} in {formatMonthLabel(monthKey)}. Mark holidays as &ldquo;Shop closed&rdquo; to keep averages accurate.
            </span>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('records')}
            className="self-start sm:self-auto text-xs font-semibold text-amber-900 underline underline-offset-2 whitespace-nowrap cursor-pointer"
          >
            Review missing days
          </button>
        </div>
      )}

      {/* Monthly summary row */}
      <section className="space-y-4">
        <div className="flex items-center justify-between gap-3">
          <div>
            <h2 className="text-lg font-bold text-ink">{formatMonthLabel(monthKey)}</h2>
            <p className="text-xs text-subtle mt-0.5 tabular-nums">
              {monthSummary.openDaysCount} open days · {monthSummary.closedDaysCount} closed · avg {formatINR(monthSummary.avgDailySalesPaise)} / day
            </p>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('analytics')}
            className="text-sm font-semibold text-brand hover:text-brand-hover inline-flex items-center gap-1 cursor-pointer whitespace-nowrap"
          >
            Full analytics
            <ArrowRight className="w-4 h-4" />
          </button>
        </div>

        <div className="bg-surface border border-line rounded-xl grid grid-cols-2 lg:grid-cols-4 divide-y lg:divide-y-0 lg:divide-x divide-line">
          <div className="p-4 sm:p-5">
            <p className="text-xs text-subtle">Monthly sales</p>
            <p className="text-lg sm:text-xl font-mono font-semibold text-ink tabular-nums mt-1">
              {formatINR(monthSummary.totalSalesPaise)}
            </p>
          </div>
          <div className="p-4 sm:p-5">
            <p className="text-xs text-subtle">Monthly operating exp.</p>
            <p className="text-lg sm:text-xl font-mono font-semibold text-ink tabular-nums mt-1">
              {formatINR(monthSummary.operatingExpensesPaise)}
            </p>
          </div>
          <div className="p-4 sm:p-5">
            <p className="text-xs text-subtle">Monthly est. surplus</p>
            <p
              className={`text-lg sm:text-xl font-mono font-semibold tabular-nums mt-1 ${
                monthSummary.estimatedOperatingSurplusPaise < 0 ? 'text-red-700' : 'text-emerald-700'
              }`}
            >
              {formatINR(monthSummary.estimatedOperatingSurplusPaise)}
            </p>
          </div>
          <div className="p-4 sm:p-5">
            <p className="text-xs text-subtle">Credit sales recorded</p>
            <p className="text-lg sm:text-xl font-mono font-semibold text-amber-700 tabular-nums mt-1">
              {formatINR(monthSummary.creditSalesPaise)}
            </p>
          </div>
        </div>
      </section>

      {/* Sales vs Expenses Trend Chart */}
      <section className="bg-surface border border-line rounded-xl p-5 sm:p-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-5">
          <div>
            <h2 className="text-base font-bold text-ink">Sales &amp; Operating Expenditure Trend</h2>
            <p className="text-xs text-subtle mt-0.5">
              Stock purchases are excluded from operating expenses for fair comparison.
            </p>
          </div>
          <div className="flex items-center gap-1 p-1 rounded-lg bg-slate-100 self-start sm:self-auto">
            {([14, 30] as const).map((days) => (
              <button
                key={days}
                type="button"
                onClick={() => setTrendRange(days)}
                className={`px-3 py-1.5 rounded-md text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                  trendRange === days ? 'bg-surface text-ink shadow-sm' : 'text-muted hover:text-ink'
                }`}
              >
                {days} days
              </button>
            ))}
          </div>
        </div>

        <div className="h-[260px] w-full">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={trendData} margin={{ top: 8, right: 8, left: -12, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
              <XAxis
                dataKey="dateKey"
                tickFormatter={formatDateDayMonth}
                tick={{ fontSize: 11, fill: '#64748B' }}
                axisLine={false}
                tickLine={false}
              />
              <YAxis
                tickFormatter={(v) => formatCompactINR(v * 100)}
                tick={{ fontSize: 11, fill: '#64748B' }}
                axisLine={false}
                tickLine={false}
              />
              <Tooltip
                formatter={(value: unknown, name: unknown) => [
                  formatINR(Number(value) * 100),
                  name === 'sales' ? 'Sales' : 'Operating Exp.',
                ]}
                labelFormatter={(label) => formatDateShort(String(label))}
                contentStyle={{
                  borderRadius: '10px',
                  border: '1px solid #E2E8F0',
                  fontSize: '12px',
                  boxShadow: '0 4px 12px rgba(15, 23, 42, 0.08)',
                }}
              />
              <Bar dataKey="sales" fill="#0F766E" radius={[4, 4, 0, 0]} maxBarSize={28} />
              <Bar dataKey="operatingExpenses" fill="#D97706" radius={[4, 4, 0, 0]} maxBarSize={28} />
            </BarChart>
          </ResponsiveContainer>
        </div>

        <div className="flex items-center gap-5 mt-3 text-xs text-muted">
          <span className="inline-flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-sm bg-[#0F766E]" />
            Sales
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-sm bg-[#D97706]" />
            Operating expenses
          </span>
        </div>
      </section>

      {/* Bottom split: Recent daily records + Upcoming events */}
      <div className="grid lg:grid-cols-3 gap-6">
        <section className="lg:col-span-2 bg-surface border border-line rounded-xl overflow-hidden">
          <div className="px-5 py-4 border-b border-line flex items-center justify-between">
            <h2 className="text-base font-bold text-ink">Recent Daily Records</h2>
            <button
              type="button"
              onClick={() => onNavigate('records')}
              className="text-xs font-semibold text-brand hover:text-brand-hover cursor-pointer"
            >
              View all
            </button>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-line text-xs text-subtle text-left bg-slate-50/60">
                  <th className="py-2.5 px-5 font-medium">Date</th>
                  <th className="py-2.5 px-3 font-medium">Type</th>
                  <th className="py-2.5 px-3 font-medium text-right">Sales</th>
                  <th className="py-2.5 px-5 font-medium text-right">Expenses</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {recentRecords.map((r) => (
                  <tr
                    key={r.dateKey}
                    onClick={() => onOpenRecordModal(r.dateKey)}
                    className="hover:bg-slate-50 transition-colors cursor-pointer"
                  >
                    <td className="py-3 px-5 font-mono text-ink whitespace-nowrap">
                      {formatDateShort(r.dateKey)}
                    </td>
                    <td className="py-3 px-3 text-muted whitespace-nowrap">
                      {r.isShopClosed ? (
                        <span className="text-amber-700 font-medium">Shop closed</span>
                      ) : (
                        getDayTypeLabel(r.dayType)
                      )}
                    </td>
                    <td className="py-3 px-3 text-right font-mono font-medium text-ink tabular-nums whitespace-nowrap">
                      {r.isShopClosed ? '—' : formatINR(r.sales.totalPaise)}
                    </td>
                    <td className="py-3 px-5 text-right font-mono text-muted tabular-nums whitespace-nowrap">
                      {formatINR(expByDate.get(r.dateKey) ?? 0)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        <section className="bg-surface border border-line rounded-xl p-5 flex flex-col">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-base font-bold text-ink">Upcoming Events</h2>
            <button
              type="button"
              onClick={() => onNavigate('events')}
              className="text-xs font-semibold text-brand hover:text-brand-hover cursor-pointer"
            >
              Manage
            </button>
          </div>

          {upcomingEvents.length === 0 ? (
            <div className="flex-1 flex flex-col items-center justify-center text-center py-6">
              <CalendarRange className="w-7 h-7 text-subtle mb-2" />
              <p className="text-sm font-medium text-ink">No upcoming events</p>
              <p className="text-xs text-subtle mt-1">
                Add festivals like Sankranti or Diwali to track seasonal sales impact.
              </p>
            </div>
          ) : (
            <div className="divide-y divide-line">
              {upcomingEvents.map((ev) => (
                <div key={ev.id} className="py-3 first:pt-0 last:pb-0">
                  <p className="text-sm font-semibold text-ink">{ev.name}</p>
                  <p className="text-xs text-subtle mt-0.5 font-mono">
                    {getEventTypeLabel(ev.type)} · {formatDateDayMonth(ev.startDateKey)} – {formatDateShort(ev.endDateKey)}
                  </p>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
