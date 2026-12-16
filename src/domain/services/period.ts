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

const MONTH_NAMES_ES = [
  'Enero',
  'Febrero',
  'Marzo',
  'Abril',
  'Mayo',
  'Junio',
  'Julio',
  'Agosto',
  'Septiembre',
  'Octubre',
  'Noviembre',
  'Diciembre',
];

/**
 * Devuelve el mes actual en formato YYYY-MM.
 */
export function currentYearMonth(now: Date = new Date()): string {
  return `${now.getFullYear()}-${pad2(now.getMonth() + 1)}`;
}

/**
 * Desplaza un mes YYYY-MM una cantidad positiva o negativa de meses.
 */
export function shiftYearMonth(ym: string, deltaMonths: number): string {
  const match = /^(\d{4})-(\d{2})$/.exec(ym.trim());
  const year = match ? Number(match[1]) : new Date().getFullYear();
  const monthIndex = (match ? Number(match[2]) : new Date().getMonth() + 1) - 1;
  const totalMonths = year * 12 + monthIndex + deltaMonths;
  const targetYear = Math.floor(totalMonths / 12);
  const targetMonthIndex = ((totalMonths % 12) + 12) % 12;
  return `${targetYear}-${pad2(targetMonthIndex + 1)}`;
}

/**
 * Resuelve el rango inclusivo [start, end] completo de un mes YYYY-MM.
 */
export function resolveMonthRange(ym: string): { start: string; end: string } {
  const match = /^(\d{4})-(\d{2})$/.exec(ym.trim());
  if (!match) {
    return resolvePeriodRange('month');
  }
  const year = Number(match[1]);
  const month = Number(match[2]);
  const lastDay = lastDayOfMonth(year, month);
  return {
    start: `${year}-${pad2(month)}-01`,
    end: `${year}-${pad2(month)}-${pad2(lastDay)}`,
  };
}

/**
 * Formatea YYYY-MM como título legible (ej. "Diciembre 2026").
 */
export function formatMonthTitle(ym: string): string {
  const match = /^(\d{4})-(\d{2})$/.exec(ym.trim());
  if (!match) return ym;
  const year = match[1];
  const monthIdx = Number(match[2]) - 1;
  return `${MONTH_NAMES_ES[monthIdx] ?? match[2]} ${year}`;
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
