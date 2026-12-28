import { useEffect, useState } from 'react';
import { X, AlertCircle } from 'lucide-react';
import { useLedger } from '../context/LedgerContext';
import { EVENT_TYPES, type EventType, type ShopEvent } from '../types';
import { getTodayDateKey } from '../utils/format';

interface EventModalProps {
  open: boolean;
  editingEvent?: ShopEvent | null;
  onClose: () => void;
}

export function EventModal({ open, editingEvent, onClose }: EventModalProps) {
  const { saveEventItem } = useLedger();
  const [name, setName] = useState('');
  const [type, setType] = useState<EventType>('festival');
  const [startDateKey, setStartDateKey] = useState(getTodayDateKey());
  const [endDateKey, setEndDateKey] = useState(getTodayDateKey());
  const [description, setDescription] = useState('');
  const [notes, setNotes] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setError(null);
    if (editingEvent) {
      setName(editingEvent.name);
      setType(editingEvent.type);
      setStartDateKey(editingEvent.startDateKey);
      setEndDateKey(editingEvent.endDateKey);
      setDescription(editingEvent.description);
      setNotes(editingEvent.notes);
    } else {
      const today = getTodayDateKey();
      setName('');
      setType('festival');
      setStartDateKey(today);
      setEndDateKey(today);
      setDescription('');
      setNotes('');
    }
  }, [open, editingEvent]);

  if (!open) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) {
      setError('Please enter an event name.');
      return;
    }
    if (startDateKey > endDateKey) {
      setError('End date must be on or after the start date.');
      return;
    }
    setSaving(true);
    setError(null);
    try {
      await saveEventItem(
        {
          name: name.trim(),
          type,
          startDateKey,
          endDateKey,
          description: description.trim(),
          notes: notes.trim(),
        },
        editingEvent?.id
      );
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not save event.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-900/45 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="event-modal-title"
    >
      <form
        onSubmit={handleSubmit}
        className="w-full max-w-lg bg-surface rounded-t-2xl sm:rounded-2xl border border-line shadow-xl overflow-hidden"
      >
        <div className="px-6 py-4 border-b border-line flex items-center justify-between">
          <h2 id="event-modal-title" className="text-lg font-bold text-ink">
            {editingEvent ? 'Edit Event' : 'Add Festival or Season'}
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

          <div>
            <label htmlFor="ev-name" className="block text-sm font-semibold text-ink mb-1">
              Event name
            </label>
            <input
              id="ev-name"
              type="text"
              required
              maxLength={120}
              placeholder="e.g. Sankranti 2027, Diwali 2026, School Reopening"
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-lg border border-line text-sm focus:outline-none focus:ring-2 focus:ring-brand/30"
            />
          </div>

          <div>
            <label htmlFor="ev-type" className="block text-sm font-semibold text-ink mb-1">
              Type
            </label>
            <select
              id="ev-type"
              value={type}
              onChange={(e) => setType(e.target.value as EventType)}
              className="w-full px-3.5 py-2.5 rounded-lg border border-line text-sm bg-surface focus:outline-none focus:ring-2 focus:ring-brand/30"
            >
              {EVENT_TYPES.map((t) => (
                <option key={t.value} value={t.value}>
                  {t.label}
                </option>
              ))}
            </select>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div>
              <label htmlFor="ev-start" className="block text-sm font-semibold text-ink mb-1">
                Start date
              </label>
              <input
                id="ev-start"
                type="date"
                required
                value={startDateKey}
                onChange={(e) => setStartDateKey(e.target.value)}
                className="w-full px-3 py-2.5 rounded-lg border border-line text-sm font-mono focus:outline-none focus:ring-2 focus:ring-brand/30"
              />
            </div>
            <div>
              <label htmlFor="ev-end" className="block text-sm font-semibold text-ink mb-1">
                End date
              </label>
              <input
                id="ev-end"
                type="date"
                required
                value={endDateKey}
                onChange={(e) => setEndDateKey(e.target.value)}
                className="w-full px-3 py-2.5 rounded-lg border border-line text-sm font-mono focus:outline-none focus:ring-2 focus:ring-brand/30"
              />
            </div>
          </div>

          <div>
            <label htmlFor="ev-desc" className="block text-sm font-semibold text-ink mb-1">
              Description
            </label>
            <input
              id="ev-desc"
              type="text"
              maxLength={500}
              placeholder="e.g. Peak festive sales period for groceries and gifts"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-lg border border-line text-sm focus:outline-none focus:ring-2 focus:ring-brand/30"
            />
          </div>

          <div>
            <label htmlFor="ev-notes" className="block text-sm font-semibold text-ink mb-1">
              Optional notes
            </label>
            <textarea
              id="ev-notes"
              rows={2}
              maxLength={500}
              placeholder="Stocking reminders or supplier notes..."
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              className="w-full px-3.5 py-2 rounded-lg border border-line text-sm focus:outline-none focus:ring-2 focus:ring-brand/30 resize-none"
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
            {saving ? 'Saving...' : editingEvent ? 'Update Event' : 'Save Event'}
          </button>
        </div>
      </form>
    </div>
  );
}
