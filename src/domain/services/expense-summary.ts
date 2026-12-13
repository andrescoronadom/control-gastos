import type { Expense } from '../models/expense';
import type { ExpenseGroup } from '../models/group';
import { normalizeText } from './text';

export interface GroupKindSummary {
  totalMinor: number;
  personalMinor: number;
  businessMinor: number;
  eventMinor: number;
  count: number;
}

export interface DayExpenseGroup {
  day: string;
  items: Expense[];
  subtotalMinor: number;
}

/**
 * Resume totales por tipo de grupo sumando cada ExpenseAllocation al kind correspondiente.
 */
export function summarizeByGroupKind(
  expenses: ReadonlyArray<Expense>,
  groupsById: ReadonlyMap<string, ExpenseGroup>,
): GroupKindSummary {
  let totalMinor = 0;
  let personalMinor = 0;
  let businessMinor = 0;
  let eventMinor = 0;

  for (const expense of expenses) {
    if (expense.allocations.length === 0) {
      totalMinor += expense.baseAmountMinor;
      continue;
    }

    for (const allocation of expense.allocations) {
      totalMinor += allocation.amountMinor;
      const group = groupsById.get(allocation.groupId);
      if (!group) continue;

      if (group.groupKind === 'personal') {
        personalMinor += allocation.amountMinor;
      } else if (group.groupKind === 'business') {
        businessMinor += allocation.amountMinor;
      } else if (group.groupKind === 'event') {
        eventMinor += allocation.amountMinor;
      }
    }
  }

  return {
    totalMinor,
    personalMinor,
    businessMinor,
    eventMinor,
    count: expenses.length,
  };
}

/**
 * Filtra gastos que tengan al menos una asignación para el grupo indicado.
 */
export function filterExpensesByGroup(
  expenses: ReadonlyArray<Expense>,
  groupId: string,
): Expense[] {
  if (!groupId || groupId === 'all') {
    return [...expenses];
  }
  return expenses.filter((expense) =>
    expense.allocations.some((alloc) => alloc.groupId === groupId),
  );
}

/**
 * Devuelve el monto correspondiente al grupo filtrado (o el total si es 'all').
 */
export function amountForGroup(expense: Expense, groupId: string): number {
  if (!groupId || groupId === 'all') {
    return expense.totalAmountMinor;
  }
  return expense.allocations
    .filter((alloc) => alloc.groupId === groupId)
    .reduce((sum, alloc) => sum + alloc.amountMinor, 0);
}

/**
 * Agrupa gastos por día (YYYY-MM-DD desc) y ordena ítems por createdAt desc.
 */
export function groupExpensesByDay(
  expenses: ReadonlyArray<Expense>,
  groupId = 'all',
): DayExpenseGroup[] {
  const byDay = new Map<string, Expense[]>();

  for (const expense of expenses) {
    const bucket = byDay.get(expense.occurredOn);
    if (bucket) {
      bucket.push(expense);
    } else {
      byDay.set(expense.occurredOn, [expense]);
    }
  }

  const days = Array.from(byDay.keys()).sort((a, b) => b.localeCompare(a));

  return days.map((day) => {
    const items = (byDay.get(day) ?? []).sort((a, b) =>
      b.createdAt.localeCompare(a.createdAt),
    );
    const subtotalMinor = items.reduce(
      (sum, item) => sum + amountForGroup(item, groupId),
      0,
    );
    return { day, items, subtotalMinor };
  });
}

/**
 * Verifica si un gasto coincide con el texto de búsqueda en comercio, nota o monto.
 */
export function matchesSearch(expense: Expense, query: string): boolean {
  const normalizedQuery = normalizeText(query);
  if (!normalizedQuery) {
    return true;
  }

  const merchantMatch = normalizeText(expense.merchant).includes(
    normalizedQuery,
  );
  if (merchantMatch) {
    return true;
  }

  if (expense.note && normalizeText(expense.note).includes(normalizedQuery)) {
    return true;
  }

  const queryDigits = query.replace(/\D/g, '');
  if (queryDigits.length > 0) {
    return String(expense.totalAmountMinor).includes(queryDigits);
  }

  return false;
}
