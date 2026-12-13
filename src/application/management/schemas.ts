import { z } from 'zod';

const YMD_REGEX = /^\d{4}-\d{2}-\d{2}$/;
const HEX_COLOR_REGEX = /^#[0-9A-Fa-f]{6}$/;

const optionalYmd = z
  .string()
  .trim()
  .optional()
  .transform((val) => (val === '' ? undefined : val))
  .refine((val) => val === undefined || YMD_REGEX.test(val), {
    message: 'Usa el formato de fecha AAAA-MM-DD.',
  });

export const groupInputSchema = z
  .object({
    name: z
      .string()
      .trim()
      .min(2, 'Escribe un nombre de al menos 2 caracteres.')
      .max(60, 'El nombre no puede superar 60 caracteres.'),
    groupKind: z.enum(['personal', 'business', 'event'], {
      message: 'Elige un tipo de grupo válido.',
    }),
    color: z
      .string()
      .trim()
      .regex(HEX_COLOR_REGEX, 'Elige un color válido en formato HEX.'),
    icon: z.string().trim().min(1, 'Elige un ícono para el grupo.'),
    description: z
      .string()
      .trim()
      .max(200, 'La descripción no puede superar 200 caracteres.')
      .optional()
      .transform((val) => (val === '' ? undefined : val)),
    startsOn: optionalYmd,
    endsOn: optionalYmd,
  })
  .refine(
    (data) => {
      if (data.startsOn && data.endsOn) {
        return data.endsOn >= data.startsOn;
      }
      return true;
    },
    {
      path: ['endsOn'],
      message: 'La fecha final no puede ser anterior a la fecha inicial.',
    },
  );

export type GroupInput = z.input<typeof groupInputSchema>;

export const categoryInputSchema = z.object({
  name: z
    .string()
    .trim()
    .min(2, 'Escribe un nombre de al menos 2 caracteres.')
    .max(40, 'El nombre no puede superar 40 caracteres.'),
  scope: z.enum(['personal', 'business', 'both'], {
    message: 'Elige un ámbito válido.',
  }),
  color: z
    .string()
    .trim()
    .regex(HEX_COLOR_REGEX, 'Elige un color válido en formato HEX.'),
  icon: z.string().trim().min(1, 'Elige un ícono para la categoría.'),
});

export type CategoryInput = z.input<typeof categoryInputSchema>;

export const budgetInputSchema = z
  .object({
    name: z
      .string()
      .trim()
      .min(2, 'Escribe un nombre de al menos 2 caracteres.')
      .max(60, 'El nombre no puede superar 60 caracteres.'),
    targetType: z.enum(['group', 'category'], {
      message: 'Elige si aplica a un grupo o categoría.',
    }),
    targetId: z.string().trim().min(1, 'Selecciona el objetivo del presupuesto.'),
    periodType: z.enum(['monthly', 'custom_range'], {
      message: 'Elige un tipo de periodo válido.',
    }),
    startsOn: optionalYmd,
    endsOn: optionalYmd,
    limitAmountMinor: z
      .number({ message: 'Ingresa un monto límite válido.' })
      .int('El límite debe ser un valor entero.')
      .positive('El límite debe ser mayor a cero.'),
    warnThresholdPct: z
      .number({ message: 'Ingresa un porcentaje válido.' })
      .int()
      .min(10, 'El umbral debe estar entre 10% y 99%.')
      .max(99, 'El umbral debe estar entre 10% y 99%.'),
    isActive: z.boolean(),
  })
  .superRefine((data, ctx) => {
    if (data.periodType === 'custom_range') {
      if (!data.startsOn) {
        ctx.addIssue({
          code: 'custom',
          path: ['startsOn'],
          message: 'Indica la fecha de inicio para rango personalizado.',
        });
      }
      if (!data.endsOn) {
        ctx.addIssue({
          code: 'custom',
          path: ['endsOn'],
          message: 'Indica la fecha final para rango personalizado.',
        });
      }
      if (data.startsOn && data.endsOn && data.endsOn < data.startsOn) {
        ctx.addIssue({
          code: 'custom',
          path: ['endsOn'],
          message: 'La fecha final no puede ser anterior a la fecha inicial.',
        });
      }
    }
  });

export type BudgetInput = z.input<typeof budgetInputSchema>;

export const recurringTemplateInputSchema = z.object({
  title: z
    .string()
    .trim()
    .min(2, 'Escribe un título de al menos 2 caracteres.')
    .max(60, 'El título no puede superar 60 caracteres.'),
  merchant: z
    .string()
    .trim()
    .min(2, 'Escribe el comercio o proveedor.')
    .max(80, 'El comercio no puede superar 80 caracteres.'),
  amountMinor: z
    .number({ message: 'Ingresa un monto válido.' })
    .int('El monto debe ser un valor entero.')
    .positive('El monto debe ser mayor a cero.'),
  groupId: z.string().trim().min(1, 'Elige un grupo.'),
  categoryId: z.string().trim().min(1, 'Elige una categoría.'),
  paymentMethod: z.enum(
    ['cash', 'debit_card', 'credit_card', 'transfer', 'other'],
    { message: 'Elige un método de pago válido.' },
  ),
  frequency: z.enum(['weekly', 'biweekly', 'monthly', 'yearly'], {
    message: 'Elige una frecuencia válida.',
  }),
  nextDueOn: z
    .string()
    .trim()
    .regex(YMD_REGEX, 'Usa el formato de fecha AAAA-MM-DD.'),
  isActive: z.boolean(),
});

export type RecurringTemplateInput = z.input<typeof recurringTemplateInputSchema>;

export function zodErrorsToFieldMap(
  error: z.ZodError,
): Record<string, string> {
  const fieldErrors: Record<string, string> = {};
  for (const issue of error.issues) {
    const key = issue.path.length > 0 ? String(issue.path[0]) : 'form';
    if (!fieldErrors[key]) {
      fieldErrors[key] = issue.message;
    }
  }
  return fieldErrors;
}
