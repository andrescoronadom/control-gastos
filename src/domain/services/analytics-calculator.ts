import type { Category } from '../models/category';
import type { PaymentMethod } from '../models/common';
import type { Expense, ExpenseAllocation } from '../models/expense';
import type { ExpenseGroup } from '../models/group';
import { addDaysYmd } from './period';

export interface CategoryBreakdownItem {
  categoryId: string;
  name: string;
  color: string;
  icon: string;
  amountMinor: number;
  pct: number;
}

export interface GroupBreakdownItem {
  groupId: string;
  name: string;
  kind: ExpenseGroup['groupKind'];
  color: string;
  amountMinor: number;
  pct: number;
}

export interface TimelinePoint {
  key: string;
  label: string;
  amountMinor: number;
}

export interface MerchantTotal {
  merchant: string;
  amountMinor: number;
  count: number;
}

export interface PaymentMethodTotal {
  method: PaymentMethod;
  amountMinor: number;
  pct: number;
}

export interface ExpenseAnalytics {
  start: string;
  end: string;
  totalMinor: number;
  previousTotalMinor: number;
  changePct: number | null;
  dailyAverageMinor: number;
  expenseCount: number;
  granularity: 'day' | 'month';
  byCategory: CategoryBreakdownItem[];
  byGroup: GroupBreakdownItem[];
  timeline: TimelinePoint[];
  topMerchants: MerchantTotal[];
  byPaymentMethod: PaymentMethodTotal[];
}

const MONTH_SHORT_ES = [
  'ene',
  'feb',
  'mar',
  'abr',
  'may',
  'jun',
  'jul',
  'ago',
  'sep',
  'oct',
  'nov',
  'dic',
];

function diffCalendarDays(start: string, end: string): number {
  const s = Date.parse(`${start}T00:00:00Z`);
  const e = Date.parse(`${end}T00:00:00Z`);
  if (!Number.isFinite(s) || !Number.isFinite(e) || e < s) {
    return 1;
  }
  return Math.floor((e - s) / 86_400_000) + 1;
}

function lastDayOfMonth(year: number, month: number): number {
  return new Date(Date.UTC(year, month, 0)).getUTCDate();
}

function pad2(n: number): string {
  return String(n).padStart(2, '0');
}

function formatDayLabel(ymd: string): string {
  const parts = ymd.split('-');
  const monthIdx = Number(parts[1]) - 1;
  const day = Number(parts[2]);
  return `${day} ${MONTH_SHORT_ES[monthIdx] ?? parts[1]}`;
}

function formatMonthLabel(ym: string): string {
  const [year, month] = ym.split('-');
  const monthIdx = Number(month) - 1;
  return `${MONTH_SHORT_ES[monthIdx] ?? month} ${year.slice(2)}`;
}

/**
 * Calcula el rango inmediatamente anterior equivalente al rango [start, end].
 * Si [start, end] corresponde exactamente a un mes calendario completo, devuelve el mes calendario previo.
 */
export function previousPeriodRange(
  start: string,
  end: string,
): { start: string; end: string } {
  const startMatch = /^(\d{4})-(\d{2})-(\d{2})$/.exec(start);
  const endMatch = /^(\d{4})-(\d{2})-(\d{2})$/.exec(end);

  if (startMatch && endMatch) {
    const sy = Number(startMatch[1]);
    const sm = Number(startMatch[2]);
    const sd = Number(startMatch[3]);
    const ey = Number(endMatch[1]);
    const em = Number(endMatch[2]);
    const ed = Number(endMatch[3]);

    if (
      sy === ey &&
      sm === em &&
      sd === 1 &&
      ed === lastDayOfMonth(sy, sm)
    ) {
      const prevYear = sm === 1 ? sy - 1 : sy;
      const prevMonth = sm === 1 ? 12 : sm - 1;
      return {
        start: `${prevYear}-${pad2(prevMonth)}-01`,
        end: `${prevYear}-${pad2(prevMonth)}-${pad2(lastDayOfMonth(prevYear, prevMonth))}`,
      };
    }
  }

  const days = diffCalendarDays(start, end);
  return {
    start: addDaysYmd(start, -days),
    end: addDaysYmd(start, -1),
  };
}

function sumAllocationsInRange(
  expenses: ReadonlyArray<Expense>,
  allocationsByExpense: ReadonlyMap<string, ReadonlyArray<ExpenseAllocation>>,
  start: string,
  end: string,
  groupId: string,
): number {
  let total = 0;
  for (const exp of expenses) {
    if (exp.occurredOn < start || exp.occurredOn > end) continue;
    const allocs = allocationsByExpense.get(exp.id) ?? [];
    for (const alloc of allocs) {
      if (groupId !== 'all' && alloc.groupId !== groupId) continue;
      total += alloc.amountMinor;
    }
  }
  return total;
}

/**
 * Calcula métricas agregadas de gastos (RF-05) evitando doble conteo mediante ExpenseAllocation.
 */
