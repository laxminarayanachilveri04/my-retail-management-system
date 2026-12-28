import { format, parseISO, eachDayOfInterval, isValid } from 'date-fns';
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

export const SHOP_TIMEZONE = 'Asia/Kolkata';

/** Returns today's dateKey (YYYY-MM-DD) interpreted in Asia/Kolkata. */
export function getTodayDateKey(): string {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: SHOP_TIMEZONE,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(new Date());
  const y = parts.find((p) => p.type === 'year')?.value ?? '2026';
  const m = parts.find((p) => p.type === 'month')?.value ?? '01';
  const d = parts.find((p) => p.type === 'day')?.value ?? '01';
  return `${y}-${m}-${d}`;
}

export function getMonthKey(dateKey: string): string {
  return dateKey.slice(0, 7);
}

export function formatDateShort(dateKey: string): string {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(dateKey)) return dateKey;
  const parsed = parseISO(dateKey);
  return isValid(parsed) ? format(parsed, 'dd MMM yyyy') : dateKey;
}

export function formatDateDayMonth(dateKey: string): string {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(dateKey)) return dateKey;
  const parsed = parseISO(dateKey);
  return isValid(parsed) ? format(parsed, 'dd MMM') : dateKey;
}

export function formatDateWithWeekday(dateKey: string): string {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(dateKey)) return dateKey;
  const parsed = parseISO(dateKey);
  return isValid(parsed) ? format(parsed, 'EEE, dd MMM yyyy') : dateKey;
}

export function formatMonthLabel(monthKey: string): string {
  if (!/^\d{4}-\d{2}$/.test(monthKey)) return monthKey;
  const parsed = parseISO(`${monthKey}-01`);
  return isValid(parsed) ? format(parsed, 'MMMM yyyy') : monthKey;
}

export function getAllDatesInRange(startDateKey: string, endDateKey: string): string[] {
  if (!startDateKey || !endDateKey || startDateKey > endDateKey) return [];
  const start = parseISO(startDateKey);
  const end = parseISO(endDateKey);
  if (!isValid(start) || !isValid(end)) return [];
  return eachDayOfInterval({ start, end }).map((d) => format(d, 'yyyy-MM-dd'));
}

export function getMonthBounds(monthKey: string): { start: string; end: string } {
  const [yStr, mStr] = monthKey.split('-');
  const y = Number(yStr);
  const m = Number(mStr);
  const lastDay = new Date(y, m, 0).getDate();
  return {
    start: `${yStr}-${mStr}-01`,
    end: `${yStr}-${mStr}-${String(lastDay).padStart(2, '0')}`,
  };
}

/** Converts user-entered rupee string (e.g. "8500.50") to exact integer paise. */
export function rupeesToPaise(input: string | number): number {
  const cleaned = String(input).replace(/,/g, '').trim();
  if (!cleaned) return 0;
  const num = Number(cleaned);
  if (!Number.isFinite(num) || num < 0) return -1;
  return Math.round(num * 100);
}

/** Converts integer paise back to plain editable rupee string. */
export function paiseToRupeeInput(paise: number): string {
  if (!paise) return '';
  return paise % 100 === 0 ? String(paise / 100) : (paise / 100).toFixed(2);
}

const inrWholeFormatter = new Intl.NumberFormat('en-IN', {
  style: 'currency',
  currency: 'INR',
  maximumFractionDigits: 0,
});

const inrDecimalFormatter = new Intl.NumberFormat('en-IN', {
  style: 'currency',
  currency: 'INR',
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

/** Formats integer paise in Indian Rupee notation (e.g., ₹1,24,500). */
export function formatINR(paise: number, options?: { forceDecimals?: boolean; signed?: boolean }): string {
  const abs = Math.abs(paise);
  const showDecimals = options?.forceDecimals || abs % 100 !== 0;
  const formatted = showDecimals
    ? inrDecimalFormatter.format(abs / 100)
    : inrWholeFormatter.format(abs / 100);
  if (paise < 0) return `−${formatted}`;
  if (options?.signed && paise > 0) return `+${formatted}`;
  return formatted;
}

export function formatCompactINR(paise: number): string {
  const rupees = Math.abs(paise) / 100;
  const sign = paise < 0 ? '−' : '';
  if (rupees >= 10000000) return `${sign}₹${(rupees / 10000000).toFixed(1)}Cr`;
  if (rupees >= 100000) return `${sign}₹${(rupees / 100000).toFixed(1)}L`;
  if (rupees >= 1000) return `${sign}₹${(rupees / 1000).toFixed(rupees % 1000 === 0 ? 0 : 1)}k`;
  return `${sign}₹${Math.round(rupees)}`;
}

export function getCategoryLabel(cat: ExpenseCategory): string {
  return EXPENSE_CATEGORIES.find((c) => c.value === cat)?.label ?? cat;
}

export function getExpenseTypeLabel(type: ExpenseType): string {
  return EXPENSE_TYPES.find((t) => t.value === type)?.label ?? type;
}

export function getPaymentMethodLabel(method: PaymentMethod): string {
  return PAYMENT_METHODS.find((m) => m.value === method)?.label ?? method;
}

export function getDayTypeLabel(type: DayType): string {
  return DAY_TYPES.find((d) => d.value === type)?.label ?? type;
}

export function getEventTypeLabel(type: EventType): string {
  return EVENT_TYPES.find((e) => e.value === type)?.label ?? type;
}

export function csvEscape(value: string | number | boolean | null | undefined): string {
  const str = String(value ?? '');
  if (str.includes(',') || str.includes('"') || str.includes('\n')) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export function downloadFile(filename: string, content: string, mimeType: string): void {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}
