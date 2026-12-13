import { create } from 'zustand';
import type { PeriodPreset } from '../../domain/models/common';

export interface FilterState {
  groupId: string;
  period: PeriodPreset;
  setGroupId: (groupId: string) => void;
  setPeriod: (period: PeriodPreset) => void;
  syncFromSearchParams: (search: string) => void;
  buildQueryString: () => string;
}

const VALID_PERIODS: ReadonlySet<PeriodPreset> = new Set([
  '7d',
  'month',
  'prev_month',
  'year',
  'custom',
]);

export const useFilterStore = create<FilterState>((set, get) => ({
  groupId: 'all',
  period: 'month',
  setGroupId: (groupId) => set({ groupId: groupId || 'all' }),
  setPeriod: (period) => set({ period }),
  syncFromSearchParams: (search) => {
    const params = new URLSearchParams(search);
    const groupParam = params.get('group');
    const periodParam = params.get('period') as PeriodPreset | null;

    set((prev) => ({
      groupId: groupParam ? groupParam : prev.groupId,
      period:
        periodParam && VALID_PERIODS.has(periodParam) ? periodParam : prev.period,
    }));
  },
  buildQueryString: () => {
    const { groupId, period } = get();
    const params = new URLSearchParams();
    params.set('group', groupId);
    params.set('period', period);
    return `?${params.toString()}`;
  },
}));
