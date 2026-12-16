export type IncomePocketKind = 'personal' | 'business' | 'savings' | 'other';

export interface IncomePocket {
  id: string;
  name: string;
  description?: string;
  kind: IncomePocketKind;
  color: string;
  icon: string;
  isDefault: boolean;
  isArchived: boolean;
  sortOrder: number;
  createdAt: string;
  updatedAt: string;
}
