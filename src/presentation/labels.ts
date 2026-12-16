import type {
  ExpenseSource,
  OrderStatus,
  PaymentMethod,
  PaymentStatus,
} from '../domain/models/common';

export const EXPENSE_SOURCE_LABELS: Record<ExpenseSource, string> = {
  manual: 'Registro manual',
  ocr_gemini: 'Factura (Gemini IA)',
  ocr_tesseract: 'Factura (OCR Local)',
  recurring: 'Gasto recurrente',
  voice_nl: 'Voz (lenguaje natural)',
  text_nl: 'Texto rápido',
  pdf_import: 'Importación PDF',
  csv_import: 'Importación CSV',
};

export const ORDER_STATUS_LABELS: Record<OrderStatus, string> = {
  pending: 'Pendiente',
  in_progress: 'En preparación',
  delivered: 'Entregado',
  cancelled: 'Cancelado',
};

export const PAYMENT_STATUS_LABELS: Record<PaymentStatus, string> = {
  unpaid: 'Sin pagar',
  partial: 'Abonado',
  paid: 'Pagado',
  overpaid: 'Excedido',
};

export const PAYMENT_METHOD_LABELS: Record<PaymentMethod, string> = {
  cash: 'Efectivo',
  debit_card: 'Débito',
  credit_card: 'Crédito',
  transfer: 'Transferencia',
  other: 'Otro',
};

export const PAYMENT_METHOD_OPTIONS: Array<{
  value: PaymentMethod;
  label: string;
}> = [
  { value: 'cash', label: 'Efectivo' },
  { value: 'debit_card', label: 'Débito' },
  { value: 'credit_card', label: 'Crédito' },
  { value: 'transfer', label: 'Transferencia' },
  { value: 'other', label: 'Otro' },
];

export function formatDayHeader(ymd: string): string {
  const date = new Date(`${ymd}T12:00:00`);
  if (Number.isNaN(date.getTime())) {
    return ymd;
  }
  return new Intl.DateTimeFormat('es-CO', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
  }).format(date);
}

export function formatShortDate(ymd: string): string {
  const date = new Date(`${ymd}T12:00:00`);
  if (Number.isNaN(date.getTime())) {
    return ymd;
  }
  return new Intl.DateTimeFormat('es-CO', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  }).format(date);
}
