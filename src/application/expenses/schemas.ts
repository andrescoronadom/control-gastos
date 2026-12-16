import { z } from 'zod';

const YMD_REGEX = /^\d{4}-\d{2}-\d{2}$/;

export const expenseAllocationInputSchema = z.object({
  groupId: z.string().trim().min(1, 'Elige un grupo.'),
  categoryId: z.string().trim().min(1, 'Elige una categoría.'),
  amountMinor: z
    .number({ message: 'Ingresa un monto válido.' })
    .int('El monto de la línea debe ser entero.')
    .positive('El monto de la línea debe ser mayor que cero.'),
  orderId: z
    .string()
    .trim()
    .optional()
    .transform((val) => (val === '' ? undefined : val)),
  memo: z
    .string()
    .trim()
    .max(120, 'La nota de línea no puede superar 120 caracteres.')
    .optional()
    .transform((val) => (val === '' ? undefined : val)),
});

export type ExpenseAllocationInput = z.input<typeof expenseAllocationInputSchema>;

export const expenseInputSchema = z.object({
  amountMinor: z
    .number({ message: 'Escribe un monto mayor que cero.' })
    .int('Escribe un monto entero válido.')
    .positive('Escribe un monto mayor que cero.')
    .max(1_000_000_000_000, 'El monto supera el límite permitido.'),
  occurredOn: z
    .string()
    .trim()
    .regex(YMD_REGEX, 'Usa una fecha válida (AAAA-MM-DD).'),
  merchant: z
    .string()
    .trim()
    .min(2, 'Escribe dónde o en qué gastaste.')
    .max(80, 'El comercio o descripción no puede superar 80 caracteres.'),
  note: z
    .string()
    .trim()
    .max(300, 'La nota no puede superar 300 caracteres.')
    .optional()
    .transform((val) => (val === '' ? undefined : val)),
  paymentMethod: z.enum(
    ['cash', 'debit_card', 'credit_card', 'transfer', 'other'],
    { message: 'Elige un método de pago válido.' },
  ),
  incomePocketId: z
    .string()
    .trim()
    .optional()
    .transform((val) => (val === '' ? undefined : val)),
  groupId: z.string().trim().min(1, 'Elige un grupo.'),
  categoryId: z.string().trim().min(1, 'Elige una categoría.'),
  orderId: z
    .string()
    .trim()
    .optional()
    .transform((val) => (val === '' ? undefined : val)),
  taxAmountMinor: z
    .number()
    .int('El impuesto debe ser un valor entero.')
    .nonnegative('El impuesto no puede ser negativo.')
    .optional(),
  allocations: z
    .array(expenseAllocationInputSchema)
    .min(2, 'La división requiere al menos 2 líneas.')
    .optional(),
});

export type ExpenseInput = z.input<typeof expenseInputSchema>;
