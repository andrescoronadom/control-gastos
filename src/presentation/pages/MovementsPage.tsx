import { useEffect, useMemo, useState } from 'react';
import { Repeat, Search } from 'lucide-react';
import { Link, useSearchParams } from 'react-router-dom';
import type {
  MovementsViewTab,
  PaymentMethod,
} from '../../domain/models/common';
import {
  buildCalendarMonthGrid,
  buildUnifiedTimeline,
  matchesIncomeSearch,
} from '../../domain/services/calendar-aggregator';
import {
  amountForGroup,
  filterExpensesByGroup,
  matchesSearch,
} from '../../domain/services/expense-summary';
import { formatMoney } from '../../domain/services/money';
import {
  currentYearMonth,
  resolveMonthRange,
  todayYmd,
} from '../../domain/services/period';
import { ExpenseRow } from '../components/expenses/ExpenseRow';
import { IncomeRow } from '../components/incomes/IncomeRow';
import { IncomesPanel } from '../components/incomes/IncomesPanel';
import { AppShell } from '../components/layout/AppShell';
import { CalendarGrid } from '../components/movements/CalendarGrid';
import { Button } from '../components/ui/Button';
import { Card } from '../components/ui/Card';
import { MonthNavigator } from '../components/ui/MonthNavigator';
import { SegmentedControl } from '../components/ui/SegmentedControl';
import { useCategories } from '../hooks/useCategories';
import { useExpensesInRange } from '../hooks/useExpenses';
import { useGroups } from '../hooks/useGroups';
import { useIncomePockets } from '../hooks/useIncomePockets';
import { useIncomes, useIncomesInRange } from '../hooks/useIncomes';
import { useSettings } from '../hooks/useSettings';
import { PAYMENT_METHOD_OPTIONS, formatDayHeader } from '../labels';
import { useFilterStore } from '../state/filter-store';

function resolveInitialTab(param: string | null): MovementsViewTab {
  if (param === 'calendario' || param === 'calendar') return 'calendar';
  if (param === 'ingresos' || param === 'incomes') return 'incomes';
  return 'list';
}

