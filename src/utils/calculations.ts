import type {
  DailyRecord,
  Expense,
  ExpenseCategory,
  ShopEvent,
} from '../types';
import { getAllDatesInRange, getTodayDateKey } from './format';

export interface FinancialSummary {
  totalSalesPaise: number;
  cashSalesPaise: number;
  upiSalesPaise: number;
  creditSalesPaise: number;
  otherSalesPaise: number;

  operatingExpensesPaise: number;
  stockPurchasesPaise: number;
  otherExpensesPaise: number;
  totalExpensesPaise: number;

  /** Sales minus operating expenses only (excludes stock purchases & COGS). */
  estimatedOperatingSurplusPaise: number;
  /** Cash + UPI received minus non-credit expenses paid. */
  cashMovementPaise: number;
  /** Operating expenses divided by total sales (%). */
  expenseRatioPercent: number;

  recordedDaysCount: number;
  openDaysCount: number;
  closedDaysCount: number;
  missingDaysCount: number;
  avgDailySalesPaise: number;

  highestDay: DailyRecord | null;
  lowestDay: DailyRecord | null;
}

export function computeSummary(
  records: DailyRecord[],
  expenses: Expense[],
  rangeStart?: string,
  rangeEnd?: string
): FinancialSummary {
  let totalSalesPaise = 0;
  let cashSalesPaise = 0;
  let upiSalesPaise = 0;
  let creditSalesPaise = 0;
  let otherSalesPaise = 0;
  let openDaysCount = 0;
  let closedDaysCount = 0;
  let highestDay: DailyRecord | null = null;
  let lowestDay: DailyRecord | null = null;

  const recordedSet = new Set<string>();

  for (const r of records) {
    recordedSet.add(r.dateKey);
    totalSalesPaise += r.sales.totalPaise;
    cashSalesPaise += r.sales.cashPaise;
    upiSalesPaise += r.sales.upiPaise;
    creditSalesPaise += r.sales.creditPaise;
    otherSalesPaise += r.sales.otherPaise;

    if (r.isShopClosed) {
      closedDaysCount += 1;
    } else {
      openDaysCount += 1;
      if (!highestDay || r.sales.totalPaise > highestDay.sales.totalPaise) {
        highestDay = r;
      }
      if (!lowestDay || r.sales.totalPaise < lowestDay.sales.totalPaise) {
        lowestDay = r;
      }
    }
  }

  let operatingExpensesPaise = 0;
  let stockPurchasesPaise = 0;
  let otherExpensesPaise = 0;
  let paidExpensesPaise = 0;

  for (const e of expenses) {
    if (e.expenseType === 'operating') {
      operatingExpensesPaise += e.amountPaise;
    } else if (e.expenseType === 'stock_purchase') {
      stockPurchasesPaise += e.amountPaise;
    } else {
      otherExpensesPaise += e.amountPaise;
    }
    if (e.paymentMethod !== 'credit') {
      paidExpensesPaise += e.amountPaise;
    }
  }

  const totalExpensesPaise = operatingExpensesPaise + stockPurchasesPaise + otherExpensesPaise;
  const estimatedOperatingSurplusPaise = totalSalesPaise - operatingExpensesPaise;
  const cashMovementPaise = cashSalesPaise + upiSalesPaise + otherSalesPaise - paidExpensesPaise;
  const expenseRatioPercent =
    totalSalesPaise > 0 ? (operatingExpensesPaise / totalSalesPaise) * 100 : 0;
  const avgDailySalesPaise =
    openDaysCount > 0 ? Math.round(totalSalesPaise / openDaysCount) : 0;

  let missingDaysCount = 0;
  if (rangeStart && rangeEnd && rangeStart <= rangeEnd) {
    const today = getTodayDateKey();
    const effectiveEnd = rangeEnd > today ? today : rangeEnd;
    if (rangeStart <= effectiveEnd) {
      const allDates = getAllDatesInRange(rangeStart, effectiveEnd);
      for (const dk of allDates) {
        if (!recordedSet.has(dk)) missingDaysCount += 1;
      }
    }
  }

  return {
    totalSalesPaise,
    cashSalesPaise,
    upiSalesPaise,
    creditSalesPaise,
    otherSalesPaise,
    operatingExpensesPaise,
    stockPurchasesPaise,
    otherExpensesPaise,
    totalExpensesPaise,
    estimatedOperatingSurplusPaise,
    cashMovementPaise,
    expenseRatioPercent,
    recordedDaysCount: records.length,
    openDaysCount,
    closedDaysCount,
    missingDaysCount,
    avgDailySalesPaise,
    highestDay,
    lowestDay,
  };
}

