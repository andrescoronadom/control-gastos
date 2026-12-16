import { ArrowUpRight, PiggyBank } from 'lucide-react';
import { Link } from 'react-router-dom';
import type { ExpenseGroup } from '../../../domain/models/group';
import type { Income } from '../../../domain/models/income';
import type { IncomePocket } from '../../../domain/models/income-pocket';
import { MASKED_MONEY } from '../../../domain/services/home-balance';
import { formatMoney } from '../../../domain/services/money';
import { PAYMENT_METHOD_LABELS, formatShortDate } from '../../labels';

export interface IncomeRowProps {
  income: Income;
  groupsById?: ReadonlyMap<string, ExpenseGroup>;
  pocketsById?: ReadonlyMap<string, IncomePocket>;
  queryString?: string;
  showDate?: boolean;
  hideAmount?: boolean;
}

export function IncomeRow({
  income,
  pocketsById,
  queryString = '',
  showDate = false,
  hideAmount = false,
}: IncomeRowProps) {
  const pocket = income.incomePocketId
    ? pocketsById?.get(income.incomePocketId)
    : undefined;

  return (
    <Link
      to={`/ingresos/${income.id}${queryString}`}
      className="flex items-center justify-between gap-3 min-h-14 rounded-2xl border border-emerald-200/80 bg-white hover:bg-emerald-50/40 px-3.5 py-2.5 shadow-[0_1px_4px_rgba(15,23,42,0.03)] transition-executive"
    >
      <div className="flex items-center gap-3 min-w-0">
        <div className="h-10 w-10 rounded-2xl bg-emerald-50 text-[#059669] flex items-center justify-center shrink-0">
          <ArrowUpRight className="h-4 w-4" aria-hidden="true" />
        </div>
        <div className="min-w-0">
          <div className="flex items-center gap-1.5 min-w-0">
            <p className="text-sm font-semibold text-[#0F172A] truncate">
              {income.title}
            </p>
            {income.savedAmountMinor > 0 ? (
              <PiggyBank
                className="h-3.5 w-3.5 text-[#0E6F55] shrink-0"
                aria-label="Con ahorro apartado"
              />
            ) : null}
          </div>
          <p className="text-xs text-[#64748B] truncate">
            {income.orderPaymentId ? 'Pago de pedido' : 'Ingreso'}
            {pocket ? ` · ${pocket.name}` : ''} ·{' '}
            {PAYMENT_METHOD_LABELS[income.paymentMethod]}
            {showDate ? ` · ${formatShortDate(income.occurredOn)}` : ''}
          </p>
        </div>
      </div>

      <span
        className="text-sm font-bold font-mono-tabular text-[#059669] shrink-0"
        aria-label={hideAmount ? 'Monto oculto' : undefined}
      >
        {hideAmount
          ? MASKED_MONEY
          : `+${formatMoney(income.amountMinor, income.currency)}`}
      </span>
    </Link>
  );
}
