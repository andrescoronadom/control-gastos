import { describe, expect, it } from 'vitest';
import { findPossibleDuplicates } from './duplicate-detector';

describe('duplicate-detector service', () => {
  const existing = [
    {
      id: 'exp-1',
      totalAmountMinor: 45000,
      occurredOn: '2026-12-10',
      merchant: 'Panadería El Trigo',
    },
    {
      id: 'exp-2',
      totalAmountMinor: 60000,
      occurredOn: '2026-12-10',
      merchant: 'Farmacia Central',
    },
  ];

  it('detecta posible duplicado con diferencia de ±1 día y tildes/mayúsculas distintas', () => {
    const hits = findPossibleDuplicates(
      {
        totalAmountMinor: 45000,
        occurredOn: '2026-12-11',
        merchant: 'panaderia el trigo',
      },
      existing,
    );
    expect(hits).toHaveLength(1);
    expect(hits[0].id).toBe('exp-1');
  });

  it('no marca duplicado cuando el monto es distinto o supera ±1 día', () => {
    expect(
      findPossibleDuplicates(
        {
          totalAmountMinor: 46000,
          occurredOn: '2026-12-10',
          merchant: 'Panadería El Trigo',
        },
        existing,
      ),
    ).toHaveLength(0);

    expect(
      findPossibleDuplicates(
        {
          totalAmountMinor: 45000,
          occurredOn: '2026-12-12',
          merchant: 'Panadería El Trigo',
        },
        existing,
      ),
    ).toHaveLength(0);
  });
});
