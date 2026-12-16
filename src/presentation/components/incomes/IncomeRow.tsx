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
  variant?: 'card' | 'flat';
}

export function IncomeRow({
  income,
  pocketsById,
  queryString = '',
  showDate = false,
  hideAmount = false,
  variant = 'card',
}: IncomeRowProps) {
  const pocket = income.incomePocketId
    ? pocketsById?.get(income.incomePocketId)
    : undefined;

  return (
    <Link
      to={`/ingresos/${income.id}${queryString}`}
      className={
        variant === 'flat'
          ? 'flex items-center justify-between gap-3 min-h-14 px-4 py-3 hover:bg-[#ECFDF3]/45 transition-executive'
          : 'flex items-center justify-between gap-3 min-h-14 rounded-2xl border border-[#BBF7D0]/80 bg-white hover:bg-[#ECFDF3]/45 px-3.5 py-2.5 shadow-[var(--shadow-card)] transition-executive'
      }
    >
      <div className="flex items-center gap-3 min-w-0">
        <div className="h-10 w-10 rounded-full bg-[#ECFDF3] text-[#16A34A] flex items-center justify-center shrink-0">
          <ArrowUpRight className="h-4.5 w-4.5" aria-hidden="true" />
        </div>
        <div className="min-w-0">
          <div className="flex items-center gap-1.5 min-w-0">
            <p className="text-sm font-semibold text-[#111315] truncate">
              {income.title}
            </p>
            {income.savedAmountMinor > 0 ? (
              <PiggyBank
                className="h-3.5 w-3.5 text-[#16A34A] shrink-0"
                aria-label="Con ahorro apartado"
              />
            ) : null}
          </div>
          <p className="text-xs text-[#868C98] truncate">
            {income.orderPaymentId ? 'Pago de pedido' : 'Ingreso'}
            {pocket ? ` · ${pocket.name}` : ''} ·{' '}
            {PAYMENT_METHOD_LABELS[income.paymentMethod]}
            {showDate ? ` · ${formatShortDate(income.occurredOn)}` : ''}
          </p>
        </div>
      </div>

      <span
        className="text-sm font-bold font-mono-tabular text-[#16A34A] shrink-0"
        aria-label={hideAmount ? 'Monto oculto' : undefined}
      >
        {hideAmount
          ? MASKED_MONEY
          : `+${formatMoney(income.amountMinor, income.currency)}`}
      </span>
    </Link>
  );
}
