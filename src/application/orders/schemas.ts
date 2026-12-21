import { z } from 'zod';

const YMD_REGEX = /^\d{4}-\d{2}-\d{2}$/;

const optionalYmd = z
  .string()
  .trim()
  .optional()
  .transform((v) => (v === '' ? undefined : v))
  .refine((v) => v === undefined || YMD_REGEX.test(v), {
    message: 'Usa una fecha válida (AAAA-MM-DD).',
  });

export const orderItemSchema = z.object({
  description: z
    .string()
    .trim()
    .min(1, 'Describe el producto del pedido.')
    .max(120, 'La descripción no puede superar 120 caracteres.'),
  quantity: z
    .number({ message: 'Cantidad inválida.' })
    .int('La cantidad debe ser entera.')
    .positive('La cantidad debe ser al menos 1.'),
  unitPriceMinor: z
    .number({ message: 'Precio unitario inválido.' })
    .int('El precio unitario debe ser entero.')
    .nonnegative('El precio unitario no puede ser negativo.'),
  totalPriceMinor: z
    .number({ message: 'Subtotal inválido.' })
    .int('El subtotal debe ser entero.')
    .nonnegative('El subtotal no puede ser negativo.'),
  productId: z.string().optional(),
});

export const orderInputSchema = z
  .object({
    customerName: z
      .string()
      .trim()
      .min(2, 'Escribe el nombre del cliente.')
      .max(120, 'El nombre no puede superar 120 caracteres.'),
    customerPhone: z
      .string()
      .trim()
      .max(40, 'El teléfono no puede superar 40 caracteres.')
      .optional()
      .transform((v) => (v === '' ? undefined : v)),
    groupId: z
      .string()
      .trim()
      .optional()
      .transform((v) => (v === '' ? undefined : v)),
    orderedOn: z
      .string()
      .trim()
      .regex(YMD_REGEX, 'Usa una fecha de pedido válida (AAAA-MM-DD).'),
    deliveryOn: optionalYmd,
    deliverySlot: z.enum(['Mañana', 'Tarde']).optional(),
    deliveryMethod: z
      .enum(['Domicilio', 'Recoger en tienda', 'Recoger en Envigado'])
      .optional(),
    deliveryAddress: z
      .string()
      .trim()
      .max(500, 'La dirección no puede superar 500 caracteres.')
      .optional()
      .transform((v) => (v === '' ? undefined : v)),
    notes: z
      .string()
      .trim()
      .max(1000, 'Las notas no pueden superar 1000 caracteres.')
      .optional()
      .transform((v) => (v === '' ? undefined : v)),
    deliveryFeeMinor: z
      .number()
      .int('El costo de envío debe ser entero.')
      .nonnegative('El costo de envío no puede ser negativo.')
      .default(0),
    discountMinor: z
      .number()
      .int('El descuento debe ser entero.')
      .nonnegative('El descuento no puede ser negativo.')
      .default(0),
    items: z.array(orderItemSchema).default([]),
    manualTotalMinor: z
      .number()
      .int('El total debe ser entero.')
      .nonnegative('El total no puede ser negativo.')
      .optional(),
  })
  .refine(
    (data) => {
      if (data.items.length > 0) {
        const subtotal = data.items.reduce(
          (sum, item) => sum + item.totalPriceMinor,
          0,
        );
        return subtotal + data.deliveryFeeMinor - data.discountMinor > 0;
      }
      return (data.manualTotalMinor ?? 0) > 0;
    },
    {
      path: ['items'],
      message: 'Agrega al menos un producto o indica un monto total mayor a cero.',
    },
  );

export type OrderInput = z.input<typeof orderInputSchema>;

export const orderPaymentInputSchema = z
  .object({
    amountMinor: z
      .number({ message: 'Escribe un monto mayor que cero.' })
      .int('Escribe un monto entero válido.')
      .positive('Escribe un monto mayor que cero.'),
    deliveryFeeMinor: z
      .number({ message: 'Escribe un valor de domicilio válido.' })
      .int('El valor del domicilio debe ser entero.')
      .nonnegative('El valor del domicilio no puede ser negativo.')
      .default(0),
    discountMinor: z
      .number({ message: 'Escribe un valor de descuento válido.' })
      .int('El descuento debe ser entero.')
      .nonnegative('El descuento no puede ser negativo.')
      .default(0),
    paidOn: z
      .string()
      .trim()
      .regex(YMD_REGEX, 'Usa una fecha de pago válida (AAAA-MM-DD).'),
    paymentMethod: z.enum(
      ['cash', 'debit_card', 'credit_card', 'transfer', 'other'],
      { message: 'Elige un método de pago válido.' },
    ),
    incomePocketId: z
      .string()
      .trim()
      .optional()
      .transform((v) => (v === '' ? undefined : v)),
    reference: z
      .string()
      .trim()
      .max(80, 'La referencia no puede superar 80 caracteres.')
      .optional()
      .transform((v) => (v === '' ? undefined : v)),
    note: z
      .string()
      .trim()
      .max(300, 'La nota no puede superar 300 caracteres.')
      .optional()
      .transform((v) => (v === '' ? undefined : v)),
  })
  .refine((data) => data.deliveryFeeMinor <= data.amountMinor, {
    path: ['deliveryFeeMinor'],
    message: 'El valor del domicilio no puede superar el total del pago.',
  });

export type OrderPaymentInput = z.input<typeof orderPaymentInputSchema>;
