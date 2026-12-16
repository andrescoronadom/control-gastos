import type { Income } from '../models/income';

export interface IncomeMonthSummary {
  totalMinor: number;
  savedMinor: number;
  savedPct: number | null;
  count: number;
}

export interface SixMonthIncomePoint {
  ym: string;
  label: string;
  incomeMinor: number;
  savedMinor: number;
  cumulativeSavedMinor: number;
}

const MONTH_SHORT_ES = [
  'Ene',
  'Feb',
  'Mar',
  'Abr',
  'May',
  'Jun',
  'Jul',
  'Ago',
  'Sep',
  'Oct',
  'Nov',
  'Dic',
];

/**
 * Calcula el monto de ahorro entero a partir de un porcentaje (0..100).
 */
export function computeSavedAmountFromPct(
  amountMinor: number,
  pct: number,
): number {
  if (!Number.isFinite(amountMinor) || amountMinor <= 0 || !Number.isFinite(pct)) {
    return 0;
  }
  const clampedPct = Math.max(0, Math.min(100, pct));
  return Math.min(amountMinor, Math.round((amountMinor * clampedPct) / 100));
}

/**
 * Calcula el porcentaje (con 1 decimal máximo) dado un monto total y el ahorro apartado.
 */
export function computeSavedPctFromAmount(
  amountMinor: number,
  savedAmountMinor: number,
): number {
  if (
    !Number.isFinite(amountMinor) ||
    amountMinor <= 0 ||
    !Number.isFinite(savedAmountMinor) ||
    savedAmountMinor <= 0
  ) {
    return 0;
  }
  const clampedSaved = Math.min(amountMinor, savedAmountMinor);
  return Math.round((clampedSaved / amountMinor) * 1000) / 10;
}

/**
 * Filtra ingresos según el grupo activo ('all' devuelve todos).
 */
export function filterIncomesByGroup(
  incomes: ReadonlyArray<Income>,
  groupId: string,
): Income[] {
  if (!groupId || groupId === 'all') {
    return [...incomes];
  }
  return incomes.filter((inc) => inc.groupId === groupId);
}

/**
 * Resume ingresos y ahorro de un mes concreto (`YYYY-MM`).
 */
export function summarizeIncomesForMonth(
  incomes: ReadonlyArray<Income>,
  ym: string,
  groupId = 'all',
): IncomeMonthSummary {
  const scoped = filterIncomesByGroup(incomes, groupId).filter((inc) =>
    inc.occurredOn.startsWith(ym),
  );
  const totalMinor = scoped.reduce((sum, inc) => sum + inc.baseAmountMinor, 0);
  const savedMinor = scoped.reduce(
    (sum, inc) => sum + (inc.savedAmountMinor ?? 0),
    0,
  );
  const savedPct =
    totalMinor > 0 ? Math.round((savedMinor / totalMinor) * 1000) / 10 : null;

  return {
    totalMinor,
    savedMinor,
    savedPct,
    count: scoped.length,
  };
}

function shiftYearMonth(referenceYm: string, deltaMonths: number): string {
  const [yStr, mStr] = referenceYm.split('-');
  const year = Number(yStr) || 2026;
  const monthIndex = (Number(mStr) || 1) - 1;
  const totalMonths = year * 12 + monthIndex + deltaMonths;
  const targetYear = Math.floor(totalMonths / 12);
  const targetMonthIndex = ((totalMonths % 12) + 12) % 12;
  return `${targetYear}-${String(targetMonthIndex + 1).padStart(2, '0')}`;
}

function formatMonthShort(ym: string): string {
  const monthIdx = Number(ym.split('-')[1]) - 1;
  return MONTH_SHORT_ES[monthIdx] ?? ym.slice(5);
}

/**
 * Construye serie de N meses terminando en `referenceYm` (`YYYY-MM`) con
 * ingresos mensuales y ahorro acumulado dentro de la ventana.
 */
export function buildSixMonthIncomeSeries(
  incomes: ReadonlyArray<Income>,
  referenceYm: string,
  groupId = 'all',
  months = 6,
): SixMonthIncomePoint[] {
  const scoped = filterIncomesByGroup(incomes, groupId);
  const byYm = new Map<string, { incomeMinor: number; savedMinor: number }>();

  for (const inc of scoped) {
    const ym = inc.occurredOn.slice(0, 7);
    const cur = byYm.get(ym) ?? { incomeMinor: 0, savedMinor: 0 };
    cur.incomeMinor += inc.baseAmountMinor;
    cur.savedMinor += inc.savedAmountMinor ?? 0;
    byYm.set(ym, cur);
  }

  const points: SixMonthIncomePoint[] = [];
  let runningSaved = 0;

  for (let offset = -(months - 1); offset <= 0; offset += 1) {
    const ym = shiftYearMonth(referenceYm, offset);
    const entry = byYm.get(ym) ?? { incomeMinor: 0, savedMinor: 0 };
    runningSaved += entry.savedMinor;
    points.push({
      ym,
      label: formatMonthShort(ym),
      incomeMinor: entry.incomeMinor,
      savedMinor: entry.savedMinor,
      cumulativeSavedMinor: runningSaved,
    });
  }

  return points;
}