export interface DailyTrendPoint {
  dateKey: string;
  label: string;
  sales: number;
  operatingExpenses: number;
  stockPurchases: number;
  surplus: number;
  isShopClosed: boolean;
}

export function buildDailyTrends(
  records: DailyRecord[],
  expenses: Expense[],
  startDateKey: string,
  endDateKey: string
): DailyTrendPoint[] {
  const recMap = new Map<string, DailyRecord>();
  for (const r of records) recMap.set(r.dateKey, r);

  const expByDate = new Map<string, { operating: number; stock: number }>();
  for (const e of expenses) {
    const cur = expByDate.get(e.dateKey) ?? { operating: 0, stock: 0 };
    if (e.expenseType === 'operating') cur.operating += e.amountPaise;
    else if (e.expenseType === 'stock_purchase') cur.stock += e.amountPaise;
    else cur.operating += e.amountPaise; // chart operating + other together as day spend
    expByDate.set(e.dateKey, cur);
  }

  const dates = getAllDatesInRange(startDateKey, endDateKey);
  return dates.map((dk) => {
    const r = recMap.get(dk);
    const e = expByDate.get(dk) ?? { operating: 0, stock: 0 };
    const salesPaise = r?.sales.totalPaise ?? 0;
    return {
      dateKey: dk,
      label: dk.slice(5),
      sales: Math.round(salesPaise / 100),
      operatingExpenses: Math.round(e.operating / 100),
      stockPurchases: Math.round(e.stock / 100),
      surplus: Math.round((salesPaise - e.operating) / 100),
      isShopClosed: Boolean(r?.isShopClosed),
    };
  });
}

export function computeCategoryBreakdown(expenses: Expense[]): {
  category: ExpenseCategory;
  totalPaise: number;
  operatingPaise: number;
  stockPaise: number;
  count: number;
}[] {
  const map = new Map<
    ExpenseCategory,
    { totalPaise: number; operatingPaise: number; stockPaise: number; count: number }
  >();
  for (const e of expenses) {
    const cur = map.get(e.category) ?? {
      totalPaise: 0,
      operatingPaise: 0,
      stockPaise: 0,
      count: 0,
    };
    cur.totalPaise += e.amountPaise;
    if (e.expenseType === 'stock_purchase') cur.stockPaise += e.amountPaise;
    else cur.operatingPaise += e.amountPaise;
    cur.count += 1;
    map.set(e.category, cur);
  }
  return Array.from(map.entries())
    .map(([category, val]) => ({ category, ...val }))
    .sort((a, b) => b.totalPaise - a.totalPaise);
}

export interface EventPerformance {
  event: ShopEvent;
  openDays: number;
  closedDays: number;
  totalSalesPaise: number;
  totalOperatingExpPaise: number;
  totalStockExpPaise: number;
  avgDailySalesPaise: number;
  avgDailyOperatingExpPaise: number;
  avgDailySurplusPaise: number;
  vsNormalDeltaPaise: number;
  vsNormalPercent: number | null;
  previousYearEvent: ShopEvent | null;
  previousYearAvgSalesPaise: number | null;
  yoyPercent: number | null;
}

function normalizeEventName(name: string): string {
  return name.toLowerCase().replace(/\b20\d{2}\b/g, '').replace(/[^a-z0-9]/g, '').trim();
}

