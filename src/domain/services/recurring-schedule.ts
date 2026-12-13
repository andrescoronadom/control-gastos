import type { RecurringTemplate } from '../models/settings';
import { addDaysYmd, todayYmd } from './period';

export const RECURRING_FREQUENCY_LABELS: Record<
  RecurringTemplate['frequency'],
  string
> = {
  weekly: 'Semanal',
  biweekly: 'Quincenal',
  monthly: 'Mensual',
  yearly: 'Anual',
};

function pad2(n: number): string {
  return String(n).padStart(2, '0');
}

function parseYmdParts(ymd: string): { year: number; month: number; day: number } {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(ymd.trim());
  if (!match) {
    throw new Error(`Fecha inválida: ${ymd}`);
  }
  return {
    year: Number(match[1]),
    month: Number(match[2]),
    day: Number(match[3]),
  };
}

function lastDayOfMonth(year: number, month: number): number {
  return new Date(Date.UTC(year, month, 0)).getUTCDate();
}

/**
 * Calcula la siguiente fecha de vencimiento de una plantilla recurrente sin desfases de zona horaria.
 * Mantiene el día del mes cuando es posible o lo ajusta al último día del mes destino (ej. 31 ene -> 28 feb).
 */
export function advanceRecurringDate(
  ymd: string,
  frequency: RecurringTemplate['frequency'],
): string {
  switch (frequency) {
    case 'weekly':
      return addDaysYmd(ymd, 7);
    case 'biweekly':
      return addDaysYmd(ymd, 14);
    case 'monthly': {
      const { year, month, day } = parseYmdParts(ymd);
      const nextMonth = month === 12 ? 1 : month + 1;
      const nextYear = month === 12 ? year + 1 : year;
      const clampedDay = Math.min(day, lastDayOfMonth(nextYear, nextMonth));
      return `${nextYear}-${pad2(nextMonth)}-${pad2(clampedDay)}`;
    }
    case 'yearly': {
      const { year, month, day } = parseYmdParts(ymd);
      const nextYear = year + 1;
      const clampedDay = Math.min(day, lastDayOfMonth(nextYear, month));
      return `${nextYear}-${pad2(month)}-${pad2(clampedDay)}`;
    }
  }
}

export function isRecurringDue(
  template: Pick<RecurringTemplate, 'isActive' | 'nextDueOn'>,
  today: string = todayYmd(),
): boolean {
  return template.isActive && template.nextDueOn <= today;
}
