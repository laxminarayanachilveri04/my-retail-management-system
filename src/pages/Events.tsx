import { useMemo, useState } from 'react';
import { Plus, Pencil, Trash2, CalendarRange } from 'lucide-react';
import { useLedger } from '../context/LedgerContext';
import { EventModal } from '../components/EventModal';
import { ConfirmDialog } from '../components/ConfirmDialog';
import type { ShopEvent } from '../types';
import { computeEventPerformances } from '../utils/calculations';
import { formatDateShort, formatINR, getEventTypeLabel } from '../utils/format';

export function Events() {
  const { events, records, expenses, deleteEventItem } = useLedger();
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<ShopEvent | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [deleting, setDeleting] = useState(false);

  const { performances, normalAvgDailySalesPaise } = useMemo(
    () => computeEventPerformances(events, records, expenses),
    [events, records, expenses]
  );

  const handleConfirmDelete = async () => {
    if (!confirmDeleteId) return;
    setDeleting(true);
    try {
      await deleteEventItem(confirmDeleteId);
      setConfirmDeleteId(null);
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Header bar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <p className="text-sm text-muted">
            Normal non-event average daily sales:{' '}
            <span className="font-mono font-semibold text-ink tabular-nums">
              {normalAvgDailySalesPaise > 0 ? formatINR(normalAvgDailySalesPaise) : 'Not enough data yet'}
            </span>
          </p>
        </div>
        <button
          type="button"
          onClick={() => {
            setEditing(null);
            setModalOpen(true);
          }}
          className="self-start sm:self-auto inline-flex items-center gap-1.5 px-4 py-2.5 rounded-lg bg-brand text-white text-sm font-semibold hover:bg-brand-hover transition-colors whitespace-nowrap cursor-pointer"
        >
          <Plus className="w-4 h-4" />
          Add Festival or Season
        </button>
      </div>

      {performances.length === 0 ? (
        <div className="bg-surface border border-line rounded-xl p-10 text-center">
          <CalendarRange className="w-9 h-9 text-subtle mx-auto mb-3" />
          <h2 className="text-lg font-bold text-ink">No events created yet</h2>
          <p className="text-sm text-subtle mt-1 mb-5 max-w-md mx-auto">
            Add festivals (Sankranti, Diwali), seasons (Summer, School reopening), or local occasions to measure their real sales impact.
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
            Create First Event
          </button>
        </div>
      ) : (
        <div className="grid md:grid-cols-2 gap-5">
          {performances.map((p) => (
            <article
              key={p.event.id}
              className="bg-surface border border-line rounded-xl p-5 flex flex-col justify-between gap-5"
            >
              <div>
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="text-xs font-medium text-brand">
                      {getEventTypeLabel(p.event.type)}
                    </p>
                    <h3 className="text-lg font-bold text-ink mt-0.5 truncate">
                      {p.event.name}
                    </h3>
                    <p className="text-xs font-mono text-subtle mt-1">
                      {formatDateShort(p.event.startDateKey)} – {formatDateShort(p.event.endDateKey)}
                    </p>
                  </div>
                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      onClick={() => {
                        setEditing(p.event);
                        setModalOpen(true);
                      }}
                      className="p-2 rounded-lg text-muted hover:text-ink hover:bg-slate-100 cursor-pointer"
                      aria-label={`Edit ${p.event.name}`}
                    >
                      <Pencil className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmDeleteId(p.event.id)}
                      className="p-2 rounded-lg text-muted hover:text-red-700 hover:bg-red-50 cursor-pointer"
                      aria-label={`Delete ${p.event.name}`}
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>

                {p.event.description && (
                  <p className="text-sm text-muted mt-3 leading-relaxed">{p.event.description}</p>
                )}
              </div>

              <div className="pt-4 border-t border-line space-y-3">
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 text-sm">
                  <div>
                    <p className="text-xs text-subtle">Total sales</p>
                    <p className="font-mono font-semibold text-ink tabular-nums mt-0.5">
                      {p.openDays > 0 ? formatINR(p.totalSalesPaise) : '—'}
                    </p>
                  </div>
                  <div>
                    <p className="text-xs text-subtle">Avg daily sales</p>
                    <p className="font-mono font-semibold text-ink tabular-nums mt-0.5">
                      {p.openDays > 0 ? formatINR(p.avgDailySalesPaise) : '—'}
                    </p>
                  </div>
                  <div>
                    <p className="text-xs text-subtle">Avg daily surplus</p>
                    <p
                      className={`font-mono font-semibold tabular-nums mt-0.5 ${
                        p.openDays === 0
                          ? 'text-subtle'
                          : p.avgDailySurplusPaise < 0
                          ? 'text-red-700'
                          : 'text-emerald-700'
                      }`}
                    >
                      {p.openDays > 0 ? formatINR(p.avgDailySurplusPaise) : '—'}
                    </p>
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-subtle pt-1">
                  <span>
                    {p.openDays} open day{p.openDays === 1 ? '' : 's'}
                    {p.closedDays > 0 ? ` · ${p.closedDays} closed` : ''}
                    {p.openDays > 0 ? ` · avg exp ${formatINR(p.avgDailyOperatingExpPaise)}/day` : ''}
                  </span>
                  {p.vsNormalPercent !== null && (
                    <span
                      className={`font-mono font-semibold tabular-nums ${
                        p.vsNormalPercent >= 0 ? 'text-emerald-700' : 'text-red-700'
                      }`}
                    >
                      {p.vsNormalPercent >= 0 ? '+' : ''}
                      {p.vsNormalPercent.toFixed(1)}% vs normal days
                    </span>
                  )}
                </div>

                {p.previousYearEvent && p.yoyPercent !== null && (
                  <p className="text-xs text-muted pt-2 border-t border-line/70 font-mono tabular-nums">
                    vs {p.previousYearEvent.name} ({formatINR(p.previousYearAvgSalesPaise ?? 0)}/day):{' '}
                    <span className={p.yoyPercent >= 0 ? 'text-emerald-700 font-semibold' : 'text-red-700 font-semibold'}>
                      {p.yoyPercent >= 0 ? '+' : ''}
                      {p.yoyPercent.toFixed(1)}% YoY
                    </span>
                  </p>
                )}
              </div>
            </article>
          ))}
        </div>
      )}

      <EventModal
        open={modalOpen}
        editingEvent={editing}
        onClose={() => {
          setModalOpen(false);
          setEditing(null);
        }}
      />

      <ConfirmDialog
        open={Boolean(confirmDeleteId)}
        title="Delete event?"
        message="This removes the festival or season period. Your daily sales records will not be deleted."
        confirmLabel="Delete event"
        loading={deleting}
        onConfirm={handleConfirmDelete}
        onCancel={() => setConfirmDeleteId(null)}
      />
    </div>
  );
}
