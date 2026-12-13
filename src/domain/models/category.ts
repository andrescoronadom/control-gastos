import type { CategoryScope } from './common';

export interface Category {
  id: string;
  name: string;
  slug: string;
  scope: CategoryScope;
  color: string;
  icon: string;
  sortOrder: number;
  isSystem: boolean;
  isArchived: boolean;
  createdAt: string;
  updatedAt?: string;
}
