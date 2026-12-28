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
import { Download, Info } from 'lucide-react';
import { useLedger } from '../context/LedgerContext';
import {
  buildDailyTrends,
  computeCategoryBreakdown,
  computeEventPerformances,
  computeSummary,
} from '../utils/calculations';
import {
  csvEscape,
  downloadFile,
  formatCompactINR,
  formatDateDayMonth,
  formatDateShort,
  formatINR,
  getCategoryLabel,
  getMonthBounds,
  getMonthKey,
  getTodayDateKey,
} from '../utils/format';

type TimeFilter = 'daily' | 'weekly' | 'monthly' | 'yearly' | 'custom' | 'event';

export function Analytics() {
  const { records, expenses, events } = useLedger();
  const today = getTodayDateKey();
  const [mode, setMode] = useState<TimeFilter>('monthly');
  const [customStart, setCustomStart] = useState(getMonthBounds(getMonthKey(today)).start);
  const [customEnd, setCustomEnd] = useState(today);
  const [selectedEventId, setSelectedEventId] = useState('');

  const { startDate, endDate, rangeLabel } = useMemo(() => {
    const shift = (daysAgo: number) => {
      const [y, m, d] = today.split('-').map(Number);
      return new Date(Date.UTC(y, m - 1, d - daysAgo)).toISOString().slice(0, 10);
    };
    if (mode === 'daily') return { startDate: today, endDate: today, rangeLabel: formatDateShort(today) };
    if (mode === 'weekly') return { startDate: shift(6), endDate: today, rangeLabel: 'Last 7 days' };
    if (mode === 'monthly') {
      const b = getMonthBounds(getMonthKey(today));
      return { startDate: b.start, endDate: b.end > today ? today : b.end, rangeLabel: 'This month' };
    }
    if (mode === 'yearly') {
      const yr = today.slice(0, 4);
      return { startDate: `${yr}-01-01`, endDate: today, rangeLabel: `Year ${yr}` };
    }
    if (mode === 'event') {
      const ev = events.find((e) => e.id === selectedEventId) ?? events[0];
      if (ev) {
        return { startDate: ev.startDateKey, endDate: ev.endDateKey, rangeLabel: ev.name };
      }
      return { startDate: today, endDate: today, rangeLabel: 'No event selected' };
    }
    const safeStart = customStart <= customEnd ? customStart : customEnd;
    const safeEnd = customEnd >= customStart ? customEnd : customStart;
    return {
      startDate: safeStart,
      endDate: safeEnd,
      rangeLabel: `${formatDateShort(safeStart)} – ${formatDateShort(safeEnd)}`,
    };
  }, [mode, today, customStart, customEnd, events, selectedEventId]);

  const filteredRecords = useMemo(() => {
    if (mode === 'event') {
      const activeId = selectedEventId || events[0]?.id;
      const ev = events.find((e) => e.id === activeId);
      if (!ev) return [];
      return records.filter(
        (r) => r.eventIds.includes(ev.id) || (r.dateKey >= ev.startDateKey && r.dateKey <= ev.endDateKey)
      );
    }
    return records.filter((r) => r.dateKey >= startDate && r.dateKey <= endDate);
  }, [records, mode, startDate, endDate, events, selectedEventId]);

  const filteredExpenses = useMemo(
    () => expenses.filter((e) => e.dateKey >= startDate && e.dateKey <= endDate),
    [expenses, startDate, endDate]
  );

  const summary = useMemo(
    () => computeSummary(filteredRecords, filteredExpenses, startDate, endDate),
    [filteredRecords, filteredExpenses, startDate, endDate]
  );

  const trendData = useMemo(
    () =>
      startDate && endDate && startDate <= endDate
        ? buildDailyTrends(filteredRecords, filteredExpenses, startDate, endDate)
        : [],
    [filteredRecords, filteredExpenses, startDate, endDate]
  );

  const categoryBreakdown = useMemo(
    () => computeCategoryBreakdown(filteredExpenses),
    [filteredExpenses]
  );

  const eventImpact = useMemo(
    () => computeEventPerformances(events, records, expenses),
    [events, records, expenses]
  );

  const paymentRows = [
    { label: 'Cash', value: summary.cashSalesPaise, color: 'bg-teal-700' },
    { label: 'UPI', value: summary.upiSalesPaise, color: 'bg-sky-600' },
    { label: 'Credit (owed)', value: summary.creditSalesPaise, color: 'bg-amber-600' },
    { label: 'Other', value: summary.otherSalesPaise, color: 'bg-slate-400' },
  ];

  const handleExportReport = () => {
    const header = ['Date', 'Status', 'Total Sales (INR)', 'Cash', 'UPI', 'Credit', 'Other', 'Notes'];
    const rows = filteredRecords.map((r) => [
      r.dateKey,
      r.isShopClosed ? 'Closed' : r.dayType,
      (r.sales.totalPaise / 100).toFixed(2),
      (r.sales.cashPaise / 100).toFixed(2),
      (r.sales.upiPaise / 100).toFixed(2),
      (r.sales.creditPaise / 100).toFixed(2),
      (r.sales.otherPaise / 100).toFixed(2),
      r.notes,
    ]);
    const csv = [header, ...rows].map((row) => row.map(csvEscape).join(',')).join('\n');
    downloadFile(`shopledger-report-${startDate}-to-${endDate}.csv`, csv, 'text/csv;charset=utf-8;');
  };

  return (
    <div className="space-y-6">
      {/* Filter toolbar */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg overflow-x-auto max-w-full">
          {(
            [
              { id: 'daily', label: 'Daily' },
              { id: 'weekly', label: 'Weekly' },
              { id: 'monthly', label: 'Monthly' },
              { id: 'yearly', label: 'Yearly' },
              { id: 'custom', label: 'Custom' },
              { id: 'event', label: 'Event' },
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setMode(tab.id)}
              className={`px-3 py-1.5 rounded-md text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                mode === tab.id ? 'bg-surface text-ink shadow-sm' : 'text-muted hover:text-ink'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {mode === 'custom' && (
            <>
              <input
                type="date"
                value={customStart}
                onChange={(e) => setCustomStart(e.target.value)}
                className="px-3 py-2 rounded-lg border border-line bg-surface text-xs font-mono"
              />
              <span className="text-xs text-subtle">to</span>
              <input
                type="date"
                value={customEnd}
                onChange={(e) => setCustomEnd(e.target.value)}
                className="px-3 py-2 rounded-lg border border-line bg-surface text-xs font-mono"
              />
            </>
          )}
          {mode === 'event' && (
            <select
              value={selectedEventId || events[0]?.id || ''}
              onChange={(e) => setSelectedEventId(e.target.value)}
              className="px-3 py-2 rounded-lg border border-line bg-surface text-sm"
            >
              {events.length === 0 ? (
                <option value="">No events available</option>
              ) : (
                events.map((ev) => (
                  <option key={ev.id} value={ev.id}>
                    {ev.name}
                  </option>
                ))
              )}
            </select>
          )}
          <button
            type="button"
            onClick={handleExportReport}
            disabled={filteredRecords.length === 0}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-line bg-surface text-xs font-semibold text-ink hover:bg-slate-50 disabled:opacity-50 whitespace-nowrap cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            Export CSV
          </button>
        </div>
      </div>

      {/* Transparency banner explaining profit vs operating surplus */}
      <div className="flex items-start gap-2.5 px-4 py-3 rounded-xl bg-slate-100/80 border border-line text-xs text-muted leading-relaxed">
        <Info className="w-4 h-4 text-brand shrink-0 mt-0.5" />
        <p>
          <strong>Showing {rangeLabel}.</strong> Estimated operating surplus equals{' '}
          <span className="font-mono text-ink">Sales − Operating expenses</span>. Stock purchases are reported separately because unsold inventory remains an asset until Cost of Goods Sold (COGS) is tracked.
        </p>
      </div>

      {/* Primary KPI Grid */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-surface border border-line rounded-xl p-4 sm:p-5">
          <p className="text-xs text-subtle">Total sales</p>
          <p className="text-xl sm:text-2xl font-mono font-semibold text-ink tabular-nums mt-1">
            {formatINR(summary.totalSalesPaise)}
          </p>
          <p className="text-xs text-subtle mt-1 tabular-nums">
            Avg {formatINR(summary.avgDailySalesPaise)} / open day
          </p>
        </div>

        <div className="bg-surface border border-line rounded-xl p-4 sm:p-5">
          <p className="text-xs text-subtle">Operating expenses</p>
          <p className="text-xl sm:text-2xl font-mono font-semibold text-ink tabular-nums mt-1">
            {formatINR(summary.operatingExpensesPaise)}
          </p>
          <p className="text-xs text-subtle mt-1 tabular-nums">
            Expense ratio: {summary.expenseRatioPercent.toFixed(1)}%
          </p>
        </div>

        <div className="bg-surface border border-line rounded-xl p-4 sm:p-5">
          <p className="text-xs text-subtle">Stock purchases</p>
          <p className="text-xl sm:text-2xl font-mono font-semibold text-amber-800 tabular-nums mt-1">
            {formatINR(summary.stockPurchasesPaise)}
          </p>
          <p className="text-xs text-subtle mt-1 tabular-nums">
            Other exp.: {formatINR(summary.otherExpensesPaise)}
          </p>
        </div>

        <div className="bg-surface border border-line rounded-xl p-4 sm:p-5">
          <p className="text-xs text-subtle">Est. operating surplus</p>
          <p
            className={`text-xl sm:text-2xl font-mono font-semibold tabular-nums mt-1 ${
              summary.estimatedOperatingSurplusPaise < 0 ? 'text-red-700' : 'text-emerald-700'
            }`}
          >
            {formatINR(summary.estimatedOperatingSurplusPaise)}
          </p>
          <p className="text-xs text-subtle mt-1 tabular-nums">
            Cash movement: {formatINR(summary.cashMovementPaise)}
          </p>
        </div>
      </div>

      {/* Highlights row */}
      <div className="bg-surface border border-line rounded-xl grid grid-cols-1 sm:grid-cols-3 divide-y sm:divide-y-0 sm:divide-x divide-line text-sm">
        <div className="p-4 sm:p-5">
          <p className="text-xs text-subtle">Highest sales day</p>
          <p className="font-mono font-semibold text-ink tabular-nums mt-1">
            {summary.highestDay ? formatINR(summary.highestDay.sales.totalPaise) : '—'}
          </p>
          <p className="text-xs text-subtle mt-0.5 font-mono">
            {summary.highestDay ? formatDateShort(summary.highestDay.dateKey) : 'No open days'}
          </p>
        </div>
        <div className="p-4 sm:p-5">
          <p className="text-xs text-subtle">Lowest sales day</p>
          <p className="font-mono font-semibold text-ink tabular-nums mt-1">
            {summary.lowestDay ? formatINR(summary.lowestDay.sales.totalPaise) : '—'}
          </p>
          <p className="text-xs text-subtle mt-0.5 font-mono">
            {summary.lowestDay ? formatDateShort(summary.lowestDay.dateKey) : 'No open days'}
          </p>
        </div>
        <div className="p-4 sm:p-5">
          <p className="text-xs text-subtle">Day coverage</p>
          <p className="font-mono font-semibold text-ink tabular-nums mt-1">
            {summary.openDaysCount} open · {summary.closedDaysCount} closed
          </p>
          <p className="text-xs text-subtle mt-0.5">
            {summary.missingDaysCount} unrecorded day{summary.missingDaysCount === 1 ? '' : 's'}
          </p>
        </div>
      </div>

      {/* Main Trend Chart */}
      <section className="bg-surface border border-line rounded-xl p-5 sm:p-6">
        <h2 className="text-base font-bold text-ink mb-4">Sales, Operating Expenses &amp; Stock Purchases</h2>
        {trendData.length === 0 ? (
          <p className="text-sm text-subtle py-12 text-center">No data points for this period.</p>
        ) : (
          <div className="h-[280px] w-full">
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
                    name === 'sales'
                      ? 'Sales'
                      : name === 'operatingExpenses'
                      ? 'Operating Exp.'
                      : 'Stock Purchases',
                  ]}
                  labelFormatter={(l) => formatDateShort(String(l))}
                  contentStyle={{
                    borderRadius: '10px',
                    border: '1px solid #E2E8F0',
                    fontSize: '12px',
                  }}
                />
                <Bar dataKey="sales" fill="#0F766E" radius={[4, 4, 0, 0]} maxBarSize={26} />
                <Bar dataKey="operatingExpenses" fill="#B91C1C" radius={[4, 4, 0, 0]} maxBarSize={26} />
                <Bar dataKey="stockPurchases" fill="#D97706" radius={[4, 4, 0, 0]} maxBarSize={26} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        )}
        <div className="flex flex-wrap items-center gap-5 mt-3 text-xs text-muted">
          <span className="inline-flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-sm bg-[#0F766E]" />
            Sales
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-sm bg-[#B91C1C]" />
            Operating expenses
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-sm bg-[#D97706]" />
            Stock purchases
          </span>
        </div>
      </section>

      {/* Split: Payment Methods + Expense Categories */}
      <div className="grid lg:grid-cols-2 gap-6">
        <section className="bg-surface border border-line rounded-xl p-5 sm:p-6 space-y-4">
          <h2 className="text-base font-bold text-ink">Payment Method Split</h2>
          <div className="space-y-3.5">
            {paymentRows.map((row) => {
              const pct = summary.totalSalesPaise > 0 ? (row.value / summary.totalSalesPaise) * 100 : 0;
              return (
                <div key={row.label} className="space-y-1.5">
                  <div className="flex items-center justify-between text-sm">
                    <span className="font-medium text-ink">{row.label}</span>
                    <span className="font-mono text-xs text-muted tabular-nums">
                      <span className="text-ink font-semibold">{formatINR(row.value)}</span> · {pct.toFixed(1)}%
                    </span>
                  </div>
                  <div className="w-full h-2 rounded-full bg-slate-100 overflow-hidden">
                    <div
                      className={`h-full rounded-full ${row.color}`}
                      style={{ width: `${Math.min(100, pct)}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </section>

        <section className="bg-surface border border-line rounded-xl p-5 sm:p-6 space-y-4">
          <h2 className="text-base font-bold text-ink">Expenditure by Category</h2>
          {categoryBreakdown.length === 0 ? (
            <p className="text-sm text-subtle py-8 text-center">No expenses recorded in this period.</p>
          ) : (
            <div className="space-y-3">
              {categoryBreakdown.map((item) => {
                const pct =
                  summary.totalExpensesPaise > 0
                    ? (item.totalPaise / summary.totalExpensesPaise) * 100
                    : 0;
                return (
                  <div key={item.category} className="flex items-center justify-between gap-4 text-sm border-b border-line/70 pb-2.5 last:border-b-0 last:pb-0">
                    <div>
                      <p className="font-medium text-ink">{getCategoryLabel(item.category)}</p>
                      <p className="text-xs text-subtle">
                        {item.count} {item.count === 1 ? 'entry' : 'entries'} · {pct.toFixed(1)}% of spend
                      </p>
                    </div>
                    <span className="font-mono font-semibold text-ink tabular-nums">
                      {formatINR(item.totalPaise)}
                    </span>
                  </div>
                );
              })}
            </div>
          )}
        </section>
      </div>

      {/* Event impact summary table */}
      {eventImpact.performances.length > 0 && (
        <section className="bg-surface border border-line rounded-xl overflow-hidden">
          <div className="px-5 py-4 border-b border-line">
            <h2 className="text-base font-bold text-ink">Event Impact vs Normal Days</h2>
            <p className="text-xs text-subtle mt-0.5 tabular-nums">
              Normal open-day baseline:{' '}
              {eventImpact.normalAvgDailySalesPaise > 0
                ? formatINR(eventImpact.normalAvgDailySalesPaise)
                : 'No normal days logged yet'}
            </p>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-line bg-slate-50/70 text-xs text-subtle text-left">
                  <th className="py-2.5 px-5 font-medium">Event</th>
                  <th className="py-2.5 px-3 font-medium text-right">Days</th>
                  <th className="py-2.5 px-3 font-medium text-right">Avg Sales</th>
                  <th className="py-2.5 px-5 font-medium text-right">vs Normal</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {eventImpact.performances.map((p) => (
                  <tr key={p.event.id}>
                    <td className="py-3 px-5 font-medium text-ink">{p.event.name}</td>
                    <td className="py-3 px-3 text-right font-mono text-muted tabular-nums">{p.openDays}</td>
                    <td className="py-3 px-3 text-right font-mono font-semibold text-ink tabular-nums">
                      {p.openDays > 0 ? formatINR(p.avgDailySalesPaise) : '—'}
                    </td>
                    <td
                      className={`py-3 px-5 text-right font-mono font-semibold tabular-nums ${
                        p.vsNormalPercent === null
                          ? 'text-subtle'
                          : p.vsNormalPercent >= 0
                          ? 'text-emerald-700'
                          : 'text-red-700'
                      }`}
                    >
                      {p.vsNormalPercent === null
                        ? '—'
                        : `${p.vsNormalPercent >= 0 ? '+' : ''}${p.vsNormalPercent.toFixed(1)}%`}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}
    </div>
  );
}
