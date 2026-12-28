import { useEffect, useMemo, useState } from 'react';
import { X, Plus, Trash2, Check, CalendarRange, AlertCircle } from 'lucide-react';
import { useLedger } from '../context/LedgerContext';
import {
  DAY_TYPES,
  EVENT_TYPES,
  EXPENSE_CATEGORIES,
  EXPENSE_TYPES,
  PAYMENT_METHODS,
  type DayType,
  type EventType,
  type ExpenseCategory,
  type ExpenseType,
  type PaymentMethod,
} from '../types';
import {
  formatDateWithWeekday,
  formatINR,
  getCategoryLabel,
  getExpenseTypeLabel,
  getPaymentMethodLabel,
  getTodayDateKey,
  paiseToRupeeInput,
  rupeesToPaise,
} from '../utils/format';

interface DailyRecordModalProps {
  open: boolean;
  initialDateKey?: string;
  onClose: () => void;
}

export function DailyRecordModal({
  open,
  initialDateKey,
  onClose,
}: DailyRecordModalProps) {
  const { records, expenses, events, saveRecord, saveExpenseItem, deleteExpenseItem, saveEventItem } = useLedger();

  const [dateKey, setDateKey] = useState(initialDateKey || getTodayDateKey());
  const [isShopClosed, setIsShopClosed] = useState(false);
  const [cash, setCash] = useState('');
  const [upi, setUpi] = useState('');
  const [credit, setCredit] = useState('');
  const [other, setOther] = useState('');
  const [targetTotal, setTargetTotal] = useState('');
  const [notes, setNotes] = useState('');
  const [dayType, setDayType] = useState<DayType>('normal');
  const [eventIds, setEventIds] = useState<string[]>([]);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Quick inline expense creation
  const [showExpForm, setShowExpForm] = useState(false);
  const [expCategory, setExpCategory] = useState<ExpenseCategory>('transportation');
  const [expType, setExpType] = useState<ExpenseType>('operating');
  const [expMethod, setExpMethod] = useState<PaymentMethod>('cash');
  const [expAmount, setExpAmount] = useState('');
  const [expDesc, setExpDesc] = useState('');
  const [addingExp, setAddingExp] = useState(false);

  // Quick inline event creation
  const [showEventForm, setShowEventForm] = useState(false);
  const [newEventName, setNewEventName] = useState('');
  const [newEventType, setNewEventType] = useState<EventType>('festival');
  const [newEventStart, setNewEventStart] = useState('');
  const [newEventEnd, setNewEventEnd] = useState('');
  const [addingEvent, setAddingEvent] = useState(false);

  useEffect(() => {
    if (open) {
      const start = initialDateKey || getTodayDateKey();
      setDateKey(start);
      setShowExpForm(false);
      setShowEventForm(false);
      setError(null);
    }
  }, [open, initialDateKey]);

  const existingRecord = useMemo(
    () => records.find((r) => r.dateKey === dateKey) ?? null,
    [records, dateKey]
  );

  // Load existing record whenever dateKey changes (prevents duplicate records)
  useEffect(() => {
    if (!open) return;
    setError(null);
    if (existingRecord) {
      setIsShopClosed(existingRecord.isShopClosed);
      setCash(paiseToRupeeInput(existingRecord.sales.cashPaise));
      setUpi(paiseToRupeeInput(existingRecord.sales.upiPaise));
      setCredit(paiseToRupeeInput(existingRecord.sales.creditPaise));
      setOther(paiseToRupeeInput(existingRecord.sales.otherPaise));
      setTargetTotal(paiseToRupeeInput(existingRecord.sales.totalPaise));
      setNotes(existingRecord.notes);
      setDayType(existingRecord.dayType);
      setEventIds(existingRecord.eventIds || []);
    } else {
      setIsShopClosed(false);
      setCash('');
      setUpi('');
      setCredit('');
      setOther('');
      setTargetTotal('');
      setNotes('');
      setDayType('normal');
      const overlapping = events
        .filter((ev) => ev.startDateKey <= dateKey && ev.endDateKey >= dateKey)
        .map((ev) => ev.id)
        .slice(0, 10);
      setEventIds(overlapping);
      if (overlapping.length > 0) {
        const firstEv = events.find((e) => e.id === overlapping[0]);
        if (firstEv) {
          setDayType(firstEv.type === 'festival' ? 'festival' : firstEv.type === 'special' ? 'special' : 'seasonal');
        }
      }
    }
    setNewEventStart(dateKey);
    setNewEventEnd(dateKey);
  }, [open, dateKey, existingRecord, events]);

  const dayExpenses = useMemo(
    () => expenses.filter((e) => e.dateKey === dateKey),
    [expenses, dateKey]
  );

  if (!open) return null;

  const cashPaise = isShopClosed ? 0 : rupeesToPaise(cash);
  const upiPaise = isShopClosed ? 0 : rupeesToPaise(upi);
  const creditPaise = isShopClosed ? 0 : rupeesToPaise(credit);
  const otherPaise = isShopClosed ? 0 : rupeesToPaise(other);

  const invalidNumber =
    cashPaise < 0 || upiPaise < 0 || creditPaise < 0 || otherPaise < 0;

  const computedTotalPaise = invalidNumber
    ? 0
    : cashPaise + upiPaise + creditPaise + otherPaise;

  const targetTotalPaise =
    !isShopClosed && targetTotal.trim() ? rupeesToPaise(targetTotal) : computedTotalPaise;
  const differencePaise =
    targetTotalPaise >= 0 && !invalidNumber ? targetTotalPaise - computedTotalPaise : 0;

  const totalDayExpensesPaise = dayExpenses.reduce((s, e) => s + e.amountPaise, 0);

  const handleToggleClosed = (closed: boolean) => {
    setIsShopClosed(closed);
    if (closed) {
      setDayType('closed');
    } else if (dayType === 'closed') {
      setDayType('normal');
    }
  };

  const toggleEvent = (id: string) => {
    setEventIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : prev.length < 10 ? [...prev, id] : prev
    );
  };

  const handleAddInlineExpense = async () => {
    const amtPaise = rupeesToPaise(expAmount);
    if (amtPaise <= 0) {
      setError('Enter a valid expense amount greater than ₹0.');
      return;
    }
    setAddingExp(true);
    setError(null);
    try {
      await saveExpenseItem({
        dateKey,
        category: expCategory,
        expenseType: expType,
        paymentMethod: expMethod,
        amountPaise: amtPaise,
        description: expDesc.trim() || getCategoryLabel(expCategory),
      });
      setExpAmount('');
      setExpDesc('');
      setShowExpForm(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not add expense.');
    } finally {
      setAddingExp(false);
    }
  };

  const handleAddInlineEvent = async () => {
    if (!newEventName.trim()) {
      setError('Enter an event name.');
      return;
    }
    setAddingEvent(true);
    setError(null);
    try {
      const id = await saveEventItem({
        name: newEventName.trim(),
        type: newEventType,
        startDateKey: newEventStart || dateKey,
        endDateKey: newEventEnd || dateKey,
        description: '',
        notes: '',
      });
      setEventIds((prev) => (prev.length < 10 ? [...prev, id] : prev));
      if (!isShopClosed) {
        setDayType(newEventType === 'festival' ? 'festival' : newEventType === 'special' ? 'special' : 'seasonal');
      }
      setNewEventName('');
      setShowEventForm(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not create event.');
    } finally {
      setAddingEvent(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (invalidNumber) {
      setError('Sales amounts cannot be negative.');
      return;
    }
    if (!isShopClosed && targetTotal.trim() && differencePaise !== 0) {
      setError(
        `Payment breakdown does not match Total Sales (${formatINR(Math.abs(differencePaise))} ${
          differencePaise > 0 ? 'remaining to assign' : 'over total'
        }).`
      );
      return;
    }

    setSaving(true);
    try {
      await saveRecord(
        {
          dateKey,
          isShopClosed,
          sales: {
            totalPaise: computedTotalPaise,
            cashPaise,
            upiPaise,
            creditPaise,
            otherPaise,
          },
          notes,
          dayType: isShopClosed ? 'closed' : dayType,
          eventIds,
        },
        Boolean(existingRecord)
      );
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not save daily record.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-900/45 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="daily-record-modal-title"
    >
      <form
        onSubmit={handleSubmit}
        className="w-full max-w-2xl bg-surface rounded-t-2xl sm:rounded-2xl border border-line max-h-[92vh] flex flex-col overflow-hidden shadow-xl"
      >
        {/* Header */}
        <div className="px-5 sm:px-6 py-4 border-b border-line flex items-center justify-between gap-4 shrink-0">
          <div>
            <h2 id="daily-record-modal-title" className="text-lg font-bold text-ink">
              {existingRecord ? 'Edit Daily Record' : 'Add Daily Record'}
            </h2>
            <p className="text-xs text-subtle mt-0.5">{formatDateWithWeekday(dateKey)}</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-lg text-subtle hover:text-ink hover:bg-slate-100 transition-colors cursor-pointer"
            aria-label="Close modal"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Scrollable body */}
        <div className="flex-1 overflow-y-auto px-5 sm:px-6 py-5 space-y-6">
          {error && (
            <div className="flex items-start gap-2.5 p-3 rounded-lg bg-red-50 border border-red-200 text-red-800 text-sm">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}

          {/* Date + Closed toggle */}
          <div className="grid sm:grid-cols-2 gap-4 items-end">
            <div>
              <label htmlFor="rec-date" className="block text-sm font-semibold text-ink mb-1.5">
                Business date
              </label>
              <input
                id="rec-date"
                type="date"
                value={dateKey}
                onChange={(e) => e.target.value && setDateKey(e.target.value)}
                required
                className="w-full px-3.5 py-2.5 rounded-lg border border-line bg-surface text-sm font-mono text-ink focus:outline-none focus:ring-2 focus:ring-brand/30 focus:border-brand"
              />
              {existingRecord && (
                <p className="text-xs text-amber-700 mt-1">
                  A record already exists for this date — saving will update it.
                </p>
              )}
            </div>

            <div className="flex items-center justify-between gap-3 px-4 py-2.5 rounded-lg border border-line bg-slate-50/70">
              <div>
                <p className="text-sm font-semibold text-ink">Shop closed</p>
                <p className="text-xs text-subtle">Holiday or weekly off</p>
              </div>
              <button
                type="button"
                role="switch"
                aria-checked={isShopClosed}
                onClick={() => handleToggleClosed(!isShopClosed)}
                className={`relative w-12 h-7 rounded-full transition-colors cursor-pointer shrink-0 ${
                  isShopClosed ? 'bg-amber-600' : 'bg-slate-300'
                }`}
              >
                <span
                  className={`block w-5 h-5 rounded-full bg-white shadow-sm transform transition-transform ${
                    isShopClosed ? 'translate-x-6' : 'translate-x-1'
                  }`}
                />
              </button>
            </div>
          </div>

          {/* Sales breakdown */}
          {!isShopClosed ? (
            <div className="space-y-4">
              <div className="flex items-end justify-between gap-4 border-b border-line pb-2">
                <div>
                  <h3 className="text-sm font-bold text-ink">Sales &amp; Payment Breakdown</h3>
                  <p className="text-xs text-subtle mt-0.5">
                    Enter cash, UPI, credit, and other payments received today.
                  </p>
                </div>
                <div className="text-right shrink-0">
                  <p className="text-xs text-subtle">Calculated total</p>
                  <p className="text-xl font-mono font-semibold text-brand tabular-nums">
                    {formatINR(computedTotalPaise)}
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <div>
                  <label htmlFor="sales-cash" className="block text-xs font-semibold text-muted mb-1">
                    Cash (₹)
                  </label>
                  <input
                    id="sales-cash"
                    type="number"
                    inputMode="decimal"
                    min="0"
                    step="0.01"
                    placeholder="0"
                    value={cash}
                    onChange={(e) => setCash(e.target.value)}
                    className="w-full px-3 py-2.5 rounded-lg border border-line text-base font-mono tabular-nums text-ink focus:outline-none focus:ring-2 focus:ring-brand/30 focus:border-brand"
                  />
                </div>
                <div>
                  <label htmlFor="sales-upi" className="block text-xs font-semibold text-muted mb-1">
                    UPI (₹)
                  </label>
                  <input
                    id="sales-upi"
                    type="number"
                    inputMode="decimal"
                    min="0"
                    step="0.01"
                    placeholder="0"
                    value={upi}
                    onChange={(e) => setUpi(e.target.value)}
                    className="w-full px-3 py-2.5 rounded-lg border border-line text-base font-mono tabular-nums text-ink focus:outline-none focus:ring-2 focus:ring-brand/30 focus:border-brand"
                  />
                </div>
                <div>
                  <label htmlFor="sales-credit" className="block text-xs font-semibold text-muted mb-1">
                    Credit (₹)
                  </label>
                  <input
                    id="sales-credit"
                    type="number"
                    inputMode="decimal"
                    min="0"
                    step="0.01"
                    placeholder="0"
                    value={credit}
                    onChange={(e) => setCredit(e.target.value)}
                    className="w-full px-3 py-2.5 rounded-lg border border-line text-base font-mono tabular-nums text-ink focus:outline-none focus:ring-2 focus:ring-brand/30 focus:border-brand"
                  />
                </div>
                <div>
                  <label htmlFor="sales-other" className="block text-xs font-semibold text-muted mb-1">
                    Other (₹)
                  </label>
                  <input
                    id="sales-other"
                    type="number"
                    inputMode="decimal"
                    min="0"
                    step="0.01"
                    placeholder="0"
                    value={other}
                    onChange={(e) => setOther(e.target.value)}
                    className="w-full px-3 py-2.5 rounded-lg border border-line text-base font-mono tabular-nums text-ink focus:outline-none focus:ring-2 focus:ring-brand/30 focus:border-brand"
                  />
                </div>
              </div>

              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pt-1">
                <div className="flex items-center gap-2">
                  <label htmlFor="sales-target" className="text-xs text-muted whitespace-nowrap">
                    Optional counter total check (₹):
                  </label>
                  <input
                    id="sales-target"
                    type="number"
                    inputMode="decimal"
                    min="0"
                    step="0.01"
                    placeholder="Match total"
                    value={targetTotal}
                    onChange={(e) => setTargetTotal(e.target.value)}
                    className="w-32 px-2.5 py-1.5 rounded-md border border-line text-sm font-mono tabular-nums text-ink focus:outline-none focus:ring-2 focus:ring-brand/30"
                  />
                </div>
                {targetTotal.trim() && (
                  <p
                    className={`text-xs font-medium font-mono tabular-nums ${
                      differencePaise === 0 ? 'text-emerald-700' : 'text-red-700'
                    }`}
                  >
                    {differencePaise === 0
                      ? 'Breakdown matches total'
                      : `${formatINR(Math.abs(differencePaise))} ${
                          differencePaise > 0 ? 'unassigned' : 'over total'
                        }`}
                  </p>
                )}
              </div>
            </div>
          ) : (
            <div className="p-4 rounded-xl bg-amber-50/70 border border-amber-200 text-sm text-amber-900">
              Marked as <strong>Shop closed</strong>. Sales are locked at ₹0 so this day is not counted as missing or low-sales.
            </div>
          )}

          {/* Linked Expenses for this date */}
          <div className="space-y-3 pt-2 border-t border-line">
            <div className="flex items-center justify-between gap-3">
              <div>
                <h3 className="text-sm font-bold text-ink">
                  Expenses on this date ({dayExpenses.length})
                </h3>
                <p className="text-xs text-subtle mt-0.5 tabular-nums">
                  Total recorded: <span className="font-mono font-medium text-ink">{formatINR(totalDayExpensesPaise)}</span>
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowExpForm((v) => !v)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-line text-xs font-semibold text-ink hover:bg-slate-50 transition-colors whitespace-nowrap cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                {showExpForm ? 'Cancel' : 'Add Expense'}
              </button>
            </div>

            {showExpForm && (
              <div className="p-4 rounded-xl bg-slate-50 border border-line space-y-3">
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                  <div>
                    <label className="block text-xs font-medium text-muted mb-1">Amount (₹)</label>
                    <input
                      type="number"
                      inputMode="decimal"
                      min="0.01"
                      step="0.01"
                      placeholder="300"
                      value={expAmount}
                      onChange={(e) => setExpAmount(e.target.value)}
                      className="w-full px-2.5 py-2 rounded-lg border border-line bg-surface text-sm font-mono tabular-nums"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-muted mb-1">Category</label>
                    <select
                      value={expCategory}
                      onChange={(e) => {
                        const val = e.target.value as ExpenseCategory;
                        setExpCategory(val);
                        const meta = EXPENSE_CATEGORIES.find((c) => c.value === val);
                        if (meta) setExpType(meta.defaultType);
                      }}
                      className="w-full px-2.5 py-2 rounded-lg border border-line bg-surface text-sm"
                    >
                      {EXPENSE_CATEGORIES.map((c) => (
                        <option key={c.value} value={c.value}>
                          {c.label}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-muted mb-1">Type</label>
                    <select
                      value={expType}
                      onChange={(e) => setExpType(e.target.value as ExpenseType)}
                      className="w-full px-2.5 py-2 rounded-lg border border-line bg-surface text-sm"
                    >
                      {EXPENSE_TYPES.map((t) => (
                        <option key={t.value} value={t.value}>
                          {t.label}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-muted mb-1">Paid by</label>
                    <select
                      value={expMethod}
                      onChange={(e) => setExpMethod(e.target.value as PaymentMethod)}
                      className="w-full px-2.5 py-2 rounded-lg border border-line bg-surface text-sm"
                    >
                      {PAYMENT_METHODS.map((m) => (
                        <option key={m.value} value={m.value}>
                          {m.label}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
                <div className="flex flex-col sm:flex-row gap-2">
                  <input
                    type="text"
                    placeholder="Short description (e.g. Auto transport, supplier restock)"
                    value={expDesc}
                    maxLength={300}
                    onChange={(e) => setExpDesc(e.target.value)}
                    className="flex-1 px-3 py-2 rounded-lg border border-line bg-surface text-sm"
                  />
                  <button
                    type="button"
                    onClick={handleAddInlineExpense}
                    disabled={addingExp}
                    className="px-4 py-2 rounded-lg bg-ink text-white text-xs font-semibold hover:bg-slate-800 transition-colors whitespace-nowrap disabled:opacity-60 cursor-pointer"
                  >
                    {addingExp ? 'Saving...' : 'Save Expense'}
                  </button>
                </div>
              </div>
            )}

            {dayExpenses.length > 0 && (
              <div className="divide-y divide-line border border-line rounded-xl overflow-hidden">
                {dayExpenses.map((ex) => (
                  <div
                    key={ex.id}
                    className="px-3.5 py-2.5 flex items-center justify-between gap-3 bg-surface text-sm"
                  >
                    <div className="min-w-0">
                      <p className="font-medium text-ink truncate">
                        {ex.description || getCategoryLabel(ex.category)}
                      </p>
                      <p className="text-xs text-subtle">
                        {getCategoryLabel(ex.category)} · {getExpenseTypeLabel(ex.expenseType)} · {getPaymentMethodLabel(ex.paymentMethod)}
                      </p>
                    </div>
                    <div className="flex items-center gap-3 shrink-0">
                      <span className="font-mono font-medium text-ink tabular-nums">
                        {formatINR(ex.amountPaise)}
                      </span>
                      <button
                        type="button"
                        onClick={() => deleteExpenseItem(ex.id)}
                        className="p-1.5 text-subtle hover:text-red-700 rounded-md hover:bg-red-50 transition-colors cursor-pointer"
                        aria-label="Delete expense"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Day type & Festivals / Seasons */}
          <div className="space-y-3 pt-2 border-t border-line">
            <div className="flex items-center justify-between gap-3">
              <h3 className="text-sm font-bold text-ink">Day Type &amp; Events</h3>
              <button
                type="button"
                onClick={() => setShowEventForm((v) => !v)}
                className="inline-flex items-center gap-1.5 text-xs font-semibold text-brand hover:text-brand-hover cursor-pointer"
              >
                <CalendarRange className="w-3.5 h-3.5" />
                {showEventForm ? 'Cancel' : 'New event'}
              </button>
            </div>

            {!isShopClosed && (
              <div className="flex flex-wrap gap-2">
                {DAY_TYPES.filter((d) => d.value !== 'closed').map((dt) => (
                  <button
                    key={dt.value}
                    type="button"
                    onClick={() => setDayType(dt.value)}
                    className={`px-3 py-1.5 rounded-lg text-xs font-semibold border transition-colors whitespace-nowrap cursor-pointer ${
                      dayType === dt.value
                        ? 'bg-brand-soft/70 border-brand text-brand-ink'
                        : 'bg-surface border-line text-muted hover:text-ink'
                    }`}
                  >
                    {dt.label}
                  </button>
                ))}
              </div>
            )}

            {showEventForm && (
              <div className="p-3.5 rounded-xl bg-slate-50 border border-line space-y-2.5">
                <div className="grid sm:grid-cols-2 gap-2.5">
                  <input
                    type="text"
                    placeholder="Event name (e.g. Diwali 2026)"
                    value={newEventName}
                    maxLength={120}
                    onChange={(e) => setNewEventName(e.target.value)}
                    className="px-3 py-2 rounded-lg border border-line bg-surface text-sm"
                  />
                  <select
                    value={newEventType}
                    onChange={(e) => setNewEventType(e.target.value as EventType)}
                    className="px-3 py-2 rounded-lg border border-line bg-surface text-sm"
                  >
                    {EVENT_TYPES.map((t) => (
                      <option key={t.value} value={t.value}>
                        {t.label}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="grid grid-cols-2 gap-2.5">
                  <input
                    type="date"
                    value={newEventStart}
                    onChange={(e) => setNewEventStart(e.target.value)}
                    className="px-3 py-2 rounded-lg border border-line bg-surface text-xs font-mono"
                  />
                  <input
                    type="date"
                    value={newEventEnd}
                    onChange={(e) => setNewEventEnd(e.target.value)}
                    className="px-3 py-2 rounded-lg border border-line bg-surface text-xs font-mono"
                  />
                </div>
                <div className="flex justify-end">
                  <button
                    type="button"
                    onClick={handleAddInlineEvent}
                    disabled={addingEvent}
                    className="px-3.5 py-1.5 rounded-lg bg-ink text-white text-xs font-semibold hover:bg-slate-800 cursor-pointer disabled:opacity-60"
                  >
                    {addingEvent ? 'Adding...' : 'Create & link event'}
                  </button>
                </div>
              </div>
            )}

            {events.length > 0 && (
              <div className="flex flex-wrap gap-2">
                {events.map((ev) => {
                  const selected = eventIds.includes(ev.id);
                  return (
                    <button
                      key={ev.id}
                      type="button"
                      onClick={() => toggleEvent(ev.id)}
                      className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium border transition-colors cursor-pointer ${
                        selected
                          ? 'bg-teal-50 border-brand text-brand-ink'
                          : 'bg-surface border-line text-muted hover:text-ink'
                      }`}
                    >
                      {selected && <Check className="w-3.5 h-3.5" />}
                      <span>{ev.name}</span>
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          {/* Notes */}
          <div className="pt-2 border-t border-line">
            <label htmlFor="rec-notes" className="block text-sm font-bold text-ink mb-1.5">
              Daily notes
            </label>
            <textarea
              id="rec-notes"
              rows={3}
              maxLength={1000}
              placeholder="Important observations, customer credit reminders, stock shortages, weather impact..."
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-lg border border-line text-sm text-ink focus:outline-none focus:ring-2 focus:ring-brand/30 focus:border-brand resize-none"
            />
          </div>
        </div>

        {/* Footer actions */}
        <div className="px-5 sm:px-6 py-4 border-t border-line bg-slate-50/70 flex items-center justify-end gap-3 shrink-0">
          <button
            type="button"
            onClick={onClose}
            disabled={saving}
            className="px-4 py-2.5 rounded-lg border border-line bg-surface text-sm font-semibold text-ink hover:bg-slate-50 transition-colors cursor-pointer"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={saving}
            className="px-5 py-2.5 rounded-lg bg-brand text-white text-sm font-semibold hover:bg-brand-hover transition-colors disabled:opacity-60 cursor-pointer"
          >
            {saving ? 'Saving...' : existingRecord ? 'Update Record' : 'Save Record'}
          </button>
        </div>
      </form>
    </div>
  );
}
