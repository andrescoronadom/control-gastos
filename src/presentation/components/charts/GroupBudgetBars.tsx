import type { Category } from '../../../domain/models/category';
import type { CurrencyCode } from '../../../domain/models/common';
import type { ExpenseGroup } from '../../../domain/models/group';
import type {
  BudgetEvaluation,
  BudgetHealthStatus,
} from '../../../domain/services/budget-evaluator';
import { formatMoney } from '../../../domain/services/money';
import { StatusBadge, type BadgeTone } from '../ui/StatusBadge';

export interface GroupBudgetBarsProps {
  evaluations: ReadonlyArray<BudgetEvaluation>;
  groupsById: ReadonlyMap<string, ExpenseGroup>;
  categoriesById: ReadonlyMap<string, Category>;
  currency: CurrencyCode;
  onSelectBudget?: (evaluation: BudgetEvaluation) => void;
}

const STATUS_BADGE: Record<
  BudgetHealthStatus,
  { tone: BadgeTone; label: string; barColor: string }
> = {
  ok: {
    tone: 'success',
    label: 'En rango',
    barColor: 'bg-[#C4F82A]',
  },
  warning: {
    tone: 'warning',
    label: 'Cerca del límite',
    barColor: 'bg-[#D97706]',
  },
  exceeded: {
    tone: 'danger',
    label: 'Excedido',
    barColor: 'bg-[#EF4444]',
  },
};

export function GroupBudgetBars({
  evaluations,
  groupsById,
  categoriesById,
  currency,
  onSelectBudget,
}: GroupBudgetBarsProps) {
  if (evaluations.length === 0) {
    return (
      <p className="text-sm text-[#868C98]">
        No hay presupuestos activos configurados aún.
      </p>
    );
  }

  return (
    <div className="space-y-3">
      {evaluations.map((ev) => {
        const meta = STATUS_BADGE[ev.status];
        const targetLabel =
          ev.budget.targetType === 'group'
            ? (groupsById.get(ev.budget.targetId)?.name ?? 'Grupo')
            : (categoriesById.get(ev.budget.targetId)?.name ?? 'Categoría');
        const periodLabel =
          ev.budget.periodType === 'monthly'
            ? 'Mensual'
            : `${ev.periodStart} → ${ev.periodEnd}`;
        const widthPct = Math.min(100, Math.max(0, ev.pctUsed));

        const content = (
          <div className="rounded-2xl border border-[#E6E8EC] bg-[#F4F5F7] p-3.5 space-y-2.5 text-left transition-executive hover:border-[#D0D4DC]">
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-1.5">
                  <h4 className="text-sm font-semibold text-[#111315] truncate">
                    {ev.budget.name}
                  </h4>
                  {!ev.budget.isActive ? (
                    <StatusBadge tone="neutral" label="Pausado" />
                  ) : null}
                </div>
                <p className="text-xs text-[#525866]">
                  {ev.budget.targetType === 'group' ? 'Grupo' : 'Categoría'}:{' '}
                  <span className="font-semibold text-[#111315]">{targetLabel}</span>{' '}
                  · {periodLabel}
                </p>
              </div>
              <StatusBadge tone={meta.tone} label={meta.label} />
            </div>

            <div className="space-y-1.5">
              <div
                className="relative h-2.5 w-full overflow-hidden rounded-full bg-white border border-[#E6E8EC]"
                role="progressbar"
                aria-valuenow={Math.round(ev.pctUsed)}
                aria-valuemin={0}
                aria-valuemax={100}
                aria-label={`${ev.budget.name} consumo ${ev.pctUsed}%`}
              >
                <div
                  className={`h-full rounded-full transition-all ${meta.barColor}`}
                  style={{ width: `${widthPct}%` }}
                />
                <span
                  aria-hidden="true"
                  className="absolute top-0 bottom-0 w-0.5 bg-[#141517]/50"
                  style={{ left: `${ev.budget.warnThresholdPct}%` }}
                  title={`Umbral de alerta: ${ev.budget.warnThresholdPct}%`}
                />
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                <span className="font-mono-tabular text-[#111315] font-semibold">
                  {formatMoney(ev.spentMinor, currency)}{' '}
                  <span className="font-normal text-[#868C98]">
                    / {formatMoney(ev.budget.limitAmountMinor, currency)} (
                    {ev.pctUsed.toFixed(1)}%)
                  </span>
                </span>
                <span
                  className={[
                    'font-mono-tabular font-medium',
                    ev.remainingMinor < 0
                      ? 'text-[#EF4444]'
                      : 'text-[#525866]',
                  ].join(' ')}
                >
                  {ev.remainingMinor >= 0
                    ? `Disponible: ${formatMoney(ev.remainingMinor, currency)}`
                    : `Excedido por ${formatMoney(Math.abs(ev.remainingMinor), currency)}`}
                </span>
              </div>
            </div>
          </div>
        );

        if (onSelectBudget) {
          return (
            <button
              key={ev.budget.id}
              type="button"
              onClick={() => onSelectBudget(ev)}
              className="w-full block cursor-pointer"
            >
              {content}
            </button>
          );
        }

        return <div key={ev.budget.id}>{content}</div>;
      })}
    </div>
  );
}
