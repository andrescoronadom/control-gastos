export type CurrencyCode = 'COP' | 'USD' | 'MXN' | 'EUR';

export type GroupKind = 'personal' | 'business' | 'event';

export type CategoryScope = 'personal' | 'business' | 'both';

export type PaymentMethod =
  | 'cash'
  | 'debit_card'
  | 'credit_card'
  | 'transfer'
  | 'other';

export type ExpenseSource =
  | 'manual'
  | 'ocr_gemini'
  | 'ocr_tesseract'
  | 'recurring'
  | 'voice_nl'
  | 'text_nl'
  | 'pdf_import'
  | 'csv_import';

export type RecurringKind = 'expense' | 'income';

export type DashboardCalculationMode = 'paid' | 'consumed';

export type MovementsViewTab = 'list' | 'calendar' | 'incomes';

export type OrderStatus = 'pending' | 'in_progress' | 'delivered' | 'cancelled';

export type PaymentStatus = 'unpaid' | 'partial' | 'paid' | 'overpaid';

export type OrderPaymentRecordStatus = 'confirmed' | 'refunded';

export type PeriodPreset = '7d' | 'month' | 'prev_month' | 'year' | 'custom';

export interface CurrencyConfig {
  code: CurrencyCode;
  locale: string;
  decimals: number;
  symbol: string;
}

export const CURRENCY_CONFIGS: Record<CurrencyCode, CurrencyConfig> = {
  COP: { code: 'COP', locale: 'es-CO', decimals: 0, symbol: '$' },
  USD: { code: 'USD', locale: 'en-US', decimals: 2, symbol: 'US$' },
  MXN: { code: 'MXN', locale: 'es-MX', decimals: 2, symbol: 'MX$' },
  EUR: { code: 'EUR', locale: 'es-ES', decimals: 2, symbol: '€' },
};
