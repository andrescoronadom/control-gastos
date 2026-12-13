import { describe, expect, it } from 'vitest';
import { validateAllocations } from './split-validator';

describe('split-validator service', () => {
  it('acepta asignaciones cuya suma coincide exactamente con el total', () => {
    const res = validateAllocations(120000, [
      { amountMinor: 80000 },
      { amountMinor: 40000 },
    ]);
    expect(res.ok).toBe(true);
    expect(res.sumMinor).toBe(120000);
    expect(res.diffMinor).toBe(0);
    expect(res.errors).toHaveLength(0);
  });

  it('rechaza lista vacía o montos menores o iguales a cero', () => {
    expect(validateAllocations(50000, []).ok).toBe(false);
    const nonPositive = validateAllocations(50000, [
      { amountMinor: 50000 },
      { amountMinor: 0 },
    ]);
    expect(nonPositive.ok).toBe(false);
  });

  it('reporta diferencia cuando la suma no coincide con el total', () => {
    const res = validateAllocations(100000, [
      { amountMinor: 60000 },
      { amountMinor: 30000 },
    ]);
    expect(res.ok).toBe(false);
    expect(res.sumMinor).toBe(90000);
    expect(res.diffMinor).toBe(10000);
  });
});
