import { normalizeText } from './text';

export interface DuplicateCandidate {
  totalAmountMinor: number;
  occurredOn: string;
  merchant: string;
}

const MS_PER_DAY = 86_400_000;

function parseUtcDayMs(ymd: string): number | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(ymd.trim());
  if (!match) {
    return null;
  }
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const utc = Date.UTC(year, month - 1, day);
  const check = new Date(utc);
  if (
    check.getUTCFullYear() !== year ||
    check.getUTCMonth() !== month - 1 ||
    check.getUTCDate() !== day
  ) {
    return null;
  }
  return utc;
}

/**
 * Detecta posibles gastos duplicados: mismo monto, fecha dentro de ±1 día
 * y comercio normalizado equivalente o contenido.
 */
export function findPossibleDuplicates<T extends DuplicateCandidate>(
  candidate: DuplicateCandidate,
  existing: ReadonlyArray<T>,
): T[] {
  const candidateDay = parseUtcDayMs(candidate.occurredOn);
  const candidateMerchant = normalizeText(candidate.merchant);

  if (candidateDay === null || !candidateMerchant) {
    return [];
  }

  return existing.filter((item) => {
    if (item.totalAmountMinor !== candidate.totalAmountMinor) {
      return false;
    }

    const itemDay = parseUtcDayMs(item.occurredOn);
    if (itemDay === null || Math.abs(itemDay - candidateDay) > MS_PER_DAY) {
      return false;
    }

    const itemMerchant = normalizeText(item.merchant);
    if (!itemMerchant) {
      return false;
    }

    return (
      itemMerchant === candidateMerchant ||
      itemMerchant.includes(candidateMerchant) ||
      candidateMerchant.includes(itemMerchant)
    );
  });
}
