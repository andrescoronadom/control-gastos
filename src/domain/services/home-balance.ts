import type { Category } from '../models/category';
import type { CurrencyCode } from '../models/common';
import type { Expense } from '../models/expense';
import type { Income } from '../models/income';
import type { Order, OrderPayment } from '../models/order';
import type { BudgetEvaluation } from './budget-evaluator';
import { amountForGroup, filterExpensesByGroup } from './expense-summary';
import { filterIncomesByGroup } from './income-summary';
import { formatMoney, getCurrencySymbol } from './money';

export const MASKED_MONEY = '$ ••••••';

export function formatMaskedMoney(currency: CurrencyCode = 'COP'): string {
  return `${getCurrencySymbol(currency)} ••••••`;
}

export interface HomeBalanceSummary {
  directIncomeMinor: number;
  orderPaymentsIncomeMinor: number;
  totalIncomeMinor: number;
  totalExpenseMinor: number;
  balanceMinor: number;
  movementCount: number;
}

export interface PinnedCategorySummary {
  category: Category;
  spentMinor: number;
  expenseCount: number;
  budgetEvaluation?: BudgetEvaluation;
}

/**
 * Formatea un balance mensual respetando signo negativo y Modo Privacidad.
 */
export function formatBalanceMoney(
  balanceMinor: number,
  currency: CurrencyCode = 'COP',
  privacyMode = false,
): string {
  if (privacyMode) {
    return formatMaskedMoney(currency);
  }
  if (balanceMinor < 0) {
    return `-${formatMoney(Math.abs(balanceMinor), currency)}`;
  }
  return formatMoney(balanceMinor, currency);
}

/**
 * Calcula el balance mensual (Ingresos directos + Cobros confirmados de pedidos − Gastos)
 * dentro de [start, end] respetando el filtro de grupo activo.
 */
export function computeHomeBalance(params: {
  expenses: ReadonlyArray<Expense>;
  incomes: ReadonlyArray<Income>;
  orders: ReadonlyArray<Order>;
  orderPayments: ReadonlyArray<OrderPayment>;
  start: string;
  end: string;
  groupId?: string;
}): HomeBalanceSummary {
  const {
    expenses,
    incomes,
    orders,
    orderPayments,
    start,
    end,
    groupId = 'all',
  } = params;

  const rangeExpenses = expenses.filter(
    (exp) => exp.occurredOn >= start && exp.occurredOn <= end,
  );
  const scopedExpenses = filterExpensesByGroup(rangeExpenses, groupId);
  const totalExpenseMinor = scopedExpenses.reduce(
    (sum, exp) => sum + amountForGroup(exp, groupId),
    0,
  );

  const rangeIncomes = incomes.filter(
    (inc) => inc.occurredOn >= start && inc.occurredOn <= end,
  );
  const scopedIncomes = filterIncomesByGroup(rangeIncomes, groupId);
  const directIncomeMinor = scopedIncomes
    .filter((inc) => !inc.orderPaymentId)
    .reduce((sum, inc) => sum + inc.baseAmountMinor, 0);

  const ordersById = new Map<string, Order>();
  for (const order of orders) {
    ordersById.set(order.id, order);
  }

  let orderPaymentsIncomeMinor = 0;
  for (const payment of orderPayments) {
    if (payment.status !== 'confirmed') {
      continue;
    }
    if (payment.paidOn < start || payment.paidOn > end) {
      continue;
    }
    const order = ordersById.get(payment.orderId);
    if (!order || order.status === 'cancelled') {
      continue;
    }
    if (groupId !== 'all' && order.groupId !== groupId) {
      continue;
    }
    orderPaymentsIncomeMinor += payment.amountMinor;
  }

  const totalIncomeMinor = directIncomeMinor + orderPaymentsIncomeMinor;

  return {
    directIncomeMinor,
    orderPaymentsIncomeMinor,
    totalIncomeMinor,
    totalExpenseMinor,
    balanceMinor: totalIncomeMinor - totalExpenseMinor,
    movementCount: scopedExpenses.length + scopedIncomes.length,
  };
}

/**
 * Resume el gasto mensual de hasta 3 categorías fijadas respetando splits y grupo activo.
 */
export function computePinnedCategorySummaries(params: {
  pinnedCategoryIds: ReadonlyArray<string>;
  categoriesById: ReadonlyMap<string, Category>;
  expenses: ReadonlyArray<Expense>;
  groupId?: string;
  budgetEvaluations?: ReadonlyArray<BudgetEvaluation>;
}): PinnedCategorySummary[] {
  const {
    pinnedCategoryIds,
    categoriesById,
    expenses,
    groupId = 'all',
    budgetEvaluations = [],
  } = params;

  const uniqueActiveCategories: Category[] = [];
  const seenIds = new Set<string>();

  for (const id of pinnedCategoryIds) {
    if (seenIds.has(id)) continue;
    const category = categoriesById.get(id);
    if (!category || category.isArchived) continue;
    seenIds.add(id);
    uniqueActiveCategories.push(category);
    if (uniqueActiveCategories.length >= 3) break;
  }

  if (uniqueActiveCategories.length === 0) {
    return [];
  }

  const budgetByCatId = new Map<string, BudgetEvaluation>();
  for (const ev of budgetEvaluations) {
    if (ev.budget.targetType === 'category' && !budgetByCatId.has(ev.budget.targetId)) {
      budgetByCatId.set(ev.budget.targetId, ev);
    }
  }

  const totals = new Map<string, { spentMinor: number; expenseCount: number }>();
  for (const cat of uniqueActiveCategories) {
    totals.set(cat.id, { spentMinor: 0, expenseCount: 0 });
  }

  for (const exp of expenses) {
    const matchedCatsInExp = new Set<string>();
    for (const alloc of exp.allocations) {
      if (groupId !== 'all' && alloc.groupId !== groupId) continue;
      const bucket = totals.get(alloc.categoryId);
      if (!bucket) continue;
      bucket.spentMinor += alloc.amountMinor;
      matchedCatsInExp.add(alloc.categoryId);
    }
    for (const catId of matchedCatsInExp) {
      const bucket = totals.get(catId);
      if (bucket) {
        bucket.expenseCount += 1;
      }
    }
  }

  return uniqueActiveCategories.map((category) => {
    const stat = totals.get(category.id) ?? { spentMinor: 0, expenseCount: 0 };
    return {
      category,
      spentMinor: stat.spentMinor,
      expenseCount: stat.expenseCount,
      budgetEvaluation: budgetByCatId.get(category.id),
    };
  });
}
