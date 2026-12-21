import type { Income } from '../models/income';
import type { Order, OrderPayment } from '../models/order';
import { formatMoney } from './money';

export const ORDER_PAYMENT_INCOME_ID_PREFIX = 'inc-op-';

export function buildOrderPaymentIncomeId(paymentId: string): string {
  return `${ORDER_PAYMENT_INCOME_ID_PREFIX}${paymentId}`;
}

/**
 * Construye el registro de `Income` vinculado a un `OrderPayment` confirmado.
 * Se deja `groupId` en `undefined` porque los ingresos no se asocian a grupos de gastos.
 */
export function buildIncomeFromOrderPayment(
  order: Order,
  payment: OrderPayment,
  incomePocketId?: string,
): Income {
  const titleParts = [order.orderNumber.trim(), order.customerName.trim()].filter(
    Boolean,
  );
  const title =
    titleParts.length > 0
      ? `Pago pedido ${titleParts.join(' · ')}`
      : 'Pago de pedido';

  const noteParts: string[] = [];
  if (payment.deliveryFeeMinor && payment.deliveryFeeMinor > 0) {
    noteParts.push(
      `Incluye domicilio: ${formatMoney(payment.deliveryFeeMinor, payment.currency)}`,
    );
  }
  if (payment.discountMinor && payment.discountMinor > 0) {
    noteParts.push(
      `Descuento: ${formatMoney(payment.discountMinor, payment.currency)}`,
    );
  }
  if (payment.reference?.trim()) {
    noteParts.push(`Ref: ${payment.reference.trim()}`);
  }
  if (payment.note?.trim()) {
    noteParts.push(payment.note.trim());
  }

  return {
    id: buildOrderPaymentIncomeId(payment.id),
    amountMinor: payment.amountMinor,
    currency: payment.currency,
    baseAmountMinor: payment.amountMinor,
    savedAmountMinor: 0,
    occurredOn: payment.paidOn,
    title,
    sourceTag: 'pedido',
    groupId: undefined,
    incomePocketId,
    paymentMethod: payment.paymentMethod,
    includeInPnl: true,
    orderId: order.id,
    orderPaymentId: payment.id,
    note: noteParts.length > 0 ? noteParts.join(' · ') : undefined,
    createdAt: payment.createdAt,
    updatedAt: payment.updatedAt ?? payment.createdAt,
  };
}