export function MovementsPage() {
  const [searchParams] = useSearchParams();
  const { groupId, selectedYm, setGroupId, setSelectedYm, buildQueryString } =
    useFilterStore();
  const { settings } = useSettings();
  const { allGroups, activeGroups } = useGroups();
  const { allCategories, activeCategories } = useCategories();
  const { pocketsById } = useIncomePockets();

  const today = useMemo(() => todayYmd(), []);
  const currentYm = useMemo(() => currentYearMonth(), []);

  const [activeTab, setActiveTab] = useState<MovementsViewTab>(() =>
    resolveInitialTab(searchParams.get('vista')),
  );
  const [searchQuery, setSearchQuery] = useState('');
  const [categoryFilter, setCategoryFilter] = useState<string>('all');
  const [paymentFilter, setPaymentFilter] = useState<string>('all');
  const [tagFilter, setTagFilter] = useState<string>(
    () => searchParams.get('tag')?.trim() || 'all',
  );
  const [selectedDay, setSelectedDay] = useState<string>(() =>
    selectedYm === currentYm ? today : `${selectedYm}-01`,
  );

  useEffect(() => {
    const tagFromUrl = searchParams.get('tag')?.trim();
    if (tagFromUrl) {
      setTagFilter(tagFromUrl);
    }
  }, [searchParams]);

  useEffect(() => {
    setSelectedDay((prev) => {
      if (prev.startsWith(selectedYm)) return prev;
      return selectedYm === currentYm ? today : `${selectedYm}-01`;
    });
  }, [selectedYm, currentYm, today]);

  const monthRange = useMemo(() => resolveMonthRange(selectedYm), [selectedYm]);
  const { expenses, isLoading: loadingExpenses } = useExpensesInRange(
    monthRange.start,
    monthRange.end,
  );
  const { incomes: monthIncomes, isLoading: loadingIncomes } = useIncomesInRange(
    monthRange.start,
    monthRange.end,
    groupId,
  );
  const { incomes: allIncomes } = useIncomes('all');

  const isLoading = loadingExpenses || loadingIncomes;

  const groupsById = useMemo(
    () => new Map(allGroups.map((g) => [g.id, g])),
    [allGroups],
  );
  const categoriesById = useMemo(
    () => new Map(allCategories.map((c) => [c.id, c])),
    [allCategories],
  );

  const availableTags = useMemo(() => {
    const tags = new Set<string>();
    for (const exp of expenses) {
      for (const tag of exp.tags) {
        if (tag.trim()) tags.add(tag.trim());
      }
    }
    return Array.from(tags).sort((a, b) => a.localeCompare(b));
  }, [expenses]);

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
      if (tagFilter !== 'all' && !expense.tags.includes(tagFilter)) {
        return false;
      }
      return matchesSearch(expense, searchQuery);
    });
  }, [expenses, groupId, categoryFilter, paymentFilter, tagFilter, searchQuery]);

  const filteredIncomes = useMemo(() => {
    if (categoryFilter !== 'all' || tagFilter !== 'all') {
      return [];
    }
    return monthIncomes.filter((income) => {
      if (
        paymentFilter !== 'all' &&
        income.paymentMethod !== (paymentFilter as PaymentMethod)
      ) {
        return false;
      }
      return matchesIncomeSearch(income, searchQuery);
    });
  }, [monthIncomes, categoryFilter, tagFilter, paymentFilter, searchQuery]);

  const totalExpenseMinor = useMemo(
    () =>
      filteredExpenses.reduce(
        (sum, exp) => sum + amountForGroup(exp, groupId),
        0,
      ),
    [filteredExpenses, groupId],
  );

  const totalIncomeMinor = useMemo(
    () =>
      filteredIncomes.reduce((sum, inc) => sum + inc.baseAmountMinor, 0),
    [filteredIncomes],
  );

  const unifiedTimeline = useMemo(
    () =>
      buildUnifiedTimeline({
        expenses: filteredExpenses,
        incomes: filteredIncomes,
        groupId,
      }),
    [filteredExpenses, filteredIncomes, groupId],
  );

  const calendarCells = useMemo(
    () =>
      buildCalendarMonthGrid({
        ym: selectedYm,
        expenses: filteredExpenses,
        incomes: filteredIncomes,
        groupId,
        today,
      }),
    [selectedYm, filteredExpenses, filteredIncomes, groupId, today],
  );

  const selectedDayGroup = useMemo(
    () => unifiedTimeline.find((d) => d.day === selectedDay) ?? null,
    [unifiedTimeline, selectedDay],
  );

  const hasActiveFilters =
    searchQuery.trim() !== '' ||
    categoryFilter !== 'all' ||
    paymentFilter !== 'all' ||
    tagFilter !== 'all' ||
    groupId !== 'all' ||
    selectedYm !== currentYm;

  function handleClearFilters() {
    setSearchQuery('');
    setCategoryFilter('all');
    setPaymentFilter('all');
    setTagFilter('all');
    setGroupId('all');
    setSelectedYm(currentYm);
  }

  const query = buildQueryString();
  const totalMovementsCount = filteredExpenses.length + filteredIncomes.length;
  const hasAnyMonthRecords = expenses.length > 0 || monthIncomes.length > 0;

  return (
    <AppShell
      title="Movimientos"
      subtitle="Historial, calendario y entradas de dinero"
      rightSlot={
        <Link to={`/perfil/recurrentes${query}`}>
          <Button variant="secondary" size="md" aria-label="Gestionar recurrentes">
            <Repeat className="h-4 w-4 text-[#0E6F55]" aria-hidden="true" />
            <span>Fijos</span>
          </Button>
        </Link>
      }
    >
      <div className="space-y-4">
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

        <MonthNavigator ym={selectedYm} onChange={setSelectedYm} />

        <SegmentedControl
          label="Vista de movimientos"
          value={activeTab}
          options={[
            { value: 'list', label: 'Lista' },
            { value: 'calendar', label: 'Calendario' },
            { value: 'incomes', label: 'Ingresos' },
          ]}
          onChange={setActiveTab}
        />

        {activeTab === 'incomes' ? (
          <IncomesPanel
            incomes={allIncomes}
            referenceYm={selectedYm}
            groupId="all"
            currency={settings.baseCurrency}
            queryString={query}
          />
        ) : (
          <>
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
                  placeholder="Ej: Restaurante, mercado, sueldo, 45000..."
                  className="w-full min-h-11 md:min-h-9 rounded-2xl bg-white border border-slate-300 pl-10 pr-4 text-sm text-[#0F172A] placeholder:text-[#64748B] focus:outline-2 focus:outline-[#0E6F55]"
                />
              </div>
            </div>

            {/* Selectores de Categoría, Método de Pago y Etiqueta */}
            <div
              className={[
                'grid gap-3',
                availableTags.length > 0 ? 'grid-cols-1 sm:grid-cols-3' : 'grid-cols-2',
              ].join(' ')}
            >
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
              {availableTags.length > 0 ? (
                <div>
                  <label
                    htmlFor="filter-tag"
                    className="block text-xs font-medium text-[#475569] mb-1"
                  >
                    Etiqueta
                  </label>
                  <select
                    id="filter-tag"
                    value={tagFilter}
                    onChange={(e) => setTagFilter(e.target.value)}
                    className="w-full min-h-11 md:min-h-9 rounded-2xl bg-white border border-slate-300 px-3 text-xs sm:text-sm text-[#0F172A] focus:outline-2 focus:outline-[#0E6F55]"
                  >
                    <option value="all">Todas</option>
                    {availableTags.map((tag) => (
                      <option key={tag} value={tag}>
                        #{tag}
                      </option>
                    ))}
                  </select>
                </div>
              ) : null}
            </div>

            {/* Resumen superior */}
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#475569] px-1">
              <span>
                {totalMovementsCount}{' '}
                {totalMovementsCount === 1 ? 'movimiento' : 'movimientos'}
              </span>
              <div className="flex items-center gap-3 font-mono-tabular font-semibold">
                {totalIncomeMinor > 0 ? (
                  <span className="text-[#059669]">
                    +{formatMoney(totalIncomeMinor, settings.baseCurrency)}
                  </span>
                ) : null}
                <span className="text-[#0F172A]">
                  Gastos {formatMoney(totalExpenseMinor, settings.baseCurrency)}
                </span>
              </div>
            </div>

            {isLoading ? (
              <Card className="py-8 text-center text-sm text-[#64748B]">
                Cargando movimientos…
              </Card>
            ) : activeTab === 'calendar' ? (
              <div className="space-y-4">
                <CalendarGrid
                  cells={calendarCells}
                  selectedDay={selectedDay}
                  onSelectDay={setSelectedDay}
                />

                <section aria-label="Movimientos del día" className="space-y-2.5">
                  <div className="flex items-center justify-between px-1">
                    <h3 className="text-xs font-semibold capitalize text-[#475569]">
                      {formatDayHeader(selectedDay)}
                    </h3>
                    {selectedDayGroup ? (
                      <div className="flex items-center gap-2 text-xs font-mono-tabular">
                        {selectedDayGroup.incomeMinor > 0 ? (
                          <span className="font-semibold text-[#059669]">
                            +{formatMoney(selectedDayGroup.incomeMinor, settings.baseCurrency)}
                          </span>
                        ) : null}
                        {selectedDayGroup.expenseMinor > 0 ? (
                          <span className="font-medium text-[#475569]">
                            -{formatMoney(selectedDayGroup.expenseMinor, settings.baseCurrency)}
                          </span>
                        ) : null}
                      </div>
                    ) : null}
                  </div>

                  {!selectedDayGroup ? (
                    <Card className="py-6 text-center text-xs text-[#64748B]">
                      Sin movimientos registrados en esta fecha.
                    </Card>
                  ) : (
                    <div className="space-y-2">
                      {selectedDayGroup.items.map((item) =>
                        item.kind === 'income' ? (
                          <IncomeRow
                            key={item.id}
                            income={item.income}
                            groupsById={groupsById}
                            pocketsById={pocketsById}
                            queryString={query}
                          />
                        ) : (
                          <ExpenseRow
                            key={item.id}
                            expense={item.expense}
                            groupsById={groupsById}
                            categoriesById={categoriesById}
                            activeGroupId={groupId}
                            queryString={query}
                          />
                        ),
                      )}
                    </div>
                  )}
                </section>
              </div>
            ) : !hasAnyMonthRecords && !hasActiveFilters ? (
              <Card className="py-8 text-center space-y-3">
                <p className="text-sm font-semibold text-[#0F172A]">
                  No hay movimientos en este mes todavía
                </p>
                <div className="flex flex-col sm:flex-row gap-2 justify-center">
                  <Link to={`/escanear${query}`}>
                    <Button variant="primary" size="md">
                      Escanear factura
                    </Button>
                  </Link>
                  <Link to={`/gastos/nuevo${query}`}>
                    <Button variant="secondary" size="md">
                      Registrar gasto o ingreso
                    </Button>
                  </Link>
                </div>
              </Card>
            ) : unifiedTimeline.length === 0 ? (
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
                {unifiedTimeline.map((dayGroup) => (
                  <section key={dayGroup.day} className="space-y-2">
                    <div className="flex items-center justify-between px-1">
                      <h3 className="text-xs font-semibold capitalize text-[#475569]">
                        {formatDayHeader(dayGroup.day)}
                      </h3>
                      <div className="flex items-center gap-2 text-xs font-mono-tabular">
                        {dayGroup.incomeMinor > 0 ? (
                          <span className="font-semibold text-[#059669]">
                            +{formatMoney(dayGroup.incomeMinor, settings.baseCurrency)}
                          </span>
                        ) : null}
                        {dayGroup.expenseMinor > 0 ? (
                          <span className="font-medium text-[#475569]">
                            {formatMoney(dayGroup.expenseMinor, settings.baseCurrency)}
                          </span>
                        ) : null}
                      </div>
                    </div>
                    <div className="space-y-2">
                      {dayGroup.items.map((item) =>
                        item.kind === 'income' ? (
                          <IncomeRow
                            key={item.id}
                            income={item.income}
                            groupsById={groupsById}
                            pocketsById={pocketsById}
                            queryString={query}
                          />
                        ) : (
                          <ExpenseRow
                            key={item.id}
                            expense={item.expense}
                            groupsById={groupsById}
                            categoriesById={categoriesById}
                            activeGroupId={groupId}
                            queryString={query}
                          />
                        ),
                      )}
                    </div>
                  </section>
                ))}
              </div>
            )}
          </>
        )}
      </div>
    </AppShell>
  );
}
