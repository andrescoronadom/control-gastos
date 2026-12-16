import type { CurrencyCode, ExpenseSource, PaymentMethod } from './common';

export interface ExpenseAllocation {
  id: string;
  expenseId: string;
  groupId: string;
  categoryId: string;
  orderId?: string;
  amountMinor: number;
  memo?: string;
}

export interface ExpenseItemLine {
  description: string;
  quantity?: number;
  unitPriceMinor?: number;
  totalPriceMinor: number;
}

export interface Expense {
  id: string;
  totalAmountMinor: number;
  taxAmountMinor?: number;
  currency: CurrencyCode;
  exchangeRateToBase?: number;
  baseAmountMinor: number;
  occurredOn: string;
  merchant: string;
  note?: string;
  paymentMethod: PaymentMethod;
  paymentAccountId?: string;
  incomePocketId?: string;
  source: ExpenseSource;
  receiptId?: string;
  items?: ExpenseItemLine[];
  tags: string[];
  allocations: ExpenseAllocation[];
  createdAt: string;
  updatedAt: string;
}
