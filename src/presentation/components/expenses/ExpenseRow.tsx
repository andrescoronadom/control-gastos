import { Paperclip } from 'lucide-react';
import { Link } from 'react-router-dom';
import type { Category } from '../../../domain/models/category';
import type { Expense } from '../../../domain/models/expense';
import type { ExpenseGroup } from '../../../domain/models/group';
import { amountForGroup } from '../../../domain/services/expense-summary';
import { MASKED_MONEY } from '../../../domain/services/home-balance';
import { formatMoney } from '../../../domain/services/money';
import { PAYMENT_METHOD_LABELS, formatShortDate } from '../../labels';
import { getIcon } from '../ui/icon-registry';

export interface ExpenseRowProps {
  expense: Expense;
  groupsById: ReadonlyMap<string, ExpenseGroup>;
  categoriesById: ReadonlyMap<string, Category>;
  activeGroupId?: string;
  queryString?: string;
  showDate?: boolean;
  hideAmount?: boolean;
  variant?: 'card' | 'flat';
}

/**
 * Fila de gasto v3: icono limpio en contenedor suave + comercio +
 * grupo/método a la izquierda y monto tabular alineado a la derecha.
 */
export function ExpenseRow({
  expense,
  groupsById,
  categoriesById,
  activeGroupId = 'all',
  queryString = '',
  showDate = false,
  hideAmount = false,
  variant = 'card',
}: ExpenseRowProps) {
  const firstAlloc =
    activeGroupId !== 'all'
      ? expense.allocations.find((a) => a.groupId === activeGroupId) ??
        expense.allocations[0]
      : expense.allocations[0];

  const category = firstAlloc
    ? categoriesById.get(firstAlloc.categoryId)
    : undefined;
  const group = firstAlloc ? groupsById.get(firstAlloc.groupId) : undefined;
  const Icon = getIcon(category?.icon ?? 'circle-ellipsis');
  const amount = amountForGroup(expense, activeGroupId);

  return (
    <Link
      to={`/gastos/${expense.id}${queryString}`}
      className={
        variant === 'flat'
          ? 'flex items-center justify-between gap-3 min-h-14 px-4 py-3 hover:bg-[#F7F8FA] transition-executive'
          : 'flex items-center justify-between gap-3 min-h-14 rounded-2xl border border-[#E6E8EC]/80 bg-white hover:bg-[#F7F8FA] px-3.5 py-2.5 shadow-[var(--shadow-card)] transition-executive'
      }
    >
      <div className="flex items-center gap-3 min-w-0">
        <div className="h-10 w-10 rounded-full bg-[#F4F5F7] text-[#111315] flex items-center justify-center shrink-0">
          <Icon className="h-4.5 w-4.5" aria-hidden="true" />
        </div>
        <div className="min-w-0">
          <div className="flex items-center gap-1.5 min-w-0">
            <p className="text-sm font-semibold text-[#111315] truncate">
              {expense.merchant}
            </p>
            {expense.receiptId ? (
              <Paperclip
                className="h-3.5 w-3.5 text-[#525866] shrink-0"
                aria-label="Con factura adjunta"
              />
            ) : null}
          </div>
          <p className="text-xs text-[#868C98] truncate">
            {group?.name ?? 'Sin grupo'} ·{' '}
            {PAYMENT_METHOD_LABELS[expense.paymentMethod]}
            {showDate ? ` · ${formatShortDate(expense.occurredOn)}` : ''}
          </p>
        </div>
      </div>

      <span
        className="text-sm font-bold font-mono-tabular text-[#111315] shrink-0"
        aria-label={hideAmount ? 'Monto oculto' : undefined}
      >
        {hideAmount ? MASKED_MONEY : formatMoney(amount, expense.currency)}
      </span>
    </Link>
  );
}
