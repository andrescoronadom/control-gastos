import type { CurrencyCode, PaymentMethod } from './common';

export interface Income {
  id: string;
  amountMinor: number;
  currency: CurrencyCode;
  exchangeRateToBase?: number;
  baseAmountMinor: number;
  /** Monto apartado como ahorro de este ingreso (<= baseAmountMinor) */
  savedAmountMinor: number;
  /** Porcentaje usado al calcular el ahorro (0..100) */
  savedPct?: number;
  savingsGoalId?: string;
  occurredOn: string;
  title: string;
  sourceTag?: string;
  groupId?: string;
  incomePocketId?: string;
  paymentMethod: PaymentMethod;
  paymentAccountId?: string;
  includeInPnl?: boolean;
  orderId?: string;
  orderPaymentId?: string;
  note?: string;
  createdAt: string;
  updatedAt: string;
}

export interface IncomeSourceChip {
  tag: string;
  label: string;
}

export const INCOME_SOURCE_CHIPS: ReadonlyArray<IncomeSourceChip> = [
  { tag: 'sueldo', label: 'Sueldo' },
  { tag: 'freelance', label: 'Freelance' },
  { tag: 'venta', label: 'Venta' },
  { tag: 'aporte', label: 'Aporte' },
  { tag: 'otro', label: 'Otro' },
];
