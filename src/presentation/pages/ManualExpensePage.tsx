import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type FormEvent,
} from 'react';
import {
  AlertCircle,
  AlertTriangle,
  Check,
  CheckCircle2,
  Info,
  Plus,
} from 'lucide-react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { DomainValidationError } from '../../application/errors';
import { DuplicateExpenseError } from '../../application/expenses/errors';
import {
  createExpense,
  updateExpense,
} from '../../application/expenses/expense-service';
import { useDatabase } from '../../app/database-context';
import type { Category } from '../../domain/models/category';
import type { PaymentMethod } from '../../domain/models/common';
import type { Expense } from '../../domain/models/expense';
import type { ExpenseGroup } from '../../domain/models/group';
import {
  formatMoney,
  minorToMaskedInput,
  parseMoneyInput,
} from '../../domain/services/money';
import { addDaysYmd, todayYmd } from '../../domain/services/period';
import { validateAllocations } from '../../domain/services/split-validator';
import {
  allocationsToSplitDraftRows,
  parseSplitRows,
  seedSplitRows,
  SplitEditor,
  type SplitDraftRow,
} from '../components/expenses/SplitEditor';
import { IncomeForm } from '../components/incomes/IncomeForm';
import { AppShell } from '../components/layout/AppShell';
import { CategoryFormSheet } from '../components/management/CategoryFormSheet';
import { Button } from '../components/ui/Button';
import { Card } from '../components/ui/Card';
import { MoneyInput } from '../components/ui/MoneyInput';
import { getIcon } from '../components/ui/icon-registry';
import { SegmentedControl } from '../components/ui/SegmentedControl';
import { TextField } from '../components/ui/TextField';
import { useCategories } from '../hooks/useCategories';
import { useCategoryUsage, useExpense } from '../hooks/useExpenses';
import { useFormDraft } from '../hooks/useFormDraft';
import { useGroups } from '../hooks/useGroups';
import { useIncomePockets } from '../hooks/useIncomePockets';
import { useOrders } from '../hooks/useOrders';
import { useSettings } from '../hooks/useSettings';
import { PAYMENT_METHOD_OPTIONS } from '../labels';
import { useFilterStore } from '../state/filter-store';

interface ManualExpenseDraft {
  amountText: string;
  occurredOn: string;
  groupId: string;
  categoryId: string;
  paymentMethod: PaymentMethod;
  incomePocketId?: string;
  merchant: string;
  note: string;
}

const LAST_PAYMENT_KEY = 'last-payment-method';

function readLastPaymentMethod(): PaymentMethod {
  try {
    const raw = window.localStorage.getItem(LAST_PAYMENT_KEY);
    if (
      raw === 'cash' ||
      raw === 'debit_card' ||
      raw === 'credit_card' ||
      raw === 'transfer' ||
      raw === 'other'
    ) {
      return raw;
    }
  } catch {
    // Ignorar error de localStorage.
  }
  return 'cash';
}

function saveLastPaymentMethod(method: PaymentMethod): void {
  try {
    window.localStorage.setItem(LAST_PAYMENT_KEY, method);
  } catch {
    // Ignorar error de localStorage.
  }
}

function isCategoryCompatible(
  category: Category,
  group: ExpenseGroup | undefined,
): boolean {
  if (!group || group.groupKind === 'event') {
    return true;
  }
  if (group.groupKind === 'personal') {
    return category.scope === 'personal' || category.scope === 'both';
  }
  return category.scope === 'business' || category.scope === 'both';
}

