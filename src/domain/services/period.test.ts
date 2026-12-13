import { describe, expect, it } from 'vitest';
import { addDaysYmd, resolvePeriodRange } from './period';

describe('period service', () => {
  it('resuelve rango de mes regular y año bisiesto en febrero', () => {
    expect(resolvePeriodRange('month', '2026-02-10')).toEqual({
      start: '2026-02-01',
      end: '2026-02-28',
    });
    expect(resolvePeriodRange('month', '2028-02-10')).toEqual({
      start: '2028-02-01',
      end: '2028-02-29',
    });
  });

  it('resuelve prev_month cruzando de enero a diciembre del año anterior', () => {
    expect(resolvePeriodRange('prev_month', '2026-01-15')).toEqual({
      start: '2025-12-01',
      end: '2025-12-31',
    });
  });

  it('resuelve rango de 7 días incluyendo hoy y suma días correctamente', () => {
    expect(resolvePeriodRange('7d', '2026-12-12')).toEqual({
      start: '2026-12-06',
      end: '2026-12-12',
    });
    expect(addDaysYmd('2026-03-01', -1)).toBe('2026-02-28');
  });
});
