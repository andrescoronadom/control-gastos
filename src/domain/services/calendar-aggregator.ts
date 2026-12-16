import type { Expense } from '../models/expense';
import type { Income } from '../models/income';
import { amountForGroup, filterExpensesByGroup } from './expense-summary';
import { filterIncomesByGroup } from './income-summary';
import { addDaysYmd, resolveMonthRange, todayYmd } from './period';
import { normalizeText } from './text';

export type UnifiedMovementItem =
  | {
      kind: 'expense';
      id: string;
      occurredOn: string;
      createdAt: string;
      expense: Expense;
    }
  | {
      kind: 'income';
      id: string;
      occurredOn: string;
      createdAt: string;
      income: Income;
    };

export interface UnifiedDayGroup {
  day: string;
  items: UnifiedMovementItem[];
  incomeMinor: number;
  expenseMinor: number;
  netMinor: number;
}

export interface CalendarDayCell {
  ymd: string;
  dayNumber: number;
  inCurrentMonth: boolean;
  isToday: boolean;
  incomeCount: number;
  expenseCount: number;
  incomeMinor: number;
  expenseMinor: number;
}

/**
 * Verifica si un ingreso coincide con el texto de búsqueda en título, nota, etiqueta o monto.
 */
export function matchesIncomeSearch(income: Income, query: string): boolean {
  const normalizedQuery = normalizeText(query);
  if (!normalizedQuery) {
    return true;
  }

  if (normalizeText(income.title).includes(normalizedQuery)) {
    return true;
  }
  if (income.note && normalizeText(income.note).includes(normalizedQuery)) {
    return true;
  }
  if (
    income.sourceTag &&
    normalizeText(income.sourceTag).includes(normalizedQuery)
  ) {
    return true;
  }

  const queryDigits = query.replace(/\D/g, '');
  if (queryDigits.length > 0) {
    return String(income.amountMinor).includes(queryDigits);
  }

  return false;
}

/**
 * Construye una línea temporal unificada de ingresos y gastos por fecha descendente.
 */
export function buildUnifiedTimeline(params: {
  expenses: ReadonlyArray<Expense>;
  incomes: ReadonlyArray<Income>;
  groupId?: string;
}): UnifiedDayGroup[] {
  const { expenses, incomes, groupId = 'all' } = params;
  const scopedExpenses = filterExpensesByGroup(expenses, groupId);
  const scopedIncomes = filterIncomesByGroup(incomes, groupId);

  const byDay = new Map<string, UnifiedMovementItem[]>();

  for (const exp of scopedExpenses) {
    const bucket = byDay.get(exp.occurredOn) ?? [];
    bucket.push({
      kind: 'expense',
      id: `exp:${exp.id}`,
      occurredOn: exp.occurredOn,
      createdAt: exp.createdAt,
      expense: exp,
    });
    byDay.set(exp.occurredOn, bucket);
  }

  for (const inc of scopedIncomes) {
    const bucket = byDay.get(inc.occurredOn) ?? [];
    bucket.push({
      kind: 'income',
      id: `inc:${inc.id}`,
      occurredOn: inc.occurredOn,
      createdAt: inc.createdAt,
      income: inc,
    });
    byDay.set(inc.occurredOn, bucket);
  }

  const days = Array.from(byDay.keys()).sort((a, b) => b.localeCompare(a));

  return days.map((day) => {
    const items = (byDay.get(day) ?? []).sort((a, b) =>
      b.createdAt.localeCompare(a.createdAt),
    );
    let incomeMinor = 0;
    let expenseMinor = 0;
    for (const item of items) {
      if (item.kind === 'income') {
        incomeMinor += item.income.baseAmountMinor;
      } else {
        expenseMinor += amountForGroup(item.expense, groupId);
      }
    }
    return {
      day,
      items,
      incomeMinor,
      expenseMinor,
      netMinor: incomeMinor - expenseMinor,
    };
  });
}

/**
 * Construye la grilla semanal (Lunes a Domingo) para un mes YYYY-MM con
 * indicadores diarios de ingresos y gastos.
 */
export function buildCalendarMonthGrid(params: {
  ym: string;
  expenses: ReadonlyArray<Expense>;
  incomes: ReadonlyArray<Income>;
  groupId?: string;
  today?: string;
}): CalendarDayCell[] {
  const { ym, expenses, incomes, groupId = 'all', today = todayYmd() } = params;
  const { start, end } = resolveMonthRange(ym);

  const firstDate = new Date(`${start}T12:00:00Z`);
  // Convertir domingo (0) -> 6, lunes (1) -> 0 ... sábado (6) -> 5
  const startWeekdayMon = (firstDate.getUTCDay() + 6) % 7;
  const totalMonthDays = Number(end.slice(8, 10));
  const totalCells = Math.ceil((startWeekdayMon + totalMonthDays) / 7) * 7;

  const scopedExpenses = filterExpensesByGroup(expenses, groupId);
  const scopedIncomes = filterIncomesByGroup(incomes, groupId);

  const statsByDay = new Map<
    string,
    {
      incomeCount: number;
      expenseCount: number;
      incomeMinor: number;
      expenseMinor: number;
    }
  >();

  for (const exp of scopedExpenses) {
    if (exp.occurredOn < start || exp.occurredOn > end) continue;
    const cur = statsByDay.get(exp.occurredOn) ?? {
      incomeCount: 0,
      expenseCount: 0,
      incomeMinor: 0,
      expenseMinor: 0,
    };
    cur.expenseCount += 1;
    cur.expenseMinor += amountForGroup(exp, groupId);
    statsByDay.set(exp.occurredOn, cur);
  }

  for (const inc of scopedIncomes) {
    if (inc.occurredOn < start || inc.occurredOn > end) continue;
    const cur = statsByDay.get(inc.occurredOn) ?? {
      incomeCount: 0,
      expenseCount: 0,
      incomeMinor: 0,
      expenseMinor: 0,
    };
    cur.incomeCount += 1;
    cur.incomeMinor += inc.baseAmountMinor;
    statsByDay.set(inc.occurredOn, cur);
  }

  const gridStart = addDaysYmd(start, -startWeekdayMon);
  const cells: CalendarDayCell[] = [];

  for (let i = 0; i < totalCells; i += 1) {
    const ymd = addDaysYmd(gridStart, i);
    const inCurrentMonth = ymd.startsWith(ym);
    const dayStats = statsByDay.get(ymd);
    cells.push({
      ymd,
      dayNumber: Number(ymd.slice(8, 10)),
      inCurrentMonth,
      isToday: ymd === today,
      incomeCount: dayStats?.incomeCount ?? 0,
      expenseCount: dayStats?.expenseCount ?? 0,
      incomeMinor: dayStats?.incomeMinor ?? 0,
      expenseMinor: dayStats?.expenseMinor ?? 0,
    });
  }

  return cells;
}
