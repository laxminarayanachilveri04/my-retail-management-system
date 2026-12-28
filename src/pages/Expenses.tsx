import { useMemo, useState } from 'react';
import { Plus, Pencil, Trash2, Search } from 'lucide-react';
import { useLedger } from '../context/LedgerContext';
import { ExpenseModal } from '../components/ExpenseModal';
import { ConfirmDialog } from '../components/ConfirmDialog';
import {
  EXPENSE_CATEGORIES,
  type Expense,
  type ExpenseCategory,
  type ExpenseType,
} from '../types';
import {
  formatDateShort,
  formatINR,
  formatMonthLabel,
  getCategoryLabel,
  getExpenseTypeLabel,
  getMonthBounds,
  getMonthKey,
  getPaymentMethodLabel,
  getTodayDateKey,
} from '../utils/format';

export function Expenses() {
  const { expenses, deleteExpenseItem } = useLedger();
  const [selectedMonth, setSelectedMonth] = useState(getMonthKey(getTodayDateKey()));
  const [typeFilter, setTypeFilter] = useState<'all' | ExpenseType>('all');
  const [catFilter, setCatFilter] = useState<'all' | ExpenseCategory>('all');
  const [search, setSearch] = useState('');
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Expense | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [deleting, setDeleting] = useState(false);

  const bounds = useMemo(() => getMonthBounds(selectedMonth), [selectedMonth]);

  const monthExpenses = useMemo(
    () => expenses.filter((e) => e.dateKey >= bounds.start && e.dateKey <= bounds.end),
    [expenses, bounds]
  );

  const totals = useMemo(() => {
    let operating = 0;
    let stock = 0;
    let other = 0;
    for (const e of monthExpenses) {
      if (e.expenseType === 'operating') operating += e.amountPaise;
      else if (e.expenseType === 'stock_purchase') stock += e.amountPaise;
      else other += e.amountPaise;
    }
    return { operating, stock, other, total: operating + stock + other };
  }, [monthExpenses]);

  const filtered = useMemo(() => {
    return monthExpenses
      .filter((e) => (typeFilter === 'all' ? true : e.expenseType === typeFilter))
      .filter((e) => (catFilter === 'all' ? true : e.category === catFilter))
      .filter((e) => {
        if (!search.trim()) return true;
        const q = search.trim().toLowerCase();
        return (
          e.description.toLowerCase().includes(q) ||
          getCategoryLabel(e.category).toLowerCase().includes(q) ||
          e.dateKey.includes(q)
        );
      });
  }, [monthExpenses, typeFilter, catFilter, search]);

  const handleConfirmDelete = async () => {
    if (!confirmDeleteId) return;
    setDeleting(true);
    try {
      await deleteExpenseItem(confirmDeleteId);
      setConfirmDeleteId(null);
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Summary row distinguishing Operating vs Stock vs Other */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="bg-surface border border-line rounded-xl p-5">
          <p className="text-xs font-medium text-subtle">Operating expenses</p>
          <p className="text-2xl font-mono font-semibold text-ink tabular-nums mt-1">
            {formatINR(totals.operating)}
          </p>
          <p className="text-xs text-subtle mt-1">
            Rent, power, transport, staff, upkeep
          </p>
        </div>
        <div className="bg-surface border border-line rounded-xl p-5">
          <p className="text-xs font-medium text-subtle">Stock purchases</p>
          <p className="text-2xl font-mono font-semibold text-amber-800 tabular-nums mt-1">
            {formatINR(totals.stock)}
          </p>
          <p className="text-xs text-subtle mt-1">
            Inventory bought for resale (tracked separately)
          </p>
        </div>
        <div className="bg-surface border border-line rounded-xl p-5">
          <p className="text-xs font-medium text-subtle">Other &amp; total recorded</p>
          <p className="text-2xl font-mono font-semibold text-ink tabular-nums mt-1">
            {formatINR(totals.total)}
          </p>
          <p className="text-xs text-subtle mt-1 tabular-nums">
            Other: {formatINR(totals.other)} · {formatMonthLabel(selectedMonth)}
          </p>
        </div>
      </div>

      {/* Filters & add */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-3">
          <input
            type="month"
            value={selectedMonth}
            onChange={(e) => e.target.value && setSelectedMonth(e.target.value)}
            aria-label="Filter expenses by month"
            className="px-3 py-2 rounded-lg border border-line bg-surface text-sm font-mono focus:outline-none focus:ring-2 focus:ring-brand/30"
          />
          <select
            value={catFilter}
            onChange={(e) => setCatFilter(e.target.value as 'all' | ExpenseCategory)}
            aria-label="Filter by category"
            className="px-3 py-2 rounded-lg border border-line bg-surface text-sm focus:outline-none focus:ring-2 focus:ring-brand/30"
          >
            <option value="all">All categories</option>
            {EXPENSE_CATEGORIES.map((c) => (
              <option key={c.value} value={c.value}>
                {c.label}
              </option>
            ))}
          </select>
          <div className="relative">
            <Search className="w-4 h-4 text-subtle absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              placeholder="Search description..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="pl-9 pr-3 py-2 rounded-lg border border-line bg-surface text-sm w-48 sm:w-56 focus:outline-none focus:ring-2 focus:ring-brand/30"
            />
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg">
            {(
              [
                { id: 'all', label: 'All' },
                { id: 'operating', label: 'Operating' },
                { id: 'stock_purchase', label: 'Stock' },
                { id: 'other', label: 'Other' },
              ] as const
            ).map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => setTypeFilter(t.id)}
                className={`px-3 py-1.5 rounded-md text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                  typeFilter === t.id ? 'bg-surface text-ink shadow-sm' : 'text-muted hover:text-ink'
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={() => {
              setEditing(null);
              setModalOpen(true);
            }}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-brand text-white text-sm font-semibold hover:bg-brand-hover transition-colors whitespace-nowrap cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            Add Expense
          </button>
        </div>
      </div>

      {/* Expense table */}
      {filtered.length === 0 ? (
        <div className="bg-surface border border-line rounded-xl p-10 text-center">
          <p className="text-base font-bold text-ink">No expenses logged</p>
          <p className="text-sm text-subtle mt-1 mb-5">
            Track shop bills, transportation, and stock restocking clearly for {formatMonthLabel(selectedMonth)}.
          </p>
          <button
            type="button"
            onClick={() => {
              setEditing(null);
              setModalOpen(true);
            }}
            className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-lg bg-brand text-white text-sm font-semibold hover:bg-brand-hover cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            Add Expense
          </button>
        </div>
      ) : (
        <div className="bg-surface border border-line rounded-xl overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-line bg-slate-50/70 text-xs text-subtle text-left">
                  <th className="py-3 px-5 font-medium">Date</th>
                  <th className="py-3 px-3 font-medium">Description</th>
                  <th className="py-3 px-3 font-medium hidden sm:table-cell">Category &amp; Type</th>
                  <th className="py-3 px-3 font-medium hidden md:table-cell">Payment</th>
                  <th className="py-3 px-3 font-medium text-right">Amount</th>
                  <th className="py-3 px-5 font-medium text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {filtered.map((ex) => (
                  <tr key={ex.id} className="hover:bg-slate-50/80 transition-colors">
                    <td className="py-3.5 px-5 font-mono text-ink whitespace-nowrap">
                      {formatDateShort(ex.dateKey)}
                    </td>
                    <td className="py-3.5 px-3">
                      <p className="font-medium text-ink">
                        {ex.description || getCategoryLabel(ex.category)}
                      </p>
                      <p className="text-xs text-subtle sm:hidden mt-0.5">
                        {getCategoryLabel(ex.category)} · {getPaymentMethodLabel(ex.paymentMethod)}
                      </p>
                    </td>
                    <td className="py-3.5 px-3 hidden sm:table-cell whitespace-nowrap">
                      <span className="text-ink">{getCategoryLabel(ex.category)}</span>
                      <span className="text-subtle"> · </span>
                      <span
                        className={`text-xs font-medium ${
                          ex.expenseType === 'stock_purchase' ? 'text-amber-700' : 'text-subtle'
                        }`}
                      >
                        {getExpenseTypeLabel(ex.expenseType)}
                      </span>
                    </td>
                    <td className="py-3.5 px-3 hidden md:table-cell text-muted whitespace-nowrap">
                      {getPaymentMethodLabel(ex.paymentMethod)}
                    </td>
                    <td className="py-3.5 px-3 text-right font-mono font-semibold text-ink tabular-nums whitespace-nowrap">
                      {formatINR(ex.amountPaise)}
                    </td>
                    <td className="py-3.5 px-5 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => {
                            setEditing(ex);
                            setModalOpen(true);
                          }}
                          className="p-2 rounded-lg text-muted hover:text-ink hover:bg-slate-100 cursor-pointer"
                          aria-label="Edit expense"
                        >
                          <Pencil className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteId(ex.id)}
                          className="p-2 rounded-lg text-muted hover:text-red-700 hover:bg-red-50 cursor-pointer"
                          aria-label="Delete expense"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      <ExpenseModal
        open={modalOpen}
        editingExpense={editing}
        onClose={() => {
          setModalOpen(false);
          setEditing(null);
        }}
      />

      <ConfirmDialog
        open={Boolean(confirmDeleteId)}
        title="Delete expense?"
        message="This will permanently delete the selected expenditure entry and recalculate your reports."
        confirmLabel="Delete expense"
        loading={deleting}
        onConfirm={handleConfirmDelete}
        onCancel={() => setConfirmDeleteId(null)}
      />
    </div>
  );
}