export function ManualExpensePage() {
  const { id } = useParams<{ id: string }>();
  const [searchParams] = useSearchParams();
  const isEditing = Boolean(id);
  const navigate = useNavigate();

  const { repos } = useDatabase();
  const { settings } = useSettings();
  const { activeGroups } = useGroups();
  const { activeCategories } = useCategories();
  const { activePockets, balanceReport } = useIncomePockets();
  const { orders } = useOrders();
  const categoryUsage = useCategoryUsage();
  const { expense: editingExpense, isLoading: loadingExpense } = useExpense(id);
  const { groupId: filterGroupId, buildQueryString } = useFilterStore();

  const today = useMemo(() => todayYmd(), []);
  const yesterday = useMemo(() => addDaysYmd(today, -1), [today]);

  const [amountText, setAmountText] = useState('');
  const [occurredOn, setOccurredOn] = useState(today);
  const [groupId, setGroupId] = useState('');
  const [categoryId, setCategoryId] = useState('');
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>(() =>
    readLastPaymentMethod(),
  );
  const [incomePocketId, setIncomePocketId] = useState('');
  const [merchant, setMerchant] = useState('');
  const [note, setNote] = useState('');
  const [linkedOrderId, setLinkedOrderId] = useState(
    () => searchParams.get('orderId') ?? '',
  );

  const [showAllCategories, setShowAllCategories] = useState(false);
  const [categorySheetOpen, setCategorySheetOpen] = useState(false);
  const [entryType, setEntryType] = useState<'expense' | 'income'>(() =>
    !isEditing && searchParams.get('tipo') === 'ingreso' ? 'income' : 'expense',
  );
  const [splitMode, setSplitMode] = useState(false);
  const [splitRows, setSplitRows] = useState<SplitDraftRow[]>([]);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [duplicateMatches, setDuplicateMatches] = useState<Expense[] | null>(
    null,
  );
  const [busy, setBusy] = useState(false);
  const [savedExpense, setSavedExpense] = useState<Expense | null>(null);

  const restoredDraftRef = useRef(false);
  const hydratedEditRef = useRef(false);

  const draftValue = useMemo<ManualExpenseDraft>(
    () => ({
      amountText,
      occurredOn,
      groupId,
      categoryId,
      paymentMethod,
      incomePocketId,
      merchant,
      note,
    }),
    [
      amountText,
      occurredOn,
      groupId,
      categoryId,
      paymentMethod,
      incomePocketId,
      merchant,
      note,
    ],
  );

  const handleRestoreDraft = useCallback((draft: ManualExpenseDraft) => {
    restoredDraftRef.current = true;
    setAmountText(draft.amountText ?? '');
    setOccurredOn(draft.occurredOn || today);
    setGroupId(draft.groupId ?? '');
    setCategoryId(draft.categoryId ?? '');
    setPaymentMethod(draft.paymentMethod ?? 'cash');
    setIncomePocketId(draft.incomePocketId ?? '');
    setMerchant(draft.merchant ?? '');
    setNote(draft.note ?? '');
  }, [today]);

  const draft = useFormDraft<ManualExpenseDraft>(
    'manual-expense',
    draftValue,
    !isEditing && savedExpense === null && entryType === 'expense',
    handleRestoreDraft,
  );

  // Hidratar formulario en modo edición
  useEffect(() => {
    if (!isEditing || !editingExpense || hydratedEditRef.current) {
      return;
    }
    hydratedEditRef.current = true;
    const firstAlloc = editingExpense.allocations[0];
    setAmountText(
      minorToMaskedInput(editingExpense.totalAmountMinor, editingExpense.currency),
    );
    setOccurredOn(editingExpense.occurredOn);
    setGroupId(firstAlloc?.groupId ?? '');
    setCategoryId(firstAlloc?.categoryId ?? '');
    setPaymentMethod(editingExpense.paymentMethod);
    setIncomePocketId(editingExpense.incomePocketId ?? '');
    setMerchant(editingExpense.merchant);
    setNote(editingExpense.note ?? '');
    setLinkedOrderId(firstAlloc?.orderId ?? '');
    if (editingExpense.allocations.length > 1) {
      setSplitMode(true);
      setSplitRows(
        allocationsToSplitDraftRows(
          editingExpense.allocations,
          editingExpense.currency,
        ),
      );
    }
  }, [isEditing, editingExpense]);

  // Preseleccionar grupo inicial en modo creación (sin pisar borrador restaurado)
  useEffect(() => {
    if (isEditing || restoredDraftRef.current || groupId || activeGroups.length === 0) {
      return;
    }
    const fromFilter =
      filterGroupId !== 'all'
        ? activeGroups.find((g) => g.id === filterGroupId)
        : undefined;
    const fromSettings = activeGroups.find(
      (g) => g.id === settings.defaultGroupId,
    );
    const chosen = fromFilter ?? fromSettings ?? activeGroups[0];
    if (chosen) {
      setGroupId(chosen.id);
    }
  }, [
    isEditing,
    groupId,
    activeGroups,
    filterGroupId,
    settings.defaultGroupId,
  ]);

  const selectedGroup = useMemo(
    () => activeGroups.find((g) => g.id === groupId),
    [activeGroups, groupId],
  );

  const compatibleCategories = useMemo(() => {
    return activeCategories
      .filter((cat) => isCategoryCompatible(cat, selectedGroup))
      .sort((a, b) => {
        const usageDiff =
          (categoryUsage.get(b.id) ?? 0) - (categoryUsage.get(a.id) ?? 0);
        if (usageDiff !== 0) return usageDiff;
        return a.sortOrder - b.sortOrder;
      });
  }, [activeCategories, selectedGroup, categoryUsage]);

  const visibleCategories = useMemo(() => {
    if (showAllCategories) return compatibleCategories;
    const base = compatibleCategories.slice(0, 8);
    if (
      categoryId &&
      !base.some((c) => c.id === categoryId) &&
      compatibleCategories.some((c) => c.id === categoryId)
    ) {
      const selectedCat = compatibleCategories.find((c) => c.id === categoryId);
      if (selectedCat) {
        return [selectedCat, ...base.slice(0, 7)];
      }
    }
    return base;
  }, [showAllCategories, compatibleCategories, categoryId]);

  const parsedAmountMinor = useMemo(
    () => parseMoneyInput(amountText, settings.baseCurrency) ?? 0,
    [amountText, settings.baseCurrency],
  );

  const parsedSplitRows = useMemo(
    () => parseSplitRows(splitRows, settings.baseCurrency),
    [splitRows, settings.baseCurrency],
  );

  const splitValidation = useMemo(
    () =>
      splitMode
        ? validateAllocations(parsedAmountMinor, parsedSplitRows)
        : { ok: true, sumMinor: parsedAmountMinor, diffMinor: 0, errors: [] },
    [splitMode, parsedAmountMinor, parsedSplitRows],
  );

  function handleToggleSplitMode(enabled: boolean) {
    setSplitMode(enabled);
    if (enabled && splitRows.length < 2) {
      setSplitRows(
        seedSplitRows({
          totalAmountMinor: parsedAmountMinor,
          currency: settings.baseCurrency,
          currentGroupId: groupId,
          currentCategoryId: categoryId,
          groups: activeGroups,
          categories: activeCategories,
        }),
      );
    }
  }

  function handleSelectGroup(nextGroupId: string) {
    setGroupId(nextGroupId);
    const nextGroup = activeGroups.find((g) => g.id === nextGroupId);
    const currentCat = activeCategories.find((c) => c.id === categoryId);
    if (currentCat && !isCategoryCompatible(currentCat, nextGroup)) {
      setCategoryId('');
    }
  }

  async function submitExpense(allowDuplicate: boolean) {
    setBusy(true);
    setFieldErrors({});
    setFormError(null);
    if (!allowDuplicate) {
      setDuplicateMatches(null);
    }

    const payload = {
      amountMinor: parsedAmountMinor,
      occurredOn,
      merchant,
      note,
      paymentMethod,
      incomePocketId: incomePocketId || undefined,
      groupId: splitMode ? (parsedSplitRows[0]?.groupId ?? groupId) : groupId,
      categoryId: splitMode
        ? (parsedSplitRows[0]?.categoryId ?? categoryId)
        : categoryId,
      orderId: linkedOrderId || undefined,
      allocations: splitMode
        ? parsedSplitRows.map((line) => ({
            ...line,
            orderId: linkedOrderId || undefined,
          }))
        : undefined,
    };

    try {
      if (isEditing && id) {
        await updateExpense(repos, id, payload, { allowDuplicate, today });
        saveLastPaymentMethod(paymentMethod);
        navigate(`/gastos/${id}${buildQueryString()}`);
      } else {
        const created = await createExpense(repos, payload, {
          allowDuplicate,
          today,
        });
        saveLastPaymentMethod(paymentMethod);
        draft.clear();
        setDuplicateMatches(null);
        setSavedExpense(created);
      }
    } catch (error) {
      if (error instanceof DuplicateExpenseError) {
        setDuplicateMatches(error.matches);
        return;
      }
      if (error instanceof DomainValidationError) {
        setFieldErrors(error.fieldErrors ?? {});
        setFormError(error.message);
        return;
      }
      setFormError('No pudimos guardar el gasto. Intenta nuevamente.');
    } finally {
      setBusy(false);
    }
  }

  function handleFormSubmit(event: FormEvent) {
    event.preventDefault();
    void submitExpense(false);
  }

  function handleRegisterAnother() {
    setSavedExpense(null);
    setAmountText('');
    setOccurredOn(today);
    setCategoryId('');
    setIncomePocketId('');
    setMerchant('');
    setNote('');
    setFieldErrors({});
    setFormError(null);
    setDuplicateMatches(null);
    setSplitMode(false);
    setSplitRows([]);
    draft.clear();
  }

  const query = buildQueryString();

  if (isEditing && loadingExpense) {
    return (
      <AppShell
        title="Editar gasto"
        backTo={id ? `/gastos/${id}` : '/movimientos'}
        backLabel="Volver"
      >
        <Card className="py-8 text-center text-sm text-[#64748B]">
          Cargando gasto…
        </Card>
      </AppShell>
    );
  }

  if (isEditing && !editingExpense) {
    return (
      <AppShell
        title="Editar gasto"
        backTo="/movimientos"
        backLabel="Movimientos"
      >
        <Card className="py-8 text-center space-y-3">
          <p className="text-sm text-[#0F172A]">
            No encontramos este gasto para editarlo.
          </p>
          <Link to={`/movimientos${query}`}>
            <Button variant="secondary" size="md">
              Volver a Movimientos
            </Button>
          </Link>
        </Card>
      </AppShell>
    );
  }

  if (savedExpense) {
    return (
      <AppShell
        title="Registro Manual Rápido"
        subtitle="Guardado en el dispositivo"
        backTo="/"
        backLabel="Inicio"
      >
        <Card className="py-8 px-5 text-center space-y-5">
          <div className="mx-auto h-14 w-14 rounded-2xl bg-emerald-50 text-[#059669] flex items-center justify-center">
            <CheckCircle2 className="h-8 w-8" aria-hidden="true" />
          </div>
          <div className="space-y-1">
            <h3 className="text-lg font-display font-bold text-[#111315]">Gasto guardado</h3>
            <p className="text-2xl font-display font-bold font-mono-tabular text-[#111315]">
              {formatMoney(savedExpense.totalAmountMinor, savedExpense.currency)}
            </p>
            <p className="text-sm text-[#525866]">{savedExpense.merchant}</p>
          </div>

          <div className="space-y-2.5 pt-2">
            <Button
              variant="primary"
              size="lg"
              fullWidth
              onClick={handleRegisterAnother}
            >
              Registrar otro gasto
            </Button>
            <div className="grid grid-cols-2 gap-2.5">
              <Link to={`/gastos/${savedExpense.id}${query}`} className="block">
                <Button variant="secondary" size="md" fullWidth>
                  Ver detalle
                </Button>
              </Link>
              <Link to={`/${query}`} className="block">
                <Button variant="secondary" size="md" fullWidth>
                  Volver al inicio
                </Button>
              </Link>
            </div>
          </div>
        </Card>
      </AppShell>
    );
  }

  return (
    <AppShell
      title={
        isEditing
          ? 'Editar gasto'
          : entryType === 'income'
            ? 'Nuevo ingreso'
            : 'Registro Manual Rápido'
      }
      subtitle={
        isEditing
          ? 'Actualiza los datos del movimiento'
          : entryType === 'income'
            ? 'Registra entradas y aparta tu ahorro'
            : 'Etiquetas explícitas y guardado en < 15 segundos'
      }
      backTo={isEditing && id ? `/gastos/${id}` : '/'}
      backLabel={isEditing ? 'Volver' : 'Inicio'}
    >
      {!isEditing ? (
        <div className="mb-4">
          <SegmentedControl
            label="Tipo de movimiento"
            value={entryType}
            options={[
              { value: 'expense', label: 'Gasto' },
              { value: 'income', label: 'Ingreso' },
            ]}
            onChange={setEntryType}
          />
        </div>
      ) : null}

      {!isEditing && entryType === 'income' ? (
        <IncomeForm />
      ) : (
        <>
          <form onSubmit={handleFormSubmit} className="space-y-4 pb-24">
        {draft.restored ? (
          <div
            role="status"
            className="flex items-center justify-between gap-3 rounded-2xl border border-sky-200 bg-sky-50 px-3.5 py-2.5 text-xs text-[#0284C7]"
          >
            <span className="inline-flex items-center gap-2">
              <Info className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>Recuperamos tu borrador sin guardar</span>
            </span>
            <button
              type="button"
              onClick={() =>
                draft.discard({
                  amountText: '',
                  occurredOn: today,
                  groupId,
                  categoryId: '',
                  paymentMethod: readLastPaymentMethod(),
                  merchant: '',
                  note: '',
                })
              }
              className="font-semibold underline cursor-pointer shrink-0 min-h-9 px-2"
            >
              Descartar
            </button>
          </div>
        ) : null}

        {formError ? (
          <div
            role="alert"
            className="flex items-start gap-2 rounded-2xl border border-red-200 bg-red-50 p-3 text-xs text-[#DC2626]"
          >
            <AlertCircle
              className="h-4 w-4 shrink-0 mt-0.5"
              aria-hidden="true"
            />
            <span>{formError}</span>
          </div>
        ) : null}

        {duplicateMatches && duplicateMatches.length > 0 ? (
          <Card className="border-amber-300 bg-amber-50 space-y-3">
            <div className="flex items-start gap-2 text-[#D97706]">
              <AlertTriangle
                className="h-5 w-5 shrink-0 mt-0.5"
                aria-hidden="true"
              />
              <div>
                <p className="text-sm font-semibold text-[#0F172A]">Posible gasto duplicado</p>
                <p className="text-xs text-[#475569]">
                  Ya existe un gasto similar en fechas cercanas. Compara antes
                  de confirmar:
                </p>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2 text-xs">
              <div className="rounded-2xl bg-white p-2.5 border border-slate-200">
                <p className="text-[#64748B] mb-1">Nuevo</p>
                <p className="font-semibold text-[#0F172A] truncate">
                  {merchant}
                </p>
                <p className="text-[#64748B] font-mono-tabular">{occurredOn}</p>
                <p className="mt-1 font-bold font-mono-tabular text-[#111315]">
                  {formatMoney(parsedAmountMinor, settings.baseCurrency)}
                </p>
              </div>
              <div className="rounded-2xl bg-white p-2.5 border border-amber-300">
                <p className="text-[#D97706] mb-1 font-medium">Existente</p>
                <p className="font-semibold text-[#0F172A] truncate">
                  {duplicateMatches[0].merchant}
                </p>
                <p className="text-[#64748B] font-mono-tabular">
                  {duplicateMatches[0].occurredOn}
                </p>
                <p className="mt-1 font-bold font-mono-tabular text-[#0F172A]">
                  {formatMoney(
                    duplicateMatches[0].totalAmountMinor,
                    duplicateMatches[0].currency,
                  )}
                </p>
              </div>
            </div>

            <div className="flex flex-col sm:flex-row gap-2">
              <Button
                variant="primary"
                size="md"
                fullWidth
                disabled={busy}
                onClick={() => void submitExpense(true)}
              >
                Guardar de todas formas
              </Button>
              <Button
                variant="secondary"
                size="md"
                fullWidth
                disabled={busy}
                onClick={() => setDuplicateMatches(null)}
              >
                Cancelar
              </Button>
            </div>
          </Card>
        ) : null}

        {/* 1. Monto del gasto */}
        <Card className="space-y-2">
          <MoneyInput
            id="expense-amount"
            label={`Monto del gasto (${settings.baseCurrency})`}
            currency={settings.baseCurrency}
            variant="hero"
            value={amountText}
            onValueChange={setAmountText}
            error={fieldErrors.amountMinor}
          />
          <div className="flex items-center justify-end gap-2 text-xs">
            <span className="font-mono-tabular font-semibold text-[#111315]">
              = {formatMoney(parsedAmountMinor, settings.baseCurrency)}
            </span>
          </div>
        </Card>

        {/* 2. Fecha */}
        <Card className="space-y-2">
          <label
            htmlFor="expense-date"
            className="block text-xs font-medium text-[#525866]"
          >
            Fecha de compra
          </label>
          <div className="flex flex-wrap items-center gap-2">
            {[
              { label: 'Hoy', value: today },
              { label: 'Ayer', value: yesterday },
            ].map((chip) => {
              const selected = occurredOn === chip.value;
              return (
                <button
                  key={chip.label}
                  type="button"
                  onClick={() => setOccurredOn(chip.value)}
                  className={[
                    'min-h-11 md:min-h-9 px-3.5 rounded-full text-xs font-medium transition-executive cursor-pointer',
                    selected
                      ? 'bg-[#141517] text-white font-semibold'
                      : 'bg-[#F4F5F7] text-[#525866] border border-[#E6E8EC] hover:text-[#111315]',
                  ].join(' ')}
                >
                  {chip.label}
                </button>
              );
            })}
            <input
              id="expense-date"
              type="date"
              max={today}
              value={occurredOn}
              onChange={(e) => setOccurredOn(e.target.value)}
              className="flex-1 min-w-[150px] min-h-11 md:min-h-9 rounded-2xl bg-[#F4F5F7] border border-[#E6E8EC] px-3 text-sm font-mono-tabular text-[#111315] focus:bg-white focus:outline-2 focus:outline-[#141517]"
            />
          </div>
          {fieldErrors.occurredOn ? (
            <p role="alert" className="text-xs text-[#EF4444] font-medium">
              {fieldErrors.occurredOn}
            </p>
          ) : null}
        </Card>

        {/* 3. Modo simple o División de factura (RF-07) */}
        <Card className="p-3.5">
          <label className="flex items-center justify-between gap-3 cursor-pointer">
            <div>
              <span className="text-sm font-medium text-[#111315] block">
                Dividir factura entre varios grupos/categorías
              </span>
              <span className="text-xs text-[#868C98]">
                Útil cuando una misma compra mezcla insumos y gastos personales.
              </span>
            </div>
            <input
              type="checkbox"
              checked={splitMode}
              onChange={(e) => handleToggleSplitMode(e.target.checked)}
              className="h-5 w-5 rounded accent-[#141517] shrink-0"
            />
          </label>
        </Card>

        {splitMode ? (
          <SplitEditor
            totalAmountMinor={parsedAmountMinor}
            currency={settings.baseCurrency}
            groups={activeGroups}
            categories={activeCategories}
            rows={splitRows}
            onChange={setSplitRows}
            error={fieldErrors.allocations}
          />
        ) : (
          <>
            {/* 3. Grupo */}
            <Card className="space-y-2">
              <span className="block text-xs font-medium text-[#525866]">
                Grupo
              </span>
              <div
                role="radiogroup"
                aria-label="Grupo de gasto"
                className="flex flex-wrap gap-2"
              >
                {activeGroups.map((group) => {
                  const Icon = getIcon(group.icon);
                  const selected = groupId === group.id;
                  return (
                    <button
                      key={group.id}
                      type="button"
                      role="radio"
                      aria-checked={selected}
                      onClick={() => handleSelectGroup(group.id)}
                      className={[
                        'inline-flex items-center gap-2 min-h-11 md:min-h-9 px-3.5 rounded-full text-xs sm:text-sm font-medium border transition-executive cursor-pointer',
                        selected
                          ? 'bg-[#C4F82A]/35 border-[#141517] text-[#111315] font-semibold'
                          : 'bg-[#F4F5F7] border-[#E6E8EC] text-[#525866] hover:text-[#111315]',
                      ].join(' ')}
                    >
                      <Icon
                        className="h-4 w-4 shrink-0"
                        style={{ color: selected ? '#111315' : group.color }}
                        aria-hidden="true"
                      />
                      <span>{group.name}</span>
                      {selected ? (
                        <Check
                          className="h-3.5 w-3.5 text-[#111315]"
                          aria-hidden="true"
                        />
                      ) : null}
                    </button>
                  );
                })}
              </div>
              {fieldErrors.groupId ? (
                <p role="alert" className="text-xs text-[#EF4444] font-medium">
                  {fieldErrors.groupId}
                </p>
              ) : null}
            </Card>

            {/* 4. Categoría */}
            <Card className="space-y-2">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-medium text-[#525866]">
                  Categoría
                </span>
                <div className="flex items-center gap-3">
                  <button
                    type="button"
                    aria-label="Nueva categoría"
                    onClick={() => setCategorySheetOpen(true)}
                    className="inline-flex items-center gap-1 text-xs font-semibold text-[#111315] underline decoration-[#C4F82A] decoration-2 underline-offset-2 cursor-pointer"
                  >
                    <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Nueva</span>
                  </button>
                  {compatibleCategories.length > 8 ? (
                    <button
                      type="button"
                      onClick={() => setShowAllCategories((v) => !v)}
                      className="text-xs font-semibold text-[#525866] hover:text-[#111315] hover:underline cursor-pointer"
                    >
                      {showAllCategories
                        ? 'Ver menos'
                        : `Ver todas (${compatibleCategories.length})`}
                    </button>
                  ) : null}
                </div>
              </div>

              <div
                role="radiogroup"
                aria-label="Categoría del gasto"
                className="grid grid-cols-2 gap-2"
              >
                {visibleCategories.map((cat) => {
                  const Icon = getIcon(cat.icon);
                  const selected = categoryId === cat.id;
                  return (
                    <button
                      key={cat.id}
                      type="button"
                      role="radio"
                      aria-checked={selected}
                      onClick={() => setCategoryId(cat.id)}
                      className={[
                        'flex items-center justify-between gap-2 min-h-11 px-3 rounded-2xl text-left text-xs sm:text-sm font-medium border transition-executive cursor-pointer',
                        selected
                          ? 'bg-[#C4F82A]/35 border-[#141517] text-[#111315] font-semibold'
                          : 'bg-[#F4F5F7] border-[#E6E8EC] text-[#525866] hover:text-[#111315]',
                      ].join(' ')}
                    >
                      <span className="flex items-center gap-2 min-w-0">
                        <Icon
                          className="h-4 w-4 shrink-0"
                          style={{ color: selected ? '#111315' : cat.color }}
                          aria-hidden="true"
                        />
                        <span className="truncate">{cat.name}</span>
                      </span>
                      {selected ? (
                        <Check
                          className="h-3.5 w-3.5 shrink-0 text-[#111315]"
                          aria-hidden="true"
                        />
                      ) : null}
                    </button>
                  );
                })}
              </div>
              {fieldErrors.categoryId ? (
                <p role="alert" className="text-xs text-[#EF4444] font-medium">
                  {fieldErrors.categoryId}
                </p>
              ) : null}
            </Card>
          </>
        )}

        {/* 5. Método de pago */}
        <Card className="space-y-2">
          <span className="block text-xs font-medium text-[#525866]">
            Método de pago
          </span>
          <div
            role="radiogroup"
            aria-label="Método de pago"
            className="flex flex-wrap gap-2"
          >
            {PAYMENT_METHOD_OPTIONS.map((option) => {
              const selected = paymentMethod === option.value;
              return (
                <button
                  key={option.value}
                  type="button"
                  role="radio"
                  aria-checked={selected}
                  onClick={() => setPaymentMethod(option.value)}
                  className={[
                    'min-h-11 md:min-h-9 px-3.5 rounded-full text-xs sm:text-sm font-medium border transition-executive cursor-pointer',
                    selected
                      ? 'bg-[#141517] text-white border-[#141517] font-semibold'
                      : 'bg-[#F4F5F7] text-[#525866] border-[#E6E8EC] hover:text-[#111315]',
                  ].join(' ')}
                >
                  {option.label}
                </button>
              );
            })}
          </div>
        </Card>

        {/* 5b. Bolsa de ingreso (opcional) */}
        <Card className="space-y-2">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-medium text-[#525866]">
              ¿De qué bolsa de ingreso se realizó? (opcional)
            </span>
            <Link
              to="/perfil/bolsas"
              className="text-xs font-semibold text-[#111315] underline decoration-[#C4F82A] decoration-2 underline-offset-2"
            >
              Administrar
            </Link>
          </div>
          <div
            role="radiogroup"
            aria-label="Bolsa de ingreso"
            className="flex flex-wrap gap-2"
          >
            <button
              type="button"
              role="radio"
              aria-checked={incomePocketId === ''}
              onClick={() => setIncomePocketId('')}
              className={[
                'min-h-10 md:min-h-9 px-3.5 rounded-full text-xs font-medium border transition-executive cursor-pointer',
                incomePocketId === ''
                  ? 'bg-[#141517] text-white border-[#141517] font-semibold'
                  : 'bg-[#F4F5F7] text-[#525866] border-[#E6E8EC] hover:text-[#111315]',
              ].join(' ')}
            >
              Sin bolsa
            </button>
            {activePockets.map((pocket) => {
              const Icon = getIcon(pocket.icon);
              const selected = incomePocketId === pocket.id;
              const stat = balanceReport.byPocketId.get(pocket.id);
              const balanceMinor = stat?.balanceMinor ?? 0;
              return (
                <button
                  key={pocket.id}
                  type="button"
                  role="radio"
                  aria-checked={selected}
                  onClick={() => setIncomePocketId(pocket.id)}
                  className={[
                    'inline-flex items-center gap-1.5 min-h-10 md:min-h-9 px-3.5 rounded-full text-xs font-medium border transition-executive cursor-pointer',
                    selected
                      ? 'bg-[#C4F82A]/35 border-[#141517] text-[#111315] font-semibold'
                      : 'bg-[#F4F5F7] text-[#525866] border-[#E6E8EC] hover:text-[#111315]',
                  ].join(' ')}
                >
                  <Icon
                    className="h-3.5 w-3.5 shrink-0"
                    style={{ color: selected ? '#111315' : pocket.color }}
                    aria-hidden="true"
                  />
                  <span>{pocket.name}</span>
                  <span
                    className={[
                      'font-mono-tabular font-semibold',
                      balanceMinor < 0 ? 'text-[#EF4444]' : 'text-[#16A34A]',
                    ].join(' ')}
                  >
                    ({balanceMinor < 0 ? '-' : ''}
                    {formatMoney(Math.abs(balanceMinor), settings.baseCurrency)})
                  </span>
                </button>
              );
            })}
          </div>
        </Card>

        {/* 6. Comercio y Nota */}
        <Card className="space-y-4">
          <TextField
            label="¿Dónde o en qué gastaste?"
            placeholder="Ej: Restaurante La Esquina, Supermercado..."
            value={merchant}
            onChange={(e) => setMerchant(e.target.value)}
            error={fieldErrors.merchant}
          />
          <TextField
            label="Nota (opcional)"
            placeholder="Ej: Almuerzo equipo o compra urgente"
            value={note}
            onChange={(e) => setNote(e.target.value)}
            error={fieldErrors.note}
          />
          <div className="space-y-1.5">
            <label
              htmlFor="manual-linked-order"
              className="block text-xs font-medium text-[#525866]"
            >
              Vincular a pedido (gasto directo opcional)
            </label>
            <select
              id="manual-linked-order"
              value={linkedOrderId}
              onChange={(e) => setLinkedOrderId(e.target.value)}
              className="w-full min-h-11 md:min-h-10 rounded-2xl bg-[#F4F5F7] border border-[#E6E8EC] px-3.5 text-sm text-[#111315] focus:bg-white focus:outline-2 focus:outline-[#141517]"
            >
              <option value="">Sin vincular a un pedido</option>
              {orders
                .filter((o) => o.status !== 'cancelled')
                .map((o) => (
                  <option key={o.id} value={o.id}>
                    {o.orderNumber} — {o.customerName}
                  </option>
                ))}
            </select>
          </div>
        </Card>

        {/* Footer Sticky */}
        <div className="fixed bottom-16 md:bottom-0 inset-x-0 md:pl-64 z-20 border-t border-slate-200 bg-white/95 backdrop-blur px-4 py-3">
          <div className="mx-auto max-w-4xl">
            <Button
              type="submit"
              variant="primary"
              size="lg"
              fullWidth
              disabled={busy || (splitMode && !splitValidation.ok)}
            >
              {busy
                ? 'Guardando...'
                : isEditing
                  ? 'Guardar cambios'
                  : 'Guardar Gasto'}
            </Button>
          </div>
        </div>
          </form>

          <CategoryFormSheet
            open={categorySheetOpen}
            category={null}
            defaultScope={
              selectedGroup?.groupKind === 'personal'
                ? 'personal'
                : selectedGroup?.groupKind === 'business'
                  ? 'business'
                  : 'both'
            }
            onClose={() => setCategorySheetOpen(false)}
            onSaved={() => {}}
            onCreated={(created) => {
              setCategoryId(created.id);
            }}
          />
        </>
      )}
    </AppShell>
  );
}
