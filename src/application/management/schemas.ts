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
