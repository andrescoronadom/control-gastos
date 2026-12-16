export interface SavingsGoal {
  id: string;
  name: string;
  targetAmountMinor: number;
  manualContributedMinor?: number;
  groupId?: string;
  targetOn?: string;
  color: string;
  icon: string;
  isArchived: boolean;
  createdAt: string;
  updatedAt: string;
}
