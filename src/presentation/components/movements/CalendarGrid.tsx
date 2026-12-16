import type { CalendarDayCell } from '../../../domain/services/calendar-aggregator';

export interface CalendarGridProps {
  cells: ReadonlyArray<CalendarDayCell>;
  selectedDay: string;
  onSelectDay: (ymd: string) => void;
}

const WEEKDAY_HEADERS = ['L', 'M', 'X', 'J', 'V', 'S', 'D'];

export function CalendarGrid({
  cells,
  selectedDay,
  onSelectDay,
}: CalendarGridProps) {
  return (
    <div className="rounded-3xl bg-white border border-slate-200/90 p-3.5 shadow-[0_2px_12px_rgba(15,23,42,0.04)] space-y-2.5">
      <div className="grid grid-cols-7 gap-1 text-center" aria-hidden="true">
        {WEEKDAY_HEADERS.map((letter) => (
          <span
            key={letter}
            className="text-[11px] font-semibold uppercase text-[#64748B] py-1"
          >
            {letter}
          </span>
        ))}
      </div>

      <div
        role="grid"
        aria-label="Calendario de movimientos del mes"
        className="grid grid-cols-7 gap-1"
      >
        {cells.map((cell) => {
          const selected = cell.ymd === selectedDay;
          const hasIncome = cell.incomeCount > 0;
          const hasExpense = cell.expenseCount > 0;
          const summaryParts: string[] = [];
          if (hasIncome) {
            summaryParts.push(
              `${cell.incomeCount} ${cell.incomeCount === 1 ? 'ingreso' : 'ingresos'}`,
            );
          }
          if (hasExpense) {
            summaryParts.push(
              `${cell.expenseCount} ${cell.expenseCount === 1 ? 'gasto' : 'gastos'}`,
            );
          }
          const ariaLabel = `${cell.ymd}: ${
            summaryParts.length > 0 ? summaryParts.join(', ') : 'sin movimientos'
          }`;

          return (
            <button
              key={cell.ymd}
              type="button"
              disabled={!cell.inCurrentMonth}
              onClick={() => onSelectDay(cell.ymd)}
              aria-label={ariaLabel}
              aria-pressed={selected}
              className={[
                'flex flex-col items-center justify-center gap-1 min-h-11 rounded-2xl text-xs font-mono-tabular transition-executive',
                !cell.inCurrentMonth
                  ? 'opacity-30 text-[#64748B] cursor-default'
                  : selected
                    ? 'bg-[#0E6F55] text-white font-bold shadow-xs cursor-pointer'
                    : cell.isToday
                      ? 'bg-emerald-50 text-[#0E6F55] border border-[#0E6F55]/50 font-bold cursor-pointer hover:bg-emerald-100/70'
                      : 'text-[#0F172A] hover:bg-slate-100 cursor-pointer font-medium',
              ].join(' ')}
            >
              <span>{cell.dayNumber}</span>
              <span className="flex items-center gap-1 h-1.5" aria-hidden="true">
                {hasIncome ? (
                  <span
                    className={[
                      'h-1.5 w-1.5 rounded-full',
                      selected ? 'bg-emerald-200' : 'bg-[#059669]',
                    ].join(' ')}
                  />
                ) : null}
                {hasExpense ? (
                  <span
                    className={[
                      'h-1.5 w-1.5 rounded-full',
                      selected ? 'bg-rose-200' : 'bg-[#DC2626]',
                    ].join(' ')}
                  />
                ) : null}
              </span>
            </button>
          );
        })}
      </div>

      <div className="flex items-center justify-center gap-4 pt-1 border-t border-slate-100 text-[11px] text-[#64748B]">
        <span className="inline-flex items-center gap-1.5">
          <span className="h-2 w-2 rounded-full bg-[#059669]" aria-hidden="true" />
          <span>Ingresos</span>
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="h-2 w-2 rounded-full bg-[#DC2626]" aria-hidden="true" />
          <span>Gastos</span>
        </span>
      </div>
    </div>
  );
}
