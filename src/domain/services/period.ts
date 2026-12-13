import type { PeriodPreset } from '../models/common';

export const PERIOD_LABELS: Record<PeriodPreset, string> = {
  '7d': '7 días',
  month: 'Este mes',
  prev_month: 'Mes anterior',
  year: 'Este año',
  custom: 'Personalizado',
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

function formatUtcDate(date: Date): string {
  return `${date.getUTCFullYear()}-${pad2(date.getUTCMonth() + 1)}-${pad2(date.getUTCDate())}`;
}

function lastDayOfMonth(year: number, month: number): number {
  return new Date(Date.UTC(year, month, 0)).getUTCDate();
}

/**
 * Devuelve la fecha actual en formato YYYY-MM-DD usando los componentes locales.
 */
export function todayYmd(now: Date = new Date()): string {
  return `${now.getFullYear()}-${pad2(now.getMonth() + 1)}-${pad2(now.getDate())}`;
}

/**
 * Suma o resta días calendario sobre YYYY-MM-DD en UTC para evitar desfases horarios.
 */
export function addDaysYmd(ymd: string, days: number): string {
  const { year, month, day } = parseYmdParts(ymd);
  const utc = Date.UTC(year, month - 1, day + days);
  return formatUtcDate(new Date(utc));
}

/**
 * Resuelve el rango inclusivo [start, end] para un preset de periodo.
 */
export function resolvePeriodRange(
  preset: PeriodPreset,
  today: string = todayYmd(),
): { start: string; end: string } {
  const { year, month } = parseYmdParts(today);

  switch (preset) {
    case '7d':
      return {
        start: addDaysYmd(today, -6),
        end: today,
      };
    case 'prev_month': {
      const prevYear = month === 1 ? year - 1 : year;
      const prevMonth = month === 1 ? 12 : month - 1;
      const lastDay = lastDayOfMonth(prevYear, prevMonth);
      return {
        start: `${prevYear}-${pad2(prevMonth)}-01`,
        end: `${prevYear}-${pad2(prevMonth)}-${pad2(lastDay)}`,
      };
    }
    case 'year':
      return {
        start: `${year}-01-01`,
        end: `${year}-12-31`,
      };
    case 'custom':
    case 'month':
    default: {
      const lastDay = lastDayOfMonth(year, month);
      return {
        start: `${year}-${pad2(month)}-01`,
        end: `${year}-${pad2(month)}-${pad2(lastDay)}`,
      };
    }
  }
}
