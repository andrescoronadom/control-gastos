import { describe, expect, it } from 'vitest';
import type { Order, OrderPayment } from '../models/order';
import {
  calculateOrderBalance,
  isOrderOverdueUnpaid,
  mapExternalSheetStatus,
  nextOrderStatus,
  toExternalSheetStatus,
} from './order-balance';

function makeOrder(overrides: Partial<Order> = {}): Order {
  return {
    id: 'ord-1',
    origin: 'manual',
    orderNumber: 'PED-001',
    customerName: 'Laura Gómez',
    groupId: 'grp-business',
    items: [
      {
        description: 'Torta chocolate',
        quantity: 1,
        unitPriceMinor: 150000,
        totalPriceMinor: 150000,
      },
    ],
    subtotalMinor: 150000,
    deliveryFeeMinor: 0,
    discountMinor: 0,
    totalAmountMinor: 150000,
    currency: 'COP',
    orderedOn: '2026-12-10',
    deliveryOn: '2026-12-11',
    status: 'pending',
    createdAt: '2026-12-10T10:00:00.000Z',
    updatedAt: '2026-12-10T10:00:00.000Z',
    ...overrides,
  };
}

function makePayment(overrides: Partial<OrderPayment> = {}): OrderPayment {
  return {
    id: 'pay-1',
    orderId: 'ord-1',
    amountMinor: 60000,
    currency: 'COP',
    paidOn: '2026-12-10',
    paymentMethod: 'transfer',
    status: 'confirmed',
    createdAt: '2026-12-10T11:00:00.000Z',
    ...overrides,
  };
}

describe('order-balance service', () => {
  it('calcula abonos parciales, pago total, sobrepago, reembolsos y margen directo', () => {
    const order = makeOrder();

    const partial = calculateOrderBalance(
      order,
      [makePayment({ amountMinor: 60000 })],
      20000,
    );
    expect(partial.paidConfirmedMinor).toBe(60000);
    expect(partial.balanceDueMinor).toBe(90000);
    expect(partial.paymentStatus).toBe('partial');
    expect(partial.directMarginMinor).toBe(40000);

    const paid = calculateOrderBalance(order, [
      makePayment({ id: 'p1', amountMinor: 60000 }),
      makePayment({ id: 'p2', amountMinor: 90000 }),
      makePayment({ id: 'p3', amountMinor: 30000, status: 'refunded' }),
    ]);
    expect(paid.paidConfirmedMinor).toBe(150000);
    expect(paid.balanceDueMinor).toBe(0);
    expect(paid.paymentStatus).toBe('paid');

    const overpaid = calculateOrderBalance(order, [
      makePayment({ amountMinor: 170000 }),
    ]);
    expect(overpaid.balanceDueMinor).toBe(0);
    expect(overpaid.paymentStatus).toBe('overpaid');
  });

  it('devuelve saldo 0 para pedidos cancelados y detecta vencidos sin pagar', () => {
    const active = makeOrder({ deliveryOn: '2026-12-10' });
    const unpaid = calculateOrderBalance(active, []);
    expect(isOrderOverdueUnpaid(active, unpaid, '2026-12-12')).toBe(true);

    const cancelled = makeOrder({ status: 'cancelled' });
    const cancelledBal = calculateOrderBalance(cancelled, [
      makePayment({ amountMinor: 50000 }),
    ]);
    expect(cancelledBal.balanceDueMinor).toBe(0);
    expect(isOrderOverdueUnpaid(cancelled, cancelledBal, '2026-12-12')).toBe(
      false,
    );
  });

  it('mapea estados de Google Sheets y emite Cancelado exactamente para cupos web', () => {
    expect(mapExternalSheetStatus('cancelado')).toBe('cancelled');
    expect(mapExternalSheetStatus('En preparación')).toBe('in_progress');
    expect(mapExternalSheetStatus('Entregado')).toBe('delivered');
    expect(mapExternalSheetStatus('Pendiente Pago')).toBe('pending');

    expect(toExternalSheetStatus('cancelled', 'unpaid')).toBe('Cancelado');
    expect(toExternalSheetStatus('pending', 'partial')).toBe('Abonado');
    expect(toExternalSheetStatus('pending', 'paid')).toBe('Pagado');
    expect(nextOrderStatus('pending')).toBe('in_progress');
    expect(nextOrderStatus('in_progress')).toBe('delivered');
    expect(nextOrderStatus('delivered')).toBeNull();
  });

  it('calcula paidDeliveryFeeMinor y remainingDeliveryFeeMinor excluyendo reembolsados y cancelados', () => {
    const order = makeOrder({
      deliveryFeeMinor: 15000,
      totalAmountMinor: 165000,
    });

    const partial = calculateOrderBalance(order, [
      makePayment({ id: 'p1', amountMinor: 85000, deliveryFeeMinor: 10000 }),
      makePayment({
        id: 'p2',
        amountMinor: 25000,
        deliveryFeeMinor: 5000,
        status: 'refunded',
      }),
    ]);

    expect(partial.paidDeliveryFeeMinor).toBe(10000);
    expect(partial.remainingDeliveryFeeMinor).toBe(5000);

    const cancelled = makeOrder({
      deliveryFeeMinor: 15000,
      totalAmountMinor: 165000,
      status: 'cancelled',
    });
    const cancelledBal = calculateOrderBalance(cancelled, [
      makePayment({ id: 'p3', amountMinor: 85000, deliveryFeeMinor: 10000 }),
    ]);
    expect(cancelledBal.paidDeliveryFeeMinor).toBe(10000);
    expect(cancelledBal.remainingDeliveryFeeMinor).toBe(0);
  });
});