export function computeEventPerformances(
  events: ShopEvent[],
  records: DailyRecord[],
  expenses: Expense[]
): { performances: EventPerformance[]; normalAvgDailySalesPaise: number } {
  const expByDate = new Map<string, { operating: number; stock: number }>();
  for (const e of expenses) {
    const cur = expByDate.get(e.dateKey) ?? { operating: 0, stock: 0 };
    if (e.expenseType === 'stock_purchase') cur.stock += e.amountPaise;
    else cur.operating += e.amountPaise;
    expByDate.set(e.dateKey, cur);
  }

  // Baseline: normal non-event open days
  const normalDays = records.filter(
    (r) => !r.isShopClosed && r.dayType === 'normal' && r.eventIds.length === 0
  );
  const normalTotal = normalDays.reduce((s, r) => s + r.sales.totalPaise, 0);
  const normalAvgDailySalesPaise =
    normalDays.length > 0 ? Math.round(normalTotal / normalDays.length) : 0;

  const baseStatsMap = new Map<
    string,
    { openDays: number; closedDays: number; totalSalesPaise: number; totalOperatingExpPaise: number; totalStockExpPaise: number; avgDailySalesPaise: number }
  >();

  for (const ev of events) {
    const matchedRecords = records.filter(
      (r) =>
        r.eventIds.includes(ev.id) ||
        (r.dateKey >= ev.startDateKey && r.dateKey <= ev.endDateKey)
    );
    let openDays = 0;
    let closedDays = 0;
    let totalSalesPaise = 0;
    let totalOperatingExpPaise = 0;
    let totalStockExpPaise = 0;

    for (const r of matchedRecords) {
      if (r.isShopClosed) {
        closedDays += 1;
      } else {
        openDays += 1;
        totalSalesPaise += r.sales.totalPaise;
      }
      const ex = expByDate.get(r.dateKey);
      if (ex) {
        totalOperatingExpPaise += ex.operating;
        totalStockExpPaise += ex.stock;
      }
    }

    const avgDailySalesPaise = openDays > 0 ? Math.round(totalSalesPaise / openDays) : 0;
    baseStatsMap.set(ev.id, {
      openDays,
      closedDays,
      totalSalesPaise,
      totalOperatingExpPaise,
      totalStockExpPaise,
      avgDailySalesPaise,
    });
  }

  const performances: EventPerformance[] = events.map((ev) => {
    const stats = baseStatsMap.get(ev.id)!;
    const avgDailyOperatingExpPaise =
      stats.openDays > 0 ? Math.round(stats.totalOperatingExpPaise / stats.openDays) : 0;
    const avgDailySurplusPaise = stats.avgDailySalesPaise - avgDailyOperatingExpPaise;
    const vsNormalDeltaPaise =
      stats.openDays > 0 && normalAvgDailySalesPaise > 0
        ? stats.avgDailySalesPaise - normalAvgDailySalesPaise
        : 0;
    const vsNormalPercent =
      stats.openDays > 0 && normalAvgDailySalesPaise > 0
        ? ((stats.avgDailySalesPaise - normalAvgDailySalesPaise) / normalAvgDailySalesPaise) * 100
        : null;

    // Match previous year's equivalent event by normalized name
    const thisYear = Number(ev.startDateKey.slice(0, 4));
    const norm = normalizeEventName(ev.name);
    const prevEvent =
      events.find(
        (other) =>
          other.id !== ev.id &&
          Number(other.startDateKey.slice(0, 4)) === thisYear - 1 &&
          normalizeEventName(other.name) === norm &&
          norm.length > 0
      ) ?? null;

    const prevStats = prevEvent ? baseStatsMap.get(prevEvent.id) : null;
    const previousYearAvgSalesPaise =
      prevStats && prevStats.openDays > 0 ? prevStats.avgDailySalesPaise : null;
    const yoyPercent =
      previousYearAvgSalesPaise && previousYearAvgSalesPaise > 0 && stats.openDays > 0
        ? ((stats.avgDailySalesPaise - previousYearAvgSalesPaise) / previousYearAvgSalesPaise) *
          100
        : null;

    return {
      event: ev,
      openDays: stats.openDays,
      closedDays: stats.closedDays,
      totalSalesPaise: stats.totalSalesPaise,
      totalOperatingExpPaise: stats.totalOperatingExpPaise,
      totalStockExpPaise: stats.totalStockExpPaise,
      avgDailySalesPaise: stats.avgDailySalesPaise,
      avgDailyOperatingExpPaise,
      avgDailySurplusPaise,
      vsNormalDeltaPaise,
      vsNormalPercent,
      previousYearEvent: prevEvent,
      previousYearAvgSalesPaise,
      yoyPercent,
    };
  });

  return { performances, normalAvgDailySalesPaise };
}
