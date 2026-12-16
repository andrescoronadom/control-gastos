import { z } from 'zod';

const YMD_REGEX = /^\d{4}-\d{2}-\d{2}$/;

export const incomeInputSchema = z
  .object({
    amountMinor: z
      .number({ message: 'Escribe un monto mayor que cero.' })
      .int('El monto debe ser un entero en unidad menor.')
      .positive('Escribe un monto mayor que cero.'),
    currency: z.enum(['COP', 'USD', 'MXN', 'EUR']).optional(),
    exchangeRateToBase: z
      .number()
      .positive('La tasa de cambio debe ser mayor que cero.')
      .optional(),
    occurredOn: z
      .string()
      .trim()
      .regex(YMD_REGEX, 'Usa una fecha válida (AAAA-MM-DD).'),
    title: z
      .string()
      .trim()
      .min(1, 'Describe brevemente el origen del ingreso.')
      .max(120, 'El concepto no puede superar 120 caracteres.'),
    sourceTag: z
      .string()
      .trim()
      .max(40)
      .optional()
      .transform((v) => (v === '' ? undefined : v)),
    groupId: z
      .string()
      .trim()
      .optional()
      .transform((v) => (v === '' ? undefined : v)),
    incomePocketId: z
      .string()
      .trim()
      .optional()
      .transform((v) => (v === '' ? undefined : v)),
    paymentMethod: z.enum(
      ['cash', 'debit_card', 'credit_card', 'transfer', 'other'],
      { message: 'Elige un método de cobro válido.' },
    ),
    paymentAccountId: z
      .string()
      .trim()
      .optional()
      .transform((v) => (v === '' ? undefined : v)),
    savedAmountMinor: z
      .number({ message: 'Escribe un valor de ahorro válido.' })
      .int('El ahorro debe ser un entero.')
      .nonnegative('El ahorro no puede ser negativo.')
      .default(0),
    savedPct: z
      .number()
      .min(0, 'El porcentaje mínimo es 0%.')
      .max(100, 'El porcentaje no puede superar 100%.')
      .optional(),
    savingsGoalId: z
      .string()
      .trim()
      .optional()
      .transform((v) => (v === '' ? undefined : v)),
    includeInPnl: z.boolean().optional(),
    note: z
      .string()
      .trim()
      .max(500, 'La nota no puede superar 500 caracteres.')
      .optional()
      .transform((v) => (v === '' ? undefined : v)),
    repeatFrequency: z
      .enum(['weekly', 'biweekly', 'monthly', 'yearly'])
      .optional(),
  })
  .refine((data) => data.savedAmountMinor <= data.amountMinor, {
    path: ['savedAmountMinor'],
    message: 'El ahorro apartado no puede superar el valor del ingreso.',
  });

export type IncomeInput = z.input<typeof incomeInputSchema>;
