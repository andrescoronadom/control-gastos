import type { Category } from '../models/category';
import type { OrderStatus } from '../models/common';
import type { Expense, ExpenseAllocation } from '../models/expense';
import type {
  Order,
  OrderPayment,
  OrderProfitability,
  PnlSummary,
} from '../models/order';
import type { CategoryBreakdownItem } from './analytics-calculator';
import { calculateMarginPct } from './money';
import { calculateOrderBalance } from './order-balance';
import { addDaysYmd } from './period';

export interface PnlTimelinePoint {
  key: string;
  label: string;
  collectedRevenueMinor: number;
  totalExpensesMinor: number;
  cashNetProfitMinor: number;
}

export interface OrderProfitabilityRow extends OrderProfitability {
  orderNumber: string;
  customerName: string;
  orderedOn: string;
  deliveryOn?: string;
  status: OrderStatus;
}

export interface PnlReport {
  summary: PnlSummary;
  orderCount: number;
  averageTicketMinor: number;
  granularity: 'day' | 'month';
  byPeriod: PnlTimelinePoint[];
  orderProfitabilities: OrderProfitabilityRow[];
  topExpenseCategories: CategoryBreakdownItem[];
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
 * Calcula el cruce de Ingresos, Gastos y Utilidad/Pérdida (RF-20) para un rango y grupos seleccionados.
 * Usa `ExpenseAllocation` para evitar doble conteo con gastos divididos o ligados a pedidos.
 */
export function computePnlReport(params: {
  orders: ReadonlyArray<Order>;
  payments: ReadonlyArray<OrderPayment>;
  expenses: ReadonlyArray<Expense>;
  allocations: ReadonlyArray<ExpenseAllocation>;
  categories: ReadonlyArray<Category>;
  includedGroupIds: ReadonlyArray<string>;
  start: string;
  end: string;
}): PnlReport {
  const {
    orders,
    payments,
    expenses,
    allocations,
    categories,
    includedGroupIds,
    start,
    end,
  } = params;

  const includedSet = new Set(includedGroupIds);
  const categoriesById = new Map(categories.map((c) => [c.id, c]));
  const ordersById = new Map(orders.map((o) => [o.id, o]));

  const paymentsByOrder = new Map<string, OrderPayment[]>();
  for (const pay of payments) {
    const list = paymentsByOrder.get(pay.orderId);
    if (list) {
      list.push(pay);
    } else {
      paymentsByOrder.set(pay.orderId, [pay]);
    }
  }

  const directExpensesByOrder = new Map<string, number>();
  const allocationsByExpense = new Map<string, ExpenseAllocation[]>();
  for (const alloc of allocations) {
    const expList = allocationsByExpense.get(alloc.expenseId);
    if (expList) {
      expList.push(alloc);
    } else {
      allocationsByExpense.set(alloc.expenseId, [alloc]);
    }

    if (alloc.orderId) {
      directExpensesByOrder.set(
        alloc.orderId,
        (directExpensesByOrder.get(alloc.orderId) ?? 0) + alloc.amountMinor,
      );
    }
  }

  const days = diffCalendarDays(start, end);
  const granularity: 'day' | 'month' = days > 60 ? 'month' : 'day';

  const revenueByBucket = new Map<string, number>();
  const expenseByBucket = new Map<string, number>();
  const expenseByCategory = new Map<string, number>();

  let collectedRevenueMinor = 0;
  for (const pay of payments) {
    if (pay.status !== 'confirmed') continue;
    if (pay.paidOn < start || pay.paidOn > end) continue;
    if (!ordersById.has(pay.orderId)) continue;

    collectedRevenueMinor += pay.amountMinor;
    const key = granularity === 'month' ? pay.paidOn.slice(0, 7) : pay.paidOn;
    revenueByBucket.set(key, (revenueByBucket.get(key) ?? 0) + pay.amountMinor);
  }

  let totalExpensesMinor = 0;
  for (const exp of expenses) {
    if (exp.occurredOn < start || exp.occurredOn > end) continue;
    const expAllocs = allocationsByExpense.get(exp.id) ?? [];
    const key =
      granularity === 'month' ? exp.occurredOn.slice(0, 7) : exp.occurredOn;

    for (const alloc of expAllocs) {
      if (!includedSet.has(alloc.groupId)) continue;
      totalExpensesMinor += alloc.amountMinor;
      expenseByBucket.set(
        key,
        (expenseByBucket.get(key) ?? 0) + alloc.amountMinor,
      );
      expenseByCategory.set(
        alloc.categoryId,
        (expenseByCategory.get(alloc.categoryId) ?? 0) + alloc.amountMinor,
      );
    }
  }

  let billedSalesMinor = 0;
  let accountsReceivableMinor = 0;
  let orderCount = 0;
  const orderProfitabilities: OrderProfitabilityRow[] = [];

  for (const order of orders) {
    if (order.status === 'cancelled') continue;
    if (order.orderedOn < start || order.orderedOn > end) continue;

    orderCount += 1;
    billedSalesMinor += order.totalAmountMinor;

    const orderPayments = paymentsByOrder.get(order.id) ?? [];
    const directExpensesMinor = directExpensesByOrder.get(order.id) ?? 0;
    const balance = calculateOrderBalance(
      order,
      orderPayments,
      directExpensesMinor,
    );

    accountsReceivableMinor += balance.balanceDueMinor;

    orderProfitabilities.push({
      ...balance,
      orderNumber: order.orderNumber,
      customerName: order.customerName,
      orderedOn: order.orderedOn,
      deliveryOn: order.deliveryOn,
      status: order.status,
    });
  }

  orderProfitabilities.sort((a, b) => {
    if (b.orderedOn !== a.orderedOn) {
      return b.orderedOn.localeCompare(a.orderedOn);
    }
    return a.directMarginMinor - b.directMarginMinor;
  });

  const cashNetProfitMinor = collectedRevenueMinor - totalExpensesMinor;
  const projectedNetProfitMinor = billedSalesMinor - totalExpensesMinor;
  const averageTicketMinor =
    orderCount > 0 ? Math.round(billedSalesMinor / orderCount) : 0;

  const summary: PnlSummary = {
    periodStart: start,
    periodEnd: end,
    includedGroupIds: [...includedGroupIds],
    collectedRevenueMinor,
    billedSalesMinor,
    accountsReceivableMinor,
    totalExpensesMinor,
    cashNetProfitMinor,
    projectedNetProfitMinor,
    cashMarginPct: calculateMarginPct(cashNetProfitMinor, collectedRevenueMinor),
  };

  const byPeriod: PnlTimelinePoint[] = [];
  if (granularity === 'day') {
    for (let i = 0; i < days; i += 1) {
      const key = addDaysYmd(start, i);
      const rev = revenueByBucket.get(key) ?? 0;
      const exp = expenseByBucket.get(key) ?? 0;
      byPeriod.push({
        key,
        label: formatDayLabel(key),
        collectedRevenueMinor: rev,
        totalExpensesMinor: exp,
        cashNetProfitMinor: rev - exp,
      });
    }
  } else {
    const startYm = start.slice(0, 7);
    const endYm = end.slice(0, 7);
    let [y, m] = startYm.split('-').map(Number);
    const [ey, em] = endYm.split('-').map(Number);
    while (y < ey || (y === ey && m <= em)) {
      const key = `${y}-${pad2(m)}`;
      const rev = revenueByBucket.get(key) ?? 0;
      const exp = expenseByBucket.get(key) ?? 0;
      byPeriod.push({
        key,
        label: formatMonthLabel(key),
        collectedRevenueMinor: rev,
        totalExpensesMinor: exp,
        cashNetProfitMinor: rev - exp,
      });
      m += 1;
      if (m > 12) {
        m = 1;
        y += 1;
      }
    }
  }

  const topExpenseCategories: CategoryBreakdownItem[] = Array.from(
    expenseByCategory.entries(),
  )
    .map(([categoryId, amountMinor]) => {
      const cat = categoriesById.get(categoryId);
      return {
        categoryId,
        name: cat?.name ?? 'Sin categoría',
        color: cat?.color ?? '#64748B',
        icon: cat?.icon ?? 'Tag',
        amountMinor,
        pct:
          totalExpensesMinor > 0
            ? Math.round((amountMinor / totalExpensesMinor) * 1000) / 10
            : 0,
      };
    })
    .sort((a, b) => b.amountMinor - a.amountMinor)
    .slice(0, 5);

  return {
    summary,
    orderCount,
    averageTicketMinor,
    granularity,
    byPeriod,
    orderProfitabilities,
    topExpenseCategories,
  };
}
