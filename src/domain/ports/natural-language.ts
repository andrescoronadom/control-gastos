import type { PaymentMethod } from '../models/common';

export interface ParsedEntryCandidate {
  kind: 'expense' | 'income';
  amountMinor?: number;
  merchantOrTitle?: string;
  occurredOn: string;
  paymentMethod?: PaymentMethod;
  suggestedGroupId?: string;
  suggestedCategoryId?: string;
  installmentCount?: number;
  confidence: 'high' | 'medium' | 'low';
  rawInput: string;
}

export interface NaturalLanguageContext {
  today: string;
  categories: ReadonlyArray<{
    id: string;
    name: string;
    slug: string;
    scope: string;
  }>;
  groups: ReadonlyArray<{
    id: string;
    name: string;
    groupKind: string;
  }>;
}

export interface INaturalLanguageParser {
  parse(
    text: string,
    context: NaturalLanguageContext,
  ): Promise<ParsedEntryCandidate>;
}
