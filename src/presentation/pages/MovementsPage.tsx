import { useMemo, useState } from 'react';
import { Search } from 'lucide-react';
import { Link } from 'react-router-dom';
import type { PaymentMethod, PeriodPreset } from '../../domain/models/common';
import {
  amountForGroup,
  filterExpensesByGroup,
  groupExpensesByDay,
  matchesSearch,
} from '../../domain/services/expense-summary';
import { formatMoney } from '../../domain/services/money';
import { PERIOD_LABELS, resolvePeriodRange } from '../../domain/services/period';
import { ExpenseRow } from '../components/expenses/ExpenseRow';
import { AppShell } from '../components/layout/AppShell';
import { Button } from '../components/ui/Button';
import { Card } from '../components/ui/Card';
import { useCategories } from '../hooks/useCategories';
import { useExpensesInRange } from '../hooks/useExpenses';
import { useGroups } from '../hooks/useGroups';
import { useSettings } from '../hooks/useSettings';
import { PAYMENT_METHOD_OPTIONS, formatDayHeader } from '../labels';
import { useFilterStore } from '../state/filter-store';

const PERIOD_PRESETS: PeriodPreset[] = ['7d', 'month', 'prev_month', 'year'];

export function MovementsPage() {
  const { groupId, period, setGroupId, setPeriod, buildQueryString } =
    useFilterStore();
  const { settings } = useSettings();
  const { allGroups, activeGroups } = useGroups();
  const { allCategories, activeCategories } = useCategories();

  const [searchQuery, setSearchQuery] = useState('');
  const [categoryFilter, setCategoryFilter] = useState<string>('all');
  const [paymentFilter, setPaymentFilter] = useState<string>('all');

  const range = useMemo(() => resolvePeriodRange(period), [period]);
  const { expenses, isLoading } = useExpensesInRange(range.start, range.end);

  const groupsById = useMemo(
    () => new Map(allGroups.map((g) => [g.id, g])),
    [allGroups],
  );
  const categoriesById = useMemo(
    () => new Map(allCategories.map((c) => [c.id, c])),
    [allCategories],
  );

  const filteredExpenses = useMemo(() => {
    const byGroup = filterExpensesByGroup(expenses, groupId);

    return byGroup.filter((expense) => {
      if (categoryFilter !== 'all') {
        const hasCategory = expense.allocations.some(
          (a) => a.categoryId === categoryFilter,
        );
        if (!hasCategory) return false;
      }

      if (
        paymentFilter !== 'all' &&
        expense.paymentMethod !== (paymentFilter as PaymentMethod)
      ) {
        return false;
      }

      return matchesSearch(expense, searchQuery);
    });
  }, [expenses, groupId, categoryFilter, paymentFilter, searchQuery]);

  const totalMinor = useMemo(
    () =>
      filteredExpenses.reduce(
        (sum, exp) => sum + amountForGroup(exp, groupId),
        0,
      ),
    [filteredExpenses, groupId],
  );

  const groupedByDay = useMemo(
    () => groupExpensesByDay(filteredExpenses, groupId),
    [filteredExpenses, groupId],
  );

  const hasActiveFilters =
    searchQuery.trim() !== '' ||
    categoryFilter !== 'all' ||
    paymentFilter !== 'all' ||
    groupId !== 'all' ||
    period !== 'month';

  function handleClearFilters() {
    setSearchQuery('');
    setCategoryFilter('all');
    setPaymentFilter('all');
    setGroupId('all');
    setPeriod('month');
  }

  const query = buildQueryString();

  return (
    <AppShell title="Movimientos" subtitle="Historial y búsqueda de gastos">
      <div className="space-y-4">
        {/* Buscador */}
        <div>
          <label
            htmlFor="movements-search"
            className="block text-xs font-medium text-[#475569] mb-1.5"
          >
            Buscar comercio, nota o monto
          </label>
          <div className="relative">
            <Search
              className="h-4 w-4 text-[#64748B] absolute left-3.5 top-1/2 -translate-y-1/2"
              aria-hidden="true"
            />
            <input
              id="movements-search"
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Ej: Restaurante, harina, 45000..."
              className="w-full min-h-11 md:min-h-9 rounded-2xl bg-white border border-slate-300 pl-10 pr-4 text-sm text-[#0F172A] placeholder:text-[#64748B] focus:outline-2 focus:outline-[#0E6F55]"
            />
          </div>
        </div>

        {/* Chips de Periodo */}
        <div
          className="flex gap-2 overflow-x-auto pb-1"
          role="group"
          aria-label="Filtrar por periodo"
        >
          {PERIOD_PRESETS.map((preset) => {
            const selected = period === preset;
            return (
              <button
                key={preset}
                type="button"
                onClick={() => setPeriod(preset)}
                className={[
                  'min-h-11 md:min-h-9 px-3.5 rounded-full text-xs sm:text-sm font-medium shrink-0 transition-executive cursor-pointer',
                  selected
                    ? 'bg-[#0E6F55] text-white font-semibold shadow-xs'
                    : 'bg-white text-[#475569] border border-slate-200 hover:text-[#0F172A]',
                ].join(' ')}
              >
                {PERIOD_LABELS[preset]}
              </button>
            );
          })}
        </div>

        {/* Chips de Grupo */}
        <div
          className="flex gap-2 overflow-x-auto pb-1"
          role="group"
          aria-label="Filtrar por grupo"
        >
          {[{ id: 'all', name: 'Todos' }, ...activeGroups].map((group) => {
            const selected = groupId === group.id;
            return (
              <button
                key={group.id}
                type="button"
                onClick={() => setGroupId(group.id)}
                className={[
                  'min-h-11 md:min-h-9 px-3.5 rounded-full text-xs sm:text-sm font-medium shrink-0 transition-executive cursor-pointer',
                  selected
                    ? 'bg-emerald-50 text-[#0E6F55] border border-emerald-200 font-semibold'
                    : 'bg-white text-[#475569] border border-slate-200 hover:text-[#0F172A]',
                ].join(' ')}
              >
                {group.name}
              </button>
            );
          })}
        </div>

        {/* Selectores de Categoría y Método de Pago */}
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label
              htmlFor="filter-category"
              className="block text-xs font-medium text-[#475569] mb-1"
            >
              Categoría
            </label>
            <select
              id="filter-category"
              value={categoryFilter}
              onChange={(e) => setCategoryFilter(e.target.value)}
              className="w-full min-h-11 md:min-h-9 rounded-2xl bg-white border border-slate-300 px-3 text-xs sm:text-sm text-[#0F172A] focus:outline-2 focus:outline-[#0E6F55]"
            >
              <option value="all">Todas</option>
              {activeCategories.map((cat) => (
                <option key={cat.id} value={cat.id}>
                  {cat.name}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label
              htmlFor="filter-payment"
              className="block text-xs font-medium text-[#475569] mb-1"
            >
              Método de pago
            </label>
            <select
              id="filter-payment"
              value={paymentFilter}
              onChange={(e) => setPaymentFilter(e.target.value)}
              className="w-full min-h-11 md:min-h-9 rounded-2xl bg-white border border-slate-300 px-3 text-xs sm:text-sm text-[#0F172A] focus:outline-2 focus:outline-[#0E6F55]"
            >
              <option value="all">Todos</option>
              {PAYMENT_METHOD_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* Resumen superior */}
        <div className="flex items-center justify-between text-xs text-[#475569] px-1">
          <span>
            {filteredExpenses.length}{' '}
            {filteredExpenses.length === 1 ? 'movimiento' : 'movimientos'}
          </span>
          <span className="font-mono-tabular font-semibold text-[#0F172A]">
            Total {formatMoney(totalMinor, settings.baseCurrency)}
          </span>
        </div>

        {/* Contenido */}
        {isLoading ? (
          <Card className="py-8 text-center text-sm text-[#64748B]">
            Cargando movimientos…
          </Card>
        ) : expenses.length === 0 && !hasActiveFilters ? (
          <Card className="py-8 text-center space-y-3">
            <p className="text-sm font-semibold text-[#0F172A]">
              No hay gastos en el historial todavía
            </p>
            <div className="flex flex-col sm:flex-row gap-2 justify-center">
              <Link to={`/escanear${query}`}>
                <Button variant="primary" size="md">
                  Escanear primera factura
                </Button>
              </Link>
              <Link to={`/gastos/nuevo${query}`}>
                <Button variant="secondary" size="md">
                  Registrar gasto manual
                </Button>
              </Link>
            </div>
          </Card>
        ) : filteredExpenses.length === 0 ? (
          <Card className="py-8 text-center space-y-3">
            <p className="text-sm font-semibold text-[#0F172A]">
              No hay gastos con estos filtros
            </p>
            <Button
              variant="secondary"
              size="md"
              onClick={handleClearFilters}
            >
              Limpiar filtros
            </Button>
          </Card>
        ) : (
          <div className="space-y-4">
            {groupedByDay.map((dayGroup) => (
              <section key={dayGroup.day} className="space-y-2">
                <div className="flex items-center justify-between px-1">
                  <h3 className="text-xs font-semibold capitalize text-[#475569]">
                    {formatDayHeader(dayGroup.day)}
                  </h3>
                  <span className="text-xs font-mono-tabular font-medium text-[#475569]">
                    {formatMoney(dayGroup.subtotalMinor, settings.baseCurrency)}
                  </span>
                </div>
                <div className="space-y-2">
                  {dayGroup.items.map((expense) => (
                    <ExpenseRow
                      key={expense.id}
                      expense={expense}
                      groupsById={groupsById}
                      categoriesById={categoriesById}
                      activeGroupId={groupId}
                      queryString={query}
                    />
                  ))}
                </div>
              </section>
            ))}
          </div>
        )}
      </div>
    </AppShell>
  );
}
