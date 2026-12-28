import { useMemo, useState } from 'react';
import { Plus, Search, Pencil, Trash2, AlertCircle } from 'lucide-react';
import { useLedger } from '../context/LedgerContext';
import { ConfirmDialog } from '../components/ConfirmDialog';
import {
  formatDateShort,
  formatDateWithWeekday,
  formatINR,
  formatMonthLabel,
  getAllDatesInRange,
  getDayTypeLabel,
  getMonthBounds,
  getMonthKey,
  getTodayDateKey,
} from '../utils/format';

type RecordFilter = 'all' | 'open' | 'closed' | 'missing';

interface DailyRecordsProps {
  onOpenRecordModal: (dateKey?: string) => void;
}

export function DailyRecords({ onOpenRecordModal }: DailyRecordsProps) {
  const { records, expenses, events, deleteRecord } = useLedger();
  const today = getTodayDateKey();
  const [selectedMonth, setSelectedMonth] = useState(getMonthKey(today));
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState<RecordFilter>('all');
  const [confirmDeleteDate, setConfirmDeleteDate] = useState<string | null>(null);
  const [deleting, setDeleting] = useState(false);

  const monthBounds = useMemo(() => getMonthBounds(selectedMonth), [selectedMonth]);

  const expByDate = useMemo(() => {
    const map = new Map<string, { operating: number; stock: number; total: number }>();
    for (const e of expenses) {
      const cur = map.get(e.dateKey) ?? { operating: 0, stock: 0, total: 0 };
      cur.total += e.amountPaise;
      if (e.expenseType === 'stock_purchase') cur.stock += e.amountPaise;
      else cur.operating += e.amountPaise;
      map.set(e.dateKey, cur);
    }
    return map;
  }, [expenses]);

  const eventMap = useMemo(() => {
    const m = new Map<string, string>();
    for (const ev of events) m.set(ev.id, ev.name);
    return m;
  }, [events]);

  const monthRecords = useMemo(
    () =>
      records
        .filter((r) => r.dateKey >= monthBounds.start && r.dateKey <= monthBounds.end)
        .filter((r) => {
          if (filter === 'open') return !r.isShopClosed;
          if (filter === 'closed') return r.isShopClosed;
          return true;
        })
        .filter((r) => {
          if (!search.trim()) return true;
          const q = search.trim().toLowerCase();
          const evNames = r.eventIds.map((id) => eventMap.get(id) ?? '').join(' ').toLowerCase();
          return (
            r.dateKey.includes(q) ||
            formatDateShort(r.dateKey).toLowerCase().includes(q) ||
            r.notes.toLowerCase().includes(q) ||
            evNames.includes(q)
          );
        }),
    [records, monthBounds, filter, search, eventMap]
  );

  const missingDates = useMemo(() => {
    const recordedSet = new Set(records.map((r) => r.dateKey));
    const effectiveEnd = monthBounds.end > today ? today : monthBounds.end;
    if (monthBounds.start > effectiveEnd) return [];
    return getAllDatesInRange(monthBounds.start, effectiveEnd)
      .filter((dk) => !recordedSet.has(dk))
      .reverse();
  }, [records, monthBounds, today]);

  const handleConfirmDelete = async () => {
    if (!confirmDeleteDate) return;
    setDeleting(true);
    try {
      await deleteRecord(confirmDeleteDate);
      setConfirmDeleteDate(null);
    } finally {
      setDeleting(false);
    }
  };

  const monthTotalSales = useMemo(
    () => monthRecords.reduce((s, r) => s + r.sales.totalPaise, 0),
    [monthRecords]
  );

  return (
    <div className="space-y-6">
      {/* Toolbar */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-3">
          <input
            type="month"
            value={selectedMonth}
            onChange={(e) => e.target.value && setSelectedMonth(e.target.value)}
            aria-label="Filter by month"
            className="px-3 py-2 rounded-lg border border-line bg-surface text-sm font-mono text-ink focus:outline-none focus:ring-2 focus:ring-brand/30"
          />
          <div className="relative">
            <Search className="w-4 h-4 text-subtle absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search date, note, event..."
              className="pl-9 pr-3 py-2 rounded-lg border border-line bg-surface text-sm text-ink w-56 sm:w-64 focus:outline-none focus:ring-2 focus:ring-brand/30"
            />
          </div>
        </div>

        <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg self-start md:self-auto overflow-x-auto max-w-full">
          {(
            [
              { id: 'all', label: 'All' },
              { id: 'open', label: 'Open' },
              { id: 'closed', label: 'Closed' },
              { id: 'missing', label: `Missing (${missingDates.length})` },
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setFilter(tab.id)}
              className={`px-3 py-1.5 rounded-md text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                filter === tab.id ? 'bg-surface text-ink shadow-sm' : 'text-muted hover:text-ink'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {/* Quick month meta line */}
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-subtle">
        <span>
          {formatMonthLabel(selectedMonth)} · {monthRecords.length} shown ·{' '}
          <span className="font-mono text-ink font-medium tabular-nums">
            {formatINR(monthTotalSales)}
          </span>{' '}
          total sales in view
        </span>
        {missingDates.length > 0 && filter !== 'missing' && (
          <button
            type="button"
            onClick={() => setFilter('missing')}
            className="inline-flex items-center gap-1 text-amber-700 font-semibold hover:underline cursor-pointer"
          >
            <AlertCircle className="w-3.5 h-3.5" />
            {missingDates.length} unrecorded day{missingDates.length === 1 ? '' : 's'}
          </button>
        )}
      </div>

      {/* Missing Days View */}
      {filter === 'missing' ? (
        missingDates.length === 0 ? (
          <div className="bg-surface border border-line rounded-xl p-10 text-center">
            <p className="text-base font-bold text-ink">Every day is accounted for</p>
            <p className="text-sm text-subtle mt-1">
              No missing records found for {formatMonthLabel(selectedMonth)}.
            </p>
          </div>
        ) : (
          <div className="bg-surface border border-line rounded-xl divide-y divide-line overflow-hidden">
            {missingDates.map((dk) => (
              <div
                key={dk}
                className="px-5 py-3.5 flex items-center justify-between gap-4 hover:bg-slate-50 transition-colors"
              >
                <div>
                  <p className="text-sm font-mono font-semibold text-ink">
                    {formatDateWithWeekday(dk)}
                  </p>
                  <p className="text-xs text-amber-700 mt-0.5">
                    Unrecorded — log sales or mark as shop closed
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => onOpenRecordModal(dk)}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-brand text-white text-xs font-semibold hover:bg-brand-hover whitespace-nowrap cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                  Log Date
                </button>
              </div>
            ))}
          </div>
        )
      ) : monthRecords.length === 0 ? (
        <div className="bg-surface border border-line rounded-xl p-10 text-center">
          <p className="text-base font-bold text-ink">No records found</p>
          <p className="text-sm text-subtle mt-1 mb-5">
            No daily records match your filters in {formatMonthLabel(selectedMonth)}.
          </p>
          <button
            type="button"
            onClick={() => onOpenRecordModal(today)}
            className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-lg bg-brand text-white text-sm font-semibold hover:bg-brand-hover cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            Add Daily Record
          </button>
        </div>
      ) : (
        <div className="bg-surface border border-line rounded-xl overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-line bg-slate-50/70 text-xs text-subtle text-left">
                  <th className="py-3 px-5 font-medium">Date</th>
                  <th className="py-3 px-3 font-medium">Total Sales</th>
                  <th className="py-3 px-3 font-medium hidden md:table-cell">Cash / UPI / Credit</th>
                  <th className="py-3 px-3 font-medium text-right">Expenses</th>
                  <th className="py-3 px-3 font-medium hidden lg:table-cell">Notes &amp; Events</th>
                  <th className="py-3 px-5 font-medium text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {monthRecords.map((r) => {
                  const exp = expByDate.get(r.dateKey);
                  const linkedEvents = r.eventIds
                    .map((id) => eventMap.get(id))
                    .filter(Boolean)
                    .join(', ');
                  return (
                    <tr key={r.dateKey} className="hover:bg-slate-50/80 transition-colors">
                      <td className="py-3.5 px-5 align-top whitespace-nowrap">
                        <p className="font-mono font-semibold text-ink">
                          {formatDateShort(r.dateKey)}
                        </p>
                        <p className={`text-xs mt-0.5 ${r.isShopClosed ? 'text-amber-700 font-medium' : 'text-subtle'}`}>
                          {getDayTypeLabel(r.dayType)}
                        </p>
                      </td>
                      <td className="py-3.5 px-3 align-top font-mono font-semibold text-ink tabular-nums whitespace-nowrap">
                        {r.isShopClosed ? 'Closed' : formatINR(r.sales.totalPaise)}
                      </td>
                      <td className="py-3.5 px-3 align-top text-xs text-muted hidden md:table-cell font-mono tabular-nums whitespace-nowrap">
                        {r.isShopClosed ? (
                          '—'
                        ) : (
                          <>
                            {formatINR(r.sales.cashPaise)} · {formatINR(r.sales.upiPaise)} ·{' '}
                            <span className={r.sales.creditPaise > 0 ? 'text-amber-700 font-medium' : ''}>
                              {formatINR(r.sales.creditPaise)}
                            </span>
                          </>
                        )}
                      </td>
                      <td className="py-3.5 px-3 align-top text-right font-mono tabular-nums whitespace-nowrap">
                        <p className="text-ink font-medium">{formatINR(exp?.total ?? 0)}</p>
                        {exp && exp.stock > 0 && (
                          <p className="text-[11px] text-subtle">
                            Stock {formatINR(exp.stock)}
                          </p>
                        )}
                      </td>
                      <td className="py-3.5 px-3 align-top hidden lg:table-cell max-w-xs">
                        {linkedEvents && (
                          <p className="text-xs font-semibold text-brand truncate">
                            {linkedEvents}
                          </p>
                        )}
                        <p className="text-xs text-muted truncate mt-0.5">
                          {r.notes || 'No notes'}
                        </p>
                      </td>
                      <td className="py-3.5 px-5 align-top text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => onOpenRecordModal(r.dateKey)}
                            className="p-2 rounded-lg text-muted hover:text-ink hover:bg-slate-100 transition-colors cursor-pointer"
                            aria-label={`Edit record for ${r.dateKey}`}
                          >
                            <Pencil className="w-4 h-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteDate(r.dateKey)}
                            className="p-2 rounded-lg text-muted hover:text-red-700 hover:bg-red-50 transition-colors cursor-pointer"
                            aria-label={`Delete record for ${r.dateKey}`}
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      <ConfirmDialog
        open={Boolean(confirmDeleteDate)}
        title="Delete daily record?"
        message={`This will permanently remove the sales record for ${
          confirmDeleteDate ? formatDateShort(confirmDeleteDate) : ''
        }. Individual expense entries on this date will remain intact.`}
        confirmLabel="Delete record"
        loading={deleting}
        onConfirm={handleConfirmDelete}
        onCancel={() => setConfirmDeleteDate(null)}
      />
    </div>
  );
}
