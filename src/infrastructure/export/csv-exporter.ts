import type { Category } from '../../domain/models/category';
import type { CurrencyCode } from '../../domain/models/common';
import type { Expense } from '../../domain/models/expense';
import type { ExpenseGroup } from '../../domain/models/group';
import type { Order, OrderPayment } from '../../domain/models/order';
import { minorToMajor } from '../../domain/services/money';
import { calculateOrderBalance } from '../../domain/services/order-balance';
import type { PnlReport } from '../../domain/services/pnl-calculator';
import {
  ORDER_STATUS_LABELS,
  PAYMENT_METHOD_LABELS,
  PAYMENT_STATUS_LABELS,
} from '../../presentation/labels';

const UTF8_BOM = '\uFEFF';

const EXPENSE_SOURCE_LABELS: Record<Expense['source'], string> = {
  manual: 'Manual',
  ocr_gemini: 'Factura (Gemini)',
  ocr_tesseract: 'Factura (OCR local)',
  recurring: 'Recurrente',
};

function escapeCsvCell(raw: string | number | undefined): string {
  const value = raw === undefined ? '' : String(raw);
  if (
    value.includes(',') ||
    value.includes('"') ||
    value.includes('\n') ||
    value.includes('\r')
  ) {
    return `"${value.replace(/"/g, '""')}"`;
  }
  return value;
}

function toCsvDocument(
  headers: ReadonlyArray<string>,
  rows: ReadonlyArray<ReadonlyArray<string | number | undefined>>,
): string {
  const lines = [
    headers.map(escapeCsvCell).join(','),
    ...rows.map((row) => row.map(escapeCsvCell).join(',')),
  ];
  return `${UTF8_BOM}${lines.join('\r\n')}`;
}

/**
 * Exporta movimientos desglosados por asignación para evitar doble conteo en facturas divididas.
 */
export function buildExpensesCsv(
  expenses: ReadonlyArray<Expense>,
  groupsById: ReadonlyMap<string, ExpenseGroup>,
  categoriesById: ReadonlyMap<string, Category>,
): string {
  const headers = [
    'Fecha',
    'Comercio',
    'Grupo',
    'Categoría',
    'Monto',
    'Moneda',
    'Método de pago',
    'Pedido vinculado',
    'Origen',
    'Nota',
  ];

  const rows: Array<Array<string | number | undefined>> = [];
  for (const exp of expenses) {
    for (const alloc of exp.allocations) {
      rows.push([
        exp.occurredOn,
        exp.merchant,
        groupsById.get(alloc.groupId)?.name ?? alloc.groupId,
        categoriesById.get(alloc.categoryId)?.name ?? alloc.categoryId,
        minorToMajor(alloc.amountMinor, exp.currency),
        exp.currency,
        PAYMENT_METHOD_LABELS[exp.paymentMethod],
        alloc.orderId ?? '',
        EXPENSE_SOURCE_LABELS[exp.source],
        alloc.memo ? `${exp.note ? `${exp.note} · ` : ''}${alloc.memo}` : exp.note ?? '',
      ]);
    }
  }

  return toCsvDocument(headers, rows);
}

export function buildOrdersCsv(
  orders: ReadonlyArray<Order>,
  paymentsByOrder: ReadonlyMap<string, ReadonlyArray<OrderPayment>>,
  groupsById: ReadonlyMap<string, ExpenseGroup>,
): string {
  const headers = [
    'Número',
    'Fecha pedido',
    'Fecha entrega',
    'Cliente',
    'Grupo',
    'Estado',
    'Estado pago',
    'Total',
    'Cobrado',
    'Saldo pendiente',
    'Moneda',
    'Origen',
  ];

  const rows = orders.map((order) => {
    const orderPayments = paymentsByOrder.get(order.id) ?? [];
    const balance = calculateOrderBalance(order, orderPayments);
    return [
      order.orderNumber,
      order.orderedOn,
      order.deliveryOn ?? '',
      order.customerName,
      groupsById.get(order.groupId)?.name ?? order.groupId,
      ORDER_STATUS_LABELS[order.status],
      PAYMENT_STATUS_LABELS[balance.paymentStatus],
      minorToMajor(order.totalAmountMinor, order.currency),
      minorToMajor(balance.paidConfirmedMinor, order.currency),
      minorToMajor(balance.balanceDueMinor, order.currency),
      order.currency,
      order.origin === 'web_sheet' ? 'Google Sheets' : 'Manual',
    ];
  });

  return toCsvDocument(headers, rows);
}

export function buildOrderPaymentsCsv(
  payments: ReadonlyArray<OrderPayment>,
  ordersById: ReadonlyMap<string, Order>,
): string {
  const headers = [
    'Fecha pago',
    'Número pedido',
    'Cliente',
    'Monto',
    'Moneda',
    'Método',
    'Estado',
    'Referencia',
    'Nota',
  ];

  const rows = payments.map((pay) => {
    const order = ordersById.get(pay.orderId);
    return [
      pay.paidOn,
      order?.orderNumber ?? pay.orderId,
      order?.customerName ?? '',
      minorToMajor(pay.amountMinor, pay.currency),
      pay.currency,
      PAYMENT_METHOD_LABELS[pay.paymentMethod],
      pay.status === 'confirmed' ? 'Confirmado' : 'Reembolsado',
      pay.reference ?? '',
      pay.note ?? '',
    ];
  });

  return toCsvDocument(headers, rows);
}

export function buildPnlSummaryCsv(
  report: PnlReport,
  currency: CurrencyCode,
): string {
  const headers = ['Indicador', 'Valor', 'Moneda'];
  const { summary } = report;

  const rows: Array<Array<string | number>> = [
    ['Periodo inicio', summary.periodStart, ''],
    ['Periodo fin', summary.periodEnd, ''],
    [
      'Ingresos cobrados (caja)',
      minorToMajor(summary.collectedRevenueMinor, currency),
      currency,
    ],
    [
      'Ventas facturadas',
      minorToMajor(summary.billedSalesMinor, currency),
      currency,
    ],
    [
      'Saldo por cobrar (cartera)',
      minorToMajor(summary.accountsReceivableMinor, currency),
      currency,
    ],
    [
      'Gastos operativos incluidos',
      minorToMajor(summary.totalExpensesMinor, currency),
      currency,
    ],
    [
      'Utilidad / Pérdida neta en caja',
      minorToMajor(summary.cashNetProfitMinor, currency),
      currency,
    ],
    [
      'Resultado neto proyectado',
      minorToMajor(summary.projectedNetProfitMinor, currency),
      currency,
    ],
    [
      'Margen en caja (%)',
      summary.cashMarginPct !== null ? `${summary.cashMarginPct.toFixed(1)}%` : 'N/A',
      '',
    ],
    ['Pedidos activos en periodo', report.orderCount, ''],
    [
      'Ticket promedio',
      minorToMajor(report.averageTicketMinor, currency),
      currency,
    ],
  ];

  return toCsvDocument(headers, rows);
}

export function downloadTextFile(
  filename: string,
  content: string,
  mimeType = 'text/csv;charset=utf-8;',
): void {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);
  URL.revokeObjectURL(url);
}
