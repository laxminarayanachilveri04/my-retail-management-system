import { useEffect, useState } from 'react';
import { X, AlertCircle } from 'lucide-react';
import { useLedger } from '../context/LedgerContext';
import {
  EXPENSE_CATEGORIES,
  EXPENSE_TYPES,
  PAYMENT_METHODS,
  type Expense,
  type ExpenseCategory,
  type ExpenseType,
  type PaymentMethod,
} from '../types';
import { getTodayDateKey, paiseToRupeeInput, rupeesToPaise } from '../utils/format';

interface ExpenseModalProps {
  open: boolean;
  editingExpense?: Expense | null;
  defaultDateKey?: string;
  onClose: () => void;
}

export function ExpenseModal({
  open,
  editingExpense,
  defaultDateKey,
  onClose,
}: ExpenseModalProps) {
  const { saveExpenseItem } = useLedger();
  const [dateKey, setDateKey] = useState(getTodayDateKey());
  const [amount, setAmount] = useState('');
  const [category, setCategory] = useState<ExpenseCategory>('transportation');
  const [expenseType, setExpenseType] = useState<ExpenseType>('operating');
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('cash');
  const [description, setDescription] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setError(null);
    if (editingExpense) {
      setDateKey(editingExpense.dateKey);
      setAmount(paiseToRupeeInput(editingExpense.amountPaise));
      setCategory(editingExpense.category);
      setExpenseType(editingExpense.expenseType);
      setPaymentMethod(editingExpense.paymentMethod);
      setDescription(editingExpense.description);
    } else {
      setDateKey(defaultDateKey || getTodayDateKey());
      setAmount('');
      setCategory('transportation');
      setExpenseType('operating');
      setPaymentMethod('cash');
      setDescription('');
    }
  }, [open, editingExpense, defaultDateKey]);

  if (!open) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const amountPaise = rupeesToPaise(amount);
    if (amountPaise <= 0) {
      setError('Please enter an amount greater than ₹0.');
      return;
    }
    setSaving(true);
    setError(null);
    try {
      await saveExpenseItem(
        {
          dateKey,
          amountPaise,
          category,
          expenseType,
          paymentMethod,
          description: description.trim(),
        },
        editingExpense?.id
      );
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not save expense.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-900/45 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="expense-modal-title"
    >
      <form
        onSubmit={handleSubmit}
        className="w-full max-w-lg bg-surface rounded-t-2xl sm:rounded-2xl border border-line shadow-xl overflow-hidden"
      >
        <div className="px-6 py-4 border-b border-line flex items-center justify-between">
          <h2 id="expense-modal-title" className="text-lg font-bold text-ink">
            {editingExpense ? 'Edit Expense' : 'Add Expense'}
          </h2>
          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-lg text-subtle hover:text-ink hover:bg-slate-100 cursor-pointer"
            aria-label="Close"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-6 space-y-4">
          {error && (
            <div className="flex items-start gap-2.5 p-3 rounded-lg bg-red-50 border border-red-200 text-red-800 text-sm">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}

          <div className="grid grid-cols-2 gap-4">
            <div>
              <label htmlFor="exp-date" className="block text-sm font-semibold text-ink mb-1">
                Date
              </label>
              <input
                id="exp-date"
                type="date"
                required
                value={dateKey}
                onChange={(e) => setDateKey(e.target.value)}
                className="w-full px-3 py-2.5 rounded-lg border border-line text-sm font-mono focus:outline-none focus:ring-2 focus:ring-brand/30"
              />
            </div>
            <div>
              <label htmlFor="exp-amount" className="block text-sm font-semibold text-ink mb-1">
                Amount (₹)
              </label>
              <input
                id="exp-amount"
                type="number"
                inputMode="decimal"
                required
                min="0.01"
                step="0.01"
                placeholder="0"
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                className="w-full px-3 py-2.5 rounded-lg border border-line text-base font-mono tabular-nums focus:outline-none focus:ring-2 focus:ring-brand/30"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div>
              <label htmlFor="exp-cat" className="block text-sm font-semibold text-ink mb-1">
                Category
              </label>
              <select
                id="exp-cat"
                value={category}
                onChange={(e) => {
                  const val = e.target.value as ExpenseCategory;
                  setCategory(val);
                  const meta = EXPENSE_CATEGORIES.find((c) => c.value === val);
                  if (meta) setExpenseType(meta.defaultType);
                }}
                className="w-full px-3 py-2.5 rounded-lg border border-line text-sm bg-surface focus:outline-none focus:ring-2 focus:ring-brand/30"
              >
                {EXPENSE_CATEGORIES.map((c) => (
                  <option key={c.value} value={c.value}>
                    {c.label}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label htmlFor="exp-method" className="block text-sm font-semibold text-ink mb-1">
                Payment method
              </label>
              <select
                id="exp-method"
                value={paymentMethod}
                onChange={(e) => setPaymentMethod(e.target.value as PaymentMethod)}
                className="w-full px-3 py-2.5 rounded-lg border border-line text-sm bg-surface focus:outline-none focus:ring-2 focus:ring-brand/30"
              >
                {PAYMENT_METHODS.map((m) => (
                  <option key={m.value} value={m.value}>
                    {m.label}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label className="block text-sm font-semibold text-ink mb-1.5">Expense type</label>
            <div className="space-y-2">
              {EXPENSE_TYPES.map((t) => (
                <label
                  key={t.value}
                  className={`flex items-start gap-3 p-3 rounded-lg border cursor-pointer transition-colors ${
                    expenseType === t.value
                      ? 'border-brand bg-brand-soft/30'
                      : 'border-line hover:bg-slate-50'
                  }`}
                >
                  <input
                    type="radio"
                    name="expenseType"
                    value={t.value}
                    checked={expenseType === t.value}
                    onChange={() => setExpenseType(t.value)}
                    className="mt-1 accent-teal-700"
                  />
                  <div>
                    <p className="text-sm font-semibold text-ink">{t.label}</p>
                    <p className="text-xs text-subtle">{t.hint}</p>
                  </div>
                </label>
              ))}
            </div>
          </div>

          <div>
            <label htmlFor="exp-desc" className="block text-sm font-semibold text-ink mb-1">
              Description
            </label>
            <input
              id="exp-desc"
              type="text"
              maxLength={300}
              placeholder="e.g. Monthly shop electricity bill or rice bags restock"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              className="w-full px-3 py-2.5 rounded-lg border border-line text-sm focus:outline-none focus:ring-2 focus:ring-brand/30"
            />
          </div>
        </div>

        <div className="px-6 py-4 border-t border-line bg-slate-50/70 flex justify-end gap-3">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2.5 rounded-lg border border-line bg-surface text-sm font-semibold text-ink hover:bg-slate-50 cursor-pointer"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={saving}
            className="px-5 py-2.5 rounded-lg bg-brand text-white text-sm font-semibold hover:bg-brand-hover disabled:opacity-60 cursor-pointer"
          >
            {saving ? 'Saving...' : editingExpense ? 'Update Expense' : 'Save Expense'}
          </button>
        </div>
      </form>
    </div>
  );
}
