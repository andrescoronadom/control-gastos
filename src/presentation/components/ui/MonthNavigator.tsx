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
      className="flex items-center justify-between gap-2 rounded-3xl bg-white border border-[#E6E8EC]/80 px-2.5 py-2 shadow-[var(--shadow-card)]"
      role="group"
      aria-label="Navegador de mes"
    >
      <button
        type="button"
        onClick={() => onChange(shiftYearMonth(ym, -1))}
        aria-label="Mes anterior"
        className="inline-flex items-center justify-center h-10 w-10 md:h-9 md:w-9 rounded-full bg-[#F4F5F7] text-[#111315] hover:bg-[#E6E8EC] transition-executive cursor-pointer"
      >
        <ChevronLeft className="h-5 w-5" aria-hidden="true" />
      </button>

      <div className="flex flex-col items-center justify-center text-center min-w-0">
        <span className="text-sm font-display font-bold text-[#111315] truncate">
          {formatMonthTitle(ym)}
        </span>
        {isCurrentMonth ? (
          <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-[#16A34A]">
            <span
              className="h-1.5 w-1.5 rounded-full bg-[#C4F82A] ring-1 ring-[#16A34A]/60"
              aria-hidden="true"
            />
            • Mes actual
          </span>
        ) : (
          <button
            type="button"
            onClick={() => onChange(currentYm)}
            className="text-[11px] font-semibold text-[#111315] underline decoration-[#C4F82A] decoration-2 underline-offset-2 cursor-pointer"
          >
            Volver al mes actual
          </button>
        )}
      </div>

      <button
        type="button"
        onClick={() => onChange(shiftYearMonth(ym, 1))}
        aria-label="Mes siguiente"
        className="inline-flex items-center justify-center h-10 w-10 md:h-9 md:w-9 rounded-full bg-[#F4F5F7] text-[#111315] hover:bg-[#E6E8EC] transition-executive cursor-pointer"
      >
        <ChevronRight className="h-5 w-5" aria-hidden="true" />
      </button>
    </div>
  );
}
