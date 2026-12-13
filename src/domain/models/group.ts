import type { GroupKind } from './common';

export interface ExpenseGroup {
  id: string;
  name: string;
  slug: string;
  groupKind: GroupKind;
  description?: string;
  color: string;
  icon: string;
  startsOn?: string;
  endsOn?: string;
  isDefault?: boolean;
  isArchived: boolean;
  createdAt: string;
  updatedAt: string;
}
