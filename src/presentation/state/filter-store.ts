import { create } from 'zustand';
import type { PeriodPreset } from '../../domain/models/common';
import { currentYearMonth } from '../../domain/services/period';

export interface FilterState {
  groupId: string;
  period: PeriodPreset;
  selectedYm: string;
  setGroupId: (groupId: string) => void;
  setPeriod: (period: PeriodPreset) => void;
  setSelectedYm: (ym: string) => void;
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

const YM_REGEX = /^\d{4}-\d{2}$/;

export const useFilterStore = create<FilterState>((set, get) => ({
  groupId: 'all',
  period: 'month',
  selectedYm: currentYearMonth(),
  setGroupId: (groupId) => set({ groupId: groupId || 'all' }),
  setPeriod: (period) => set({ period }),
  setSelectedYm: (ym) => {
    if (YM_REGEX.test(ym)) {
      set({ selectedYm: ym });
    }
  },
  syncFromSearchParams: (search) => {
    const params = new URLSearchParams(search);
    const groupParam = params.get('group');
    const periodParam = params.get('period') as PeriodPreset | null;
    const ymParam = params.get('ym');

    set((prev) => ({
      groupId: groupParam ? groupParam : prev.groupId,
      period:
        periodParam && VALID_PERIODS.has(periodParam) ? periodParam : prev.period,
      selectedYm:
        ymParam && YM_REGEX.test(ymParam) ? ymParam : prev.selectedYm,
    }));
  },
  buildQueryString: () => {
    const { groupId, period, selectedYm } = get();
    const params = new URLSearchParams();
    params.set('group', groupId);
    params.set('period', period);
    if (selectedYm && selectedYm !== currentYearMonth()) {
      params.set('ym', selectedYm);
    }
    return `?${params.toString()}`;
  },
}));
