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
    <div className="rounded-3xl bg-white border border-[#E6E8EC]/80 p-3.5 shadow-[var(--shadow-card)] space-y-2.5">
      <div className="grid grid-cols-7 gap-1 text-center" aria-hidden="true">
        {WEEKDAY_HEADERS.map((letter) => (
          <span
            key={letter}
            className="text-[11px] font-semibold uppercase text-[#868C98] py-1"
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
                  ? 'opacity-30 text-[#868C98] cursor-default'
                  : selected
                    ? 'bg-[#141517] text-[#C4F82A] font-bold shadow-xs cursor-pointer'
                    : cell.isToday
                      ? 'bg-[#C4F82A]/35 text-[#111315] border border-[#141517]/40 font-bold cursor-pointer'
                      : 'text-[#111315] hover:bg-[#F4F5F7] cursor-pointer font-medium',
              ].join(' ')}
            >
              <span>{cell.dayNumber}</span>
              <span className="flex items-center gap-1 h-1.5" aria-hidden="true">
                {hasIncome ? (
                  <span
                    className={[
                      'h-1.5 w-1.5 rounded-full',
                      selected ? 'bg-[#C4F82A]' : 'bg-[#16A34A]',
                    ].join(' ')}
                  />
                ) : null}
                {hasExpense ? (
                  <span
                    className={[
                      'h-1.5 w-1.5 rounded-full',
                      selected ? 'bg-[#EF4444]' : 'bg-[#EF4444]',
                    ].join(' ')}
                  />
                ) : null}
              </span>
            </button>
          );
        })}
      </div>

      <div className="flex items-center justify-center gap-4 pt-1 border-t border-[#E6E8EC] text-[11px] text-[#525866]">
        <span className="inline-flex items-center gap-1.5">
          <span className="h-2 w-2 rounded-full bg-[#16A34A]" aria-hidden="true" />
          <span>Ingresos</span>
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="h-2 w-2 rounded-full bg-[#EF4444]" aria-hidden="true" />
          <span>Gastos</span>
        </span>
      </div>
    </div>
  );
}
