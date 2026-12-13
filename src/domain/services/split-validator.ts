export interface AllocationValidationResult {
  ok: boolean;
  sumMinor: number;
  diffMinor: number;
  errors: string[];
}

/**
 * Valida que las asignaciones (simples o divididas) sumen exactamente el total del gasto.
 */
export function validateAllocations(
  totalMinor: number,
  allocations: ReadonlyArray<{ amountMinor: number }>,
): AllocationValidationResult {
  const errors: string[] = [];

  if (!Number.isInteger(totalMinor) || totalMinor <= 0) {
    errors.push('El monto total debe ser un valor entero mayor que cero.');
  }

  if (allocations.length === 0) {
    errors.push('Debe existir al menos una asignación de grupo y categoría.');
    return {
      ok: false,
      sumMinor: 0,
      diffMinor: totalMinor,
      errors,
    };
  }

  let sumMinor = 0;
  for (let i = 0; i < allocations.length; i += 1) {
    const amount = allocations[i].amountMinor;
    if (!Number.isInteger(amount) || amount <= 0) {
      errors.push(
        `La asignación #${i + 1} debe tener un monto entero mayor que cero.`,
      );
    } else {
      sumMinor += amount;
    }
  }

  const diffMinor = totalMinor - sumMinor;
  if (diffMinor !== 0) {
    errors.push(
      'La suma de las asignaciones no coincide exactamente con el total del gasto.',
    );
  }

  return {
    ok: errors.length === 0,
    sumMinor,
    diffMinor,
    errors,
  };
}
