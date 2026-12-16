import type { CurrencyCode, PaymentMethod, RecurringKind } from './common';

export interface RecurringTemplate {
  id: string;
  kind?: RecurringKind;
  title: string;
  amountMinor: number;
  currency: CurrencyCode;
  groupId: string;
  categoryId: string;
  paymentMethod: PaymentMethod;
  merchant: string;
  sourceTag?: string;
  savedPct?: number;
  frequency: 'weekly' | 'biweekly' | 'monthly' | 'yearly';
  nextDueOn: string;
  isActive: boolean;
  updatedAt?: string;
}

export interface AppSettings {
  id: 'singleton';
  baseCurrency: CurrencyCode;
  defaultGroupId: string;
  ocrProvider: 'gemini' | 'tesseract' | 'manual_only';
  geminiApiKey?: string;
  geminiProxyUrl?: string;
  sheetsWebAppUrl?: string;
  sheetsApiToken?: string;
  sheetsWriteBackEnabled: boolean;
  lastOrdersSyncAt?: string;
  lastBackupAt?: string;
  supabaseUrl?: string;
  supabaseAnonKey?: string;
  lastCloudSyncAt?: string;
  displayName?: string;
  pinnedCategoryIds?: string[];
  privacyModeEnabled?: boolean;
  homeDisplayMode?: 'both' | 'expenses_only' | 'incomes_only';
  themeMode?: 'light' | 'dark' | 'system';
  monthStartDay?: number;
  remindersEnabled?: boolean;
  savedTags?: string[];
}
