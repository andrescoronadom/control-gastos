import type { PaymentMethod } from './common';

export interface PaymentAccount {
  id: string;
  name: string;
  baseMethod: PaymentMethod;
  supportsInstallments: boolean;
  closingDay?: number;
  dueDay?: number;
  icon: string;
  color: string;
  sortOrder: number;
  isSystem: boolean;
  isArchived: boolean;
  createdAt: string;
  updatedAt: string;
}
