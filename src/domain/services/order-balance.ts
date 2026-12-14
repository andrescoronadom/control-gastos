import type { OrderStatus, PaymentStatus } from '../models/common';
import type {
  Order,
  OrderPayment,
  OrderProfitability,
} from '../models/order';
import { normalizeText } from './text';

/**
 * Calcula totales cobrados, saldo pendiente, estado de pago y margen directo
 * de un pedido. Los pagos con status !== 'confirmed' (ej. refunded) no suman.
 */
export function calculateOrderBalance(
  order: Order,
  payments: ReadonlyArray<OrderPayment>,
  directExpensesMinor = 0,
): OrderProfitability {
  const confirmedPayments = payments.filter((p) => p.status === 'confirmed');
  const paidConfirmedMinor = confirmedPayments.reduce(
    (sum, p) => sum + p.amountMinor,
    0,
  );
  const paidDeliveryFeeMinor = confirmedPayments.reduce(
    (sum, p) => sum + (p.deliveryFeeMinor ?? 0),
    0,
  );

  const balanceDueMinor =
    order.status === 'cancelled'
      ? 0
      : Math.max(0, order.totalAmountMinor - paidConfirmedMinor);

  const remainingDeliveryFeeMinor =
    order.status === 'cancelled'
      ? 0
      : Math.max(0, order.deliveryFeeMinor - paidDeliveryFeeMinor);

  let paymentStatus: PaymentStatus = 'unpaid';
  if (paidConfirmedMinor > order.totalAmountMinor) {
    paymentStatus = 'overpaid';
  } else if (paidConfirmedMinor === order.totalAmountMinor && paidConfirmedMinor > 0) {
    paymentStatus = 'paid';
  } else if (paidConfirmedMinor > 0) {
    paymentStatus = 'partial';
  }

  return {
    orderId: order.id,
    totalAmountMinor: order.totalAmountMinor,
    paidConfirmedMinor,
    paidDeliveryFeeMinor,
    remainingDeliveryFeeMinor,
    balanceDueMinor,
    paymentStatus,
    directExpensesMinor,
    directMarginMinor: paidConfirmedMinor - directExpensesMinor,
  };
}

/**
 * Indica si un pedido activo tiene fecha de entrega vencida y saldo pendiente.
 */
export function isOrderOverdueUnpaid(
  order: Order,
  balance: Pick<OrderProfitability, 'balanceDueMinor'>,
  today: string,
): boolean {
  return (
    order.status !== 'cancelled' &&
    Boolean(order.deliveryOn) &&
    order.deliveryOn! < today &&
    balance.balanceDueMinor > 0
  );
}

/**
 * Siguiente paso en el stepper operativo de pedidos (P4).
 */
export function nextOrderStatus(status: OrderStatus): OrderStatus | null {
  if (status === 'pending') return 'in_progress';
  if (status === 'in_progress') return 'delivered';
  return null;
}

/**
 * Traduce la columna Estado de Google Sheets al OrderStatus interno.
 * Respeta la regla de CapacityRepository.gs ('cancelado' case-insensitive).
 */
export function mapExternalSheetStatus(raw: string): OrderStatus {
  const normalized = normalizeText(raw);
  if (normalized === 'cancelado' || normalized === 'cancelled') {
    return 'cancelled';
  }
  if (normalized === 'entregado' || normalized === 'delivered') {
    return 'delivered';
  }
  if (
    normalized === 'en preparacion' ||
    normalized === 'en proceso' ||
    normalized === 'in_progress'
  ) {
    return 'in_progress';
  }
  return 'pending';
}

/**
 * Convierte el estado de la app al valor legible en la hoja Pedidos.
 * Devuelve exactamente 'Cancelado' cuando el pedido está cancelado para liberar
 * cupos diarios en la tienda web.
 */
export function toExternalSheetStatus(
  orderStatus: OrderStatus,
  paymentStatus: PaymentStatus,
): string {
  if (orderStatus === 'cancelled') {
    return 'Cancelado';
  }
  if (orderStatus === 'delivered') {
    return 'Entregado';
  }
  if (orderStatus === 'in_progress') {
    return 'En preparación';
  }
  if (paymentStatus === 'paid' || paymentStatus === 'overpaid') {
    return 'Pagado';
  }
  if (paymentStatus === 'partial') {
    return 'Abonado';
  }
  return 'Pendiente Pago';
}
