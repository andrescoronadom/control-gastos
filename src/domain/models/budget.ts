export interface Budget {
  id: string;
  name: string;
  targetType: 'group' | 'category';
  targetId: string;
  periodType: 'monthly' | 'custom_range';
  startsOn?: string;
  endsOn?: string;
  limitAmountMinor: number;
  warnThresholdPct: number;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}