export function computeExpenseAnalytics(params: {
  expenses: ReadonlyArray<Expense>;
  allocations: ReadonlyArray<ExpenseAllocation>;
  groups: ReadonlyArray<ExpenseGroup>;
  categories: ReadonlyArray<Category>;
  start: string;
  end: string;
  groupId?: string;
}): ExpenseAnalytics {
  const {
    expenses,
    allocations,
    groups,
    categories,
    start,
    end,
    groupId = 'all',
  } = params;

  const groupsById = new Map(groups.map((g) => [g.id, g]));
  const categoriesById = new Map(categories.map((c) => [c.id, c]));
  const allocationsByExpense = new Map<string, ExpenseAllocation[]>();

  for (const alloc of allocations) {
    const list = allocationsByExpense.get(alloc.expenseId);
    if (list) {
      list.push(alloc);
    } else {
      allocationsByExpense.set(alloc.expenseId, [alloc]);
    }
  }

  const days = diffCalendarDays(start, end);
  const granularity: 'day' | 'month' = days > 60 ? 'month' : 'day';

  const categoryTotals = new Map<string, number>();
  const groupTotals = new Map<string, number>();
  const timelineTotals = new Map<string, number>();
  const merchantTotals = new Map<string, { amountMinor: number; count: number }>();
  const methodTotals = new Map<PaymentMethod, number>();

  let totalMinor = 0;
  let expenseCount = 0;

  for (const exp of expenses) {
    if (exp.occurredOn < start || exp.occurredOn > end) continue;

    const matchingAllocs = (allocationsByExpense.get(exp.id) ?? []).filter(
      (a) => groupId === 'all' || a.groupId === groupId,
    );
    if (matchingAllocs.length === 0) continue;

    let expMatchedMinor = 0;
    const timeKey =
      granularity === 'month' ? exp.occurredOn.slice(0, 7) : exp.occurredOn;

    for (const alloc of matchingAllocs) {
      totalMinor += alloc.amountMinor;
      expMatchedMinor += alloc.amountMinor;

      categoryTotals.set(
        alloc.categoryId,
        (categoryTotals.get(alloc.categoryId) ?? 0) + alloc.amountMinor,
      );
      groupTotals.set(
        alloc.groupId,
        (groupTotals.get(alloc.groupId) ?? 0) + alloc.amountMinor,
      );
      timelineTotals.set(
        timeKey,
        (timelineTotals.get(timeKey) ?? 0) + alloc.amountMinor,
      );
    }

    expenseCount += 1;

    const merchantName = exp.merchant.trim() || 'Sin comercio';
    const currentMerchant = merchantTotals.get(merchantName) ?? {
      amountMinor: 0,
      count: 0,
    };
    merchantTotals.set(merchantName, {
      amountMinor: currentMerchant.amountMinor + expMatchedMinor,
      count: currentMerchant.count + 1,
    });

    methodTotals.set(
      exp.paymentMethod,
      (methodTotals.get(exp.paymentMethod) ?? 0) + expMatchedMinor,
    );
  }

  const prevRange = previousPeriodRange(start, end);
  const previousTotalMinor = sumAllocationsInRange(
    expenses,
    allocationsByExpense,
    prevRange.start,
    prevRange.end,
    groupId,
  );

  const changePct =
    previousTotalMinor > 0
      ? Math.round(((totalMinor - previousTotalMinor) / previousTotalMinor) * 1000) /
        10
      : null;

  const dailyAverageMinor = Math.round(totalMinor / Math.max(1, days));

  const byCategory: CategoryBreakdownItem[] = Array.from(categoryTotals.entries())
    .map(([categoryId, amountMinor]) => {
      const cat = categoriesById.get(categoryId);
      return {
        categoryId,
        name: cat?.name ?? 'Sin categoría',
        color: cat?.color ?? '#64748B',
        icon: cat?.icon ?? 'Tag',
        amountMinor,
        pct: totalMinor > 0 ? Math.round((amountMinor / totalMinor) * 1000) / 10 : 0,
      };
    })
    .sort((a, b) => b.amountMinor - a.amountMinor);

  const byGroup: GroupBreakdownItem[] = Array.from(groupTotals.entries())
    .map(([gId, amountMinor]) => {
      const group = groupsById.get(gId);
      return {
        groupId: gId,
        name: group?.name ?? 'Grupo',
        kind: group?.groupKind ?? 'personal',
        color: group?.color ?? '#0E6F55',
        amountMinor,
        pct: totalMinor > 0 ? Math.round((amountMinor / totalMinor) * 1000) / 10 : 0,
      };
    })
    .sort((a, b) => b.amountMinor - a.amountMinor);

  const timeline: TimelinePoint[] = [];
  if (granularity === 'day') {
    for (let i = 0; i < days; i += 1) {
      const key = addDaysYmd(start, i);
      timeline.push({
        key,
        label: formatDayLabel(key),
        amountMinor: timelineTotals.get(key) ?? 0,
      });
    }
  } else {
    const startYm = start.slice(0, 7);
    const endYm = end.slice(0, 7);
    let [y, m] = startYm.split('-').map(Number);
    const [ey, em] = endYm.split('-').map(Number);
    while (y < ey || (y === ey && m <= em)) {
      const key = `${y}-${pad2(m)}`;
      timeline.push({
        key,
        label: formatMonthLabel(key),
        amountMinor: timelineTotals.get(key) ?? 0,
      });
      m += 1;
      if (m > 12) {
        m = 1;
        y += 1;
      }
    }
  }

  const topMerchants: MerchantTotal[] = Array.from(merchantTotals.entries())
    .map(([merchant, stats]) => ({
      merchant,
      amountMinor: stats.amountMinor,
      count: stats.count,
    }))
    .sort((a, b) => b.amountMinor - a.amountMinor)
    .slice(0, 6);

  const byPaymentMethod: PaymentMethodTotal[] = Array.from(
    methodTotals.entries(),
  )
    .map(([method, amountMinor]) => ({
      method,
      amountMinor,
      pct: totalMinor > 0 ? Math.round((amountMinor / totalMinor) * 1000) / 10 : 0,
    }))
    .sort((a, b) => b.amountMinor - a.amountMinor);

  return {
    start,
    end,
    totalMinor,
    previousTotalMinor,
    changePct,
    dailyAverageMinor,
    expenseCount,
    granularity,
    byCategory,
    byGroup,
    timeline,
    topMerchants,
    byPaymentMethod,
  };
}
