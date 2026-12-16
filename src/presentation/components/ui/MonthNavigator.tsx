import { ChevronLeft, ChevronRight } from 'lucide-react';
import {
  currentYearMonth,
  formatMonthTitle,
  shiftYearMonth,
} from '../../../domain/services/period';

export interface MonthNavigatorProps {
  ym: string;
  onChange: (nextYm: string) => void;
}

export function MonthNavigator({ ym, onChange }: MonthNavigatorProps) {
  const currentYm = currentYearMonth();
  const isCurrentMonth = ym === currentYm;

  return (
    <div
      className="flex items-center justify-between gap-2 rounded-2xl bg-white border border-slate-200/90 px-2 py-1.5 shadow-2xs"
      role="group"
      aria-label="Navegador de mes"
    >
      <button
        type="button"
        onClick={() => onChange(shiftYearMonth(ym, -1))}
        aria-label="Mes anterior"
        className="inline-flex items-center justify-center min-h-11 min-w-11 md:min-h-9 md:min-w-9 rounded-xl text-[#475569] hover:text-[#0F172A] hover:bg-slate-100 transition-executive cursor-pointer"
      >
        <ChevronLeft className="h-5 w-5" aria-hidden="true" />
      </button>

      <div className="flex flex-col items-center justify-center text-center min-w-0">
        <span className="text-sm font-bold text-[#0F172A] truncate">
          {formatMonthTitle(ym)}
        </span>
        {isCurrentMonth ? (
          <span className="text-[11px] font-medium text-[#0E6F55]">
            • Mes actual
          </span>
        ) : (
          <button
            type="button"
            onClick={() => onChange(currentYm)}
            className="text-[11px] font-semibold text-[#0E6F55] hover:underline cursor-pointer"
          >
            Volver al mes actual
          </button>
        )}
      </div>

      <button
        type="button"
        onClick={() => onChange(shiftYearMonth(ym, 1))}
        aria-label="Mes siguiente"
        className="inline-flex items-center justify-center min-h-11 min-w-11 md:min-h-9 md:min-w-9 rounded-xl text-[#475569] hover:text-[#0F172A] hover:bg-slate-100 transition-executive cursor-pointer"
      >
        <ChevronRight className="h-5 w-5" aria-hidden="true" />
      </button>
    </div>
  );
}
