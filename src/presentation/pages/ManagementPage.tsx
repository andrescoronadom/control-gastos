import { useEffect, useState, type ChangeEvent } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Cloud,
  Download,
  Eye,
  EyeOff,
  LogOut,
  Plus,
  RefreshCw,
  Repeat,
  RotateCcw,
  Trash2,
  Upload,
} from 'lucide-react';
import { DomainValidationError } from '../../application/errors';
import { restoreCategory } from '../../application/management/category-service';
import {
  restoreGroup,
  setDefaultGroup,
} from '../../application/management/group-service';
import { confirmRecurringExpense } from '../../application/management/recurring-service';
import { syncOrdersFromSheet } from '../../application/orders/sync-orders';
import { useCloudSync } from '../../app/cloud-sync-context';
import { useDatabase } from '../../app/database-context';
import type { Budget } from '../../domain/models/budget';
import type { Category } from '../../domain/models/category';
import type { CategoryScope, GroupKind } from '../../domain/models/common';
import type { ExpenseGroup } from '../../domain/models/group';
import type { OrderPayment } from '../../domain/models/order';
import type { AppSettings, RecurringTemplate } from '../../domain/models/settings';
import { formatMoney } from '../../domain/services/money';
import { resolvePeriodRange, todayYmd } from '../../domain/services/period';
import { computePnlReport } from '../../domain/services/pnl-calculator';
import {
  isRecurringDue,
  RECURRING_FREQUENCY_LABELS,
} from '../../domain/services/recurring-schedule';
import {
  buildExpensesCsv,
  buildOrderPaymentsCsv,
  buildOrdersCsv,
  buildPnlSummaryCsv,
  downloadTextFile,
} from '../../infrastructure/export/csv-exporter';
import {
  exportJsonBackup,
  importJsonBackup,
  parseBackupJson,
  type BackupPayload,
} from '../../infrastructure/export/json-backup-service';
import { validateSupabaseCredentials } from '../../infrastructure/supabase/client';
import { GroupBudgetBars } from '../components/charts/GroupBudgetBars';
import { AppShell } from '../components/layout/AppShell';
import { BudgetFormSheet } from '../components/management/BudgetFormSheet';
import { CategoryFormSheet } from '../components/management/CategoryFormSheet';
import { GroupFormSheet } from '../components/management/GroupFormSheet';
import { RecurringFormSheet } from '../components/management/RecurringFormSheet';
import { Button } from '../components/ui/Button';
import { Card } from '../components/ui/Card';
import { ConfirmDialog } from '../components/ui/ConfirmDialog';
import { getIcon } from '../components/ui/icon-registry';
import { SegmentedControl } from '../components/ui/SegmentedControl';
import { StatusBadge, type BadgeTone } from '../components/ui/StatusBadge';
import { TextField } from '../components/ui/TextField';
import { useBudgets } from '../hooks/useBudgets';
import { useCategories } from '../hooks/useCategories';
import { useGroups } from '../hooks/useGroups';
import { useReceiptsStorageStats } from '../hooks/useReceipt';
import { useRecurringTemplates } from '../hooks/useRecurringTemplates';
import { useSettings } from '../hooks/useSettings';

type ManagementTab =
  | 'groups'
  | 'categories'
  | 'budgets'
  | 'recurring'
  | 'config';
type ScopeFilter = 'all' | CategoryScope;

const TABS: { id: ManagementTab; label: string }[] = [
  { id: 'groups', label: 'Grupos' },
  { id: 'categories', label: 'Categorías' },
  { id: 'budgets', label: 'Presupuestos' },
  { id: 'recurring', label: 'Recurrentes' },
  { id: 'config', label: 'Configuración' },
];

const GROUP_KIND_META: Record<GroupKind, { label: string; tone: BadgeTone }> = {
  personal: { label: 'Personal', tone: 'info' },
  business: { label: 'Emprendimiento', tone: 'success' },
  event: { label: 'Evento', tone: 'warning' },
};

const SCOPE_META: Record<CategoryScope, { label: string; tone: BadgeTone }> = {
  personal: { label: 'Personal', tone: 'info' },
  business: { label: 'Emprendimiento', tone: 'success' },
  both: { label: 'Ambos', tone: 'neutral' },
};

const SCOPE_FILTERS: Array<{ id: ScopeFilter; label: string }> = [
  { id: 'all', label: 'Todas' },
  { id: 'personal', label: 'Personal' },
  { id: 'business', label: 'Emprendimiento' },
  { id: 'both', label: 'Ambos' },
];

const OCR_OPTIONS: Array<{
  value: AppSettings['ocrProvider'];
  label: string;
}> = [
  { value: 'gemini', label: 'Gemini IA' },
  { value: 'tesseract', label: 'OCR Local' },
  { value: 'manual_only', label: 'Solo manual' },
];

export function ManagementPage() {
  const { db, repos, services } = useDatabase();
  const cloud = useCloudSync();
  const {
    allGroups,
    activeGroups,
    archivedGroups,
    isLoading: loadingGroups,
  } = useGroups();
  const {
    allCategories,
    activeCategories,
    archivedCategories,
    isLoading: loadingCategories,
  } = useCategories();
  const { settings } = useSettings();
  const { evaluations: budgetEvaluations, isLoading: loadingBudgets } =
    useBudgets();
  const { templates: recurringTemplates, isLoading: loadingRecurring } =
    useRecurringTemplates();
  const receiptStats = useReceiptsStorageStats();

  const [activeTab, setActiveTab] = useState<ManagementTab>('groups');
  const [scopeFilter, setScopeFilter] = useState<ScopeFilter>('all');

  const [groupSheetOpen, setGroupSheetOpen] = useState(false);
  const [editingGroup, setEditingGroup] = useState<ExpenseGroup | null>(null);
  const [showArchivedGroups, setShowArchivedGroups] = useState(false);

  const [categorySheetOpen, setCategorySheetOpen] = useState(false);
  const [editingCategory, setEditingCategory] = useState<Category | null>(null);
  const [showArchivedCategories, setShowArchivedCategories] = useState(false);

  const [budgetSheetOpen, setBudgetSheetOpen] = useState(false);
  const [editingBudget, setEditingBudget] = useState<Budget | null>(null);

  const [recurringSheetOpen, setRecurringSheetOpen] = useState(false);
  const [editingRecurring, setEditingRecurring] =
    useState<RecurringTemplate | null>(null);
  const [confirmingRecurringId, setConfirmingRecurringId] = useState<
    string | null
  >(null);

  // Estado de exportación y respaldo JSON
  const [includeReceiptsInBackup, setIncludeReceiptsInBackup] = useState(true);
  const [exportBusy, setExportBusy] = useState(false);
  const [pendingRestoreRaw, setPendingRestoreRaw] = useState<string | null>(
    null,
  );
  const [pendingRestorePreview, setPendingRestorePreview] =
    useState<BackupPayload | null>(null);
  const [restoreBusy, setRestoreBusy] = useState(false);

  // Estado de configuración OCR
  const [ocrProvider, setOcrProvider] = useState<AppSettings['ocrProvider']>(
    settings.ocrProvider,
  );
  const [geminiApiKey, setGeminiApiKey] = useState(settings.geminiApiKey ?? '');
  const [geminiProxyUrl, setGeminiProxyUrl] = useState(
    settings.geminiProxyUrl ?? '',
  );
  const [showApiKey, setShowApiKey] = useState(false);

  // Estado de conexión Google Sheets
  const [sheetsWebAppUrl, setSheetsWebAppUrl] = useState(
    settings.sheetsWebAppUrl ?? '',
  );
  const [sheetsApiToken, setSheetsApiToken] = useState(
    settings.sheetsApiToken ?? '',
  );
  const [sheetsWriteBackEnabled, setSheetsWriteBackEnabled] = useState(
    settings.sheetsWriteBackEnabled,
  );
  const [showSheetsToken, setShowSheetsToken] = useState(false);
  const [testingSheets, setTestingSheets] = useState(false);

  // Estado de sincronización Supabase
  const [supabaseUrlInput, setSupabaseUrlInput] = useState(
    settings.supabaseUrl ?? '',
  );
  const [supabaseKeyInput, setSupabaseKeyInput] = useState(
    settings.supabaseAnonKey ?? '',
  );
  const [showSupabaseKey, setShowSupabaseKey] = useState(false);
  const [authEmail, setAuthEmail] = useState('');
  const [authPassword, setAuthPassword] = useState('');
  const [authBusy, setAuthBusy] = useState(false);
  const [showEmailAuth, setShowEmailAuth] = useState(false);

  const [feedback, setFeedback] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  useEffect(() => {
    setOcrProvider(settings.ocrProvider);
    setGeminiApiKey(settings.geminiApiKey ?? '');
    setGeminiProxyUrl(settings.geminiProxyUrl ?? '');
    setSheetsWebAppUrl(settings.sheetsWebAppUrl ?? '');
    setSheetsApiToken(settings.sheetsApiToken ?? '');
    setSheetsWriteBackEnabled(settings.sheetsWriteBackEnabled);
    setSupabaseUrlInput(settings.supabaseUrl ?? '');
    setSupabaseKeyInput(settings.supabaseAnonKey ?? '');
  }, [
    settings.ocrProvider,
    settings.geminiApiKey,
    settings.geminiProxyUrl,
    settings.sheetsWebAppUrl,
    settings.sheetsApiToken,
    settings.sheetsWriteBackEnabled,
    settings.supabaseUrl,
    settings.supabaseAnonKey,
  ]);

  function notifySuccess(message: string) {
    setActionError(null);
    setFeedback(message);
  }

  function handleActionError(error: unknown) {
    setFeedback(null);
    if (error instanceof DomainValidationError) {
      setActionError(error.message);
      return;
    }
    setActionError('No se pudo completar la acción. Intenta de nuevo.');
  }

  async function handleRestoreGroup(id: string) {
    try {
      await restoreGroup(repos, id);
      notifySuccess('Grupo restaurado');
    } catch (error) {
      handleActionError(error);
    }
  }

  async function handleRestoreCategory(id: string) {
    try {
      await restoreCategory(repos, id);
      notifySuccess('Categoría restaurada');
    } catch (error) {
      handleActionError(error);
    }
  }

  async function handleChangeDefaultGroup(id: string) {
    try {
      await setDefaultGroup(repos, id);
      notifySuccess('Grupo predeterminado actualizado');
    } catch (error) {
      handleActionError(error);
    }
  }

  async function handleSaveOcrConfig() {
    try {
      await repos.settings.update({
        ocrProvider,
        geminiApiKey: geminiApiKey.trim() || undefined,
        geminiProxyUrl: geminiProxyUrl.trim() || undefined,
      });
      notifySuccess('Configuración OCR guardada');
    } catch (error) {
      handleActionError(error);
    }
  }

  async function handleClearApiKey() {
    try {
      setGeminiApiKey('');
      await repos.settings.update({ geminiApiKey: undefined });
      notifySuccess('API Key eliminada del dispositivo');
    } catch (error) {
      handleActionError(error);
    }
  }

  async function handleSaveSheetsConfig() {
    try {
      await repos.settings.update({
        sheetsWebAppUrl: sheetsWebAppUrl.trim() || undefined,
        sheetsApiToken: sheetsApiToken.trim() || undefined,
        sheetsWriteBackEnabled,
      });
      notifySuccess('Conexión con Google Sheets guardada');
    } catch (error) {
      handleActionError(error);
    }
  }

  async function handleTestSheetsConnection() {
    setTestingSheets(true);
    setFeedback(null);
    setActionError(null);
    try {
      await repos.settings.update({
        sheetsWebAppUrl: sheetsWebAppUrl.trim() || undefined,
        sheetsApiToken: sheetsApiToken.trim() || undefined,
        sheetsWriteBackEnabled,
      });
      const res = await syncOrdersFromSheet({
        repos,
        syncAdapter: services.orderSync,
      });
      notifySuccess(
        `Conexión exitosa: ${res.total} pedidos sincronizados (${res.imported} nuevos, ${res.updated} actualizados). Ya están disponibles en Pedidos.`,
      );
    } catch (error) {
      setActionError(
        error instanceof Error
          ? error.message
          : 'No pudimos conectar con Google Sheets.',
      );
    } finally {
      setTestingSheets(false);
    }
  }

  async function handleConfirmRecurringNow(tpl: RecurringTemplate) {
    setConfirmingRecurringId(tpl.id);
    setActionError(null);
    setFeedback(null);
    try {
      await confirmRecurringExpense(repos, tpl.id);
      setFeedback(`"${tpl.title}" registrado y próxima fecha actualizada.`);
    } catch (error) {
      setActionError(
        error instanceof Error
          ? error.message
          : 'No se pudo confirmar el gasto recurrente.',
      );
    } finally {
      setConfirmingRecurringId(null);
    }
  }

  async function handleExportCsv(
    kind: 'expenses' | 'orders' | 'payments' | 'pnl',
  ) {
    setExportBusy(true);
    setActionError(null);
    try {
      const today = todayYmd();
      const groupsById = new Map(allGroups.map((g) => [g.id, g]));
      const categoriesById = new Map(allCategories.map((c) => [c.id, c]));

      if (kind === 'expenses') {
        const expenses = await db.expenses.toArray();
        const csv = buildExpensesCsv(expenses, groupsById, categoriesById);
        downloadTextFile(`movimientos-${today}.csv`, csv);
        setFeedback('Movimientos exportados a CSV.');
      } else if (kind === 'orders') {
        const [orders, payments] = await Promise.all([
          db.orders.toArray(),
          db.orderPayments.toArray(),
        ]);
        const paymentsByOrder = new Map<string, OrderPayment[]>();
        for (const p of payments) {
          const list = paymentsByOrder.get(p.orderId);
          if (list) list.push(p);
          else paymentsByOrder.set(p.orderId, [p]);
        }
        const csv = buildOrdersCsv(orders, paymentsByOrder, groupsById);
        downloadTextFile(`pedidos-${today}.csv`, csv);
        setFeedback('Pedidos exportados a CSV.');
      } else if (kind === 'payments') {
        const [orders, payments] = await Promise.all([
          db.orders.toArray(),
          db.orderPayments.toArray(),
        ]);
        const ordersById = new Map(orders.map((o) => [o.id, o]));
        const csv = buildOrderPaymentsCsv(payments, ordersById);
        downloadTextFile(`pagos-pedidos-${today}.csv`, csv);
        setFeedback('Pagos de pedidos exportados a CSV.');
      } else {
        const range = resolvePeriodRange('month', today);
        const [orders, payments, expenses, allocations] = await Promise.all([
          db.orders.toArray(),
          db.orderPayments.toArray(),
          db.expenses.toArray(),
          db.allocations.toArray(),
        ]);
        const businessGroupIds = allGroups
          .filter((g) => g.groupKind === 'business')
          .map((g) => g.id);
        const report = computePnlReport({
          orders,
          payments,
          expenses,
          allocations,
          categories: allCategories,
          includedGroupIds: businessGroupIds,
          start: range.start,
          end: range.end,
        });
        const csv = buildPnlSummaryCsv(report, settings.baseCurrency);
        downloadTextFile(`resumen-ganancias-perdidas-${today}.csv`, csv);
        setFeedback('Resumen P&L del mes exportado a CSV.');
      }
    } catch (error) {
      setActionError(
        error instanceof Error
          ? error.message
          : 'No pudimos generar el archivo CSV.',
      );
    } finally {
      setExportBusy(false);
    }
  }

  async function handleExportJsonBackup() {
    setExportBusy(true);
    setActionError(null);
    try {
      const payload = await exportJsonBackup(db, {
        includeReceipts: includeReceiptsInBackup,
      });
      const today = todayYmd();
      downloadTextFile(
        `respaldo-control-gastos-${today}.json`,
        JSON.stringify(payload, null, 2),
        'application/json;charset=utf-8;',
      );
      setFeedback('Respaldo JSON completo descargado.');
    } catch (error) {
      setActionError(
        error instanceof Error
          ? error.message
          : 'No pudimos generar el respaldo JSON.',
      );
    } finally {
      setExportBusy(false);
    }
  }

  async function handleSelectRestoreFile(event: ChangeEvent<HTMLInputElement>) {
    const input = event.currentTarget;
    const file = input.files?.[0];
    window.setTimeout(() => {
      input.value = '';
    }, 0);
    if (!file) return;

    setActionError(null);
    setFeedback(null);
    try {
      const raw = await file.text();
      const preview = parseBackupJson(raw);
      setPendingRestoreRaw(raw);
      setPendingRestorePreview(preview);
    } catch (error) {
      setActionError(
        error instanceof Error
          ? error.message
          : 'El archivo seleccionado no es un respaldo válido.',
      );
    }
  }

  async function handleConfirmRestore() {
    if (!pendingRestoreRaw) return;
    setRestoreBusy(true);
    setActionError(null);
    try {
      const summary = await importJsonBackup(db, pendingRestoreRaw);
      setPendingRestoreRaw(null);
      setPendingRestorePreview(null);
      setFeedback(
        `Respaldo restaurado: ${summary.expenses} gastos, ${summary.orders} pedidos y ${summary.groups} grupos.`,
      );
    } catch (error) {
      setActionError(
        error instanceof Error
          ? error.message
          : 'No pudimos restaurar el archivo JSON.',
      );
    } finally {
      setRestoreBusy(false);
    }
  }

  async function handleSaveSupabaseCredentials() {
    setActionError(null);
    setFeedback(null);
    const url = supabaseUrlInput.trim();
    const key = supabaseKeyInput.trim();
    const validationError = validateSupabaseCredentials(url, key);
    if (validationError) {
      setActionError(validationError);
      return;
    }
    await repos.settings.update({
      supabaseUrl: url,
      supabaseAnonKey: key,
    });
    notifySuccess('Credenciales de Supabase guardadas en este dispositivo.');
  }

  async function handleCloudGoogleSignIn() {
    setAuthBusy(true);
    setActionError(null);
    setFeedback(null);
    try {
      await cloud.signInWithGoogle();
    } catch (error) {
      setActionError(
        error instanceof Error
          ? error.message
          : 'No pudimos conectar con Google.',
      );
      setAuthBusy(false);
    }
  }

  async function handleCloudSignIn() {
    if (!authEmail.trim() || authPassword.length < 6) {
      setActionError('Ingresa tu correo y una contraseña de al menos 6 caracteres.');
      return;
    }
    setAuthBusy(true);
    setActionError(null);
    setFeedback(null);
    try {
      await cloud.signIn(authEmail, authPassword);
      setAuthPassword('');
      notifySuccess('Sesión iniciada. Sincronizando tus datos con Supabase…');
    } catch (error) {
      setActionError(
        error instanceof Error
          ? error.message
          : 'No pudimos iniciar sesión en Supabase.',
      );
    } finally {
      setAuthBusy(false);
    }
  }

  async function handleCloudSignUp() {
    if (!authEmail.trim() || authPassword.length < 6) {
      setActionError('Ingresa tu correo y una contraseña de al menos 6 caracteres.');
      return;
    }
    setAuthBusy(true);
    setActionError(null);
    setFeedback(null);
    try {
      const res = await cloud.signUp(authEmail, authPassword);
      setAuthPassword('');
      if (res.needsEmailConfirmation) {
        notifySuccess(
          'Cuenta creada. Revisa tu correo para confirmar o desactiva "Confirm email" en Supabase.',
        );
      } else {
        notifySuccess('Cuenta creada. Subiendo tus datos locales a la nube…');
      }
    } catch (error) {
      setActionError(
        error instanceof Error
          ? error.message
          : 'No pudimos crear la cuenta en Supabase.',
      );
    } finally {
      setAuthBusy(false);
    }
  }

  async function handleManualCloudSync() {
    setActionError(null);
    const result = await cloud.syncNow();
    if (result) {
      notifySuccess(
        `Sincronización completa: ${result.pushed} subidos, ${result.pulled} descargados.`,
      );
    } else if (cloud.lastError) {
      setActionError(cloud.lastError);
    }
  }

  const filteredCategories =
    scopeFilter === 'all'
      ? activeCategories
      : activeCategories.filter((c) => c.scope === scopeFilter);

  return (
    <AppShell
      title="Gestión"
      subtitle="Administración separada de la operación diaria"
    >
      <div className="space-y-4">
        <div
          role="tablist"
          aria-label="Pestañas de gestión"
          className="flex gap-2 overflow-x-auto pb-1"
        >
          {TABS.map((item) => {
            const selected = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                role="tab"
                aria-selected={selected}
                onClick={() => {
                  setActiveTab(item.id);
                  setFeedback(null);
                  setActionError(null);
                }}
                className={[
                  'min-h-11 md:min-h-9 px-4 rounded-2xl text-sm font-medium shrink-0 transition-executive cursor-pointer',
                  selected
                    ? 'bg-[#0E6F55] text-white font-semibold shadow-xs'
                    : 'bg-white text-[#475569] border border-slate-200 hover:text-[#0F172A]',
                ].join(' ')}
              >
                {item.label}
              </button>
            );
          })}
        </div>

        {feedback ? (
          <div
            role="status"
            className="flex items-center gap-2 rounded-2xl border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-xs font-medium text-[#059669]"
          >
            <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>{feedback}</span>
          </div>
        ) : null}

        {actionError ? (
          <div
            role="alert"
            className="flex items-center gap-2 rounded-2xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs font-medium text-[#DC2626]"
          >
            <AlertCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>{actionError}</span>
          </div>
        ) : null}

        {/* Pestaña Grupos */}
        {activeTab === 'groups' && (
          <div className="space-y-4">
            <Button
              variant="primary"
              size="lg"
              fullWidth
              onClick={() => {
                setEditingGroup(null);
                setGroupSheetOpen(true);
              }}
            >
              <Plus className="h-5 w-5" aria-hidden="true" />
              <span>Nuevo grupo</span>
            </Button>

            {loadingGroups ? (
              <Card className="py-6 text-center text-sm text-[#64748B]">
                Cargando grupos…
              </Card>
            ) : (
              <div className="space-y-2.5">
                {activeGroups.map((group) => {
                  const Icon = getIcon(group.icon);
                  const kindMeta = GROUP_KIND_META[group.groupKind];
                  const isDefault =
                    settings.defaultGroupId === group.id || group.isDefault;

                  return (
                    <button
                      key={group.id}
                      type="button"
                      onClick={() => {
                        setEditingGroup(group);
                        setGroupSheetOpen(true);
                      }}
                      className="w-full text-left rounded-3xl border border-slate-200/90 bg-white hover:bg-slate-50 p-4 shadow-[0_2px_10px_rgba(15,23,42,0.03)] transition-executive cursor-pointer"
                    >
                      <div className="flex items-start justify-between gap-3">
                        <div className="flex items-center gap-3 min-w-0">
                          <div
                            className="h-11 w-11 rounded-2xl flex items-center justify-center shrink-0"
                            style={{ backgroundColor: `${group.color}20` }}
                          >
                            <Icon
                              className="h-5 w-5"
                              style={{ color: group.color }}
                              aria-hidden="true"
                            />
                          </div>
                          <div className="min-w-0">
                            <p className="text-sm font-semibold text-[#0F172A] truncate">
                              {group.name}
                            </p>
                            {group.description ? (
                              <p className="text-xs text-[#64748B] line-clamp-1 mt-0.5">
                                {group.description}
                              </p>
                            ) : null}
                          </div>
                        </div>

                        <div className="flex flex-wrap items-center justify-end gap-1.5 shrink-0">
                          <StatusBadge
                            tone={kindMeta.tone}
                            label={kindMeta.label}
                          />
                          {isDefault ? (
                            <StatusBadge tone="neutral" label="Predeterminado" />
                          ) : null}
                        </div>
                      </div>
                    </button>
                  );
                })}
              </div>
            )}

            {archivedGroups.length > 0 ? (
              <div className="pt-2 space-y-2">
                <button
                  type="button"
                  onClick={() => setShowArchivedGroups((v) => !v)}
                  className="inline-flex items-center gap-2 min-h-11 text-xs font-medium text-[#475569] hover:text-[#0F172A] cursor-pointer"
                >
                  {showArchivedGroups ? (
                    <ChevronUp className="h-4 w-4" aria-hidden="true" />
                  ) : (
                    <ChevronDown className="h-4 w-4" aria-hidden="true" />
                  )}
                  <span>Archivados ({archivedGroups.length})</span>
                </button>

                {showArchivedGroups ? (
                  <div className="space-y-2">
                    {archivedGroups.map((group) => (
                      <Card
                        key={group.id}
                        className="flex items-center justify-between gap-3 py-3"
                      >
                        <span className="text-sm text-[#475569] truncate">
                          {group.name}
                        </span>
                        <Button
                          variant="secondary"
                          size="md"
                          onClick={() => handleRestoreGroup(group.id)}
                        >
                          <RotateCcw className="h-4 w-4" aria-hidden="true" />
                          <span>Restaurar</span>
                        </Button>
                      </Card>
                    ))}
                  </div>
                ) : null}
              </div>
            ) : null}
          </div>
        )}

        {/* Pestaña Categorías */}
        {activeTab === 'categories' && (
          <div className="space-y-4">
            <Button
              variant="primary"
              size="lg"
              fullWidth
              onClick={() => {
                setEditingCategory(null);
                setCategorySheetOpen(true);
              }}
            >
              <Plus className="h-5 w-5" aria-hidden="true" />
              <span>Nueva categoría</span>
            </Button>

            <div
              role="group"
              aria-label="Filtrar categorías por ámbito"
              className="flex gap-2 overflow-x-auto pb-1"
            >
              {SCOPE_FILTERS.map((filter) => {
                const selected = scopeFilter === filter.id;
                return (
                  <button
                    key={filter.id}
                    type="button"
                    onClick={() => setScopeFilter(filter.id)}
                    className={[
                      'min-h-11 md:min-h-9 px-3.5 rounded-full text-xs sm:text-sm font-medium shrink-0 transition-executive cursor-pointer',
                      selected
                        ? 'bg-emerald-50 text-[#0E6F55] border border-emerald-200 font-semibold'
                        : 'bg-white text-[#475569] border border-slate-200 hover:text-[#0F172A]',
                    ].join(' ')}
                  >
                    {filter.label}
                  </button>
                );
              })}
            </div>

            {loadingCategories ? (
              <Card className="py-6 text-center text-sm text-[#64748B]">
                Cargando categorías…
              </Card>
            ) : (
              <div className="space-y-2">
                {filteredCategories.map((category) => {
                  const Icon = getIcon(category.icon);
                  const scopeMeta = SCOPE_META[category.scope];

                  return (
                    <button
                      key={category.id}
                      type="button"
                      onClick={() => {
                        setEditingCategory(category);
                        setCategorySheetOpen(true);
                      }}
                      className="w-full text-left rounded-2xl border border-slate-200/90 bg-white hover:bg-slate-50 p-3.5 shadow-2xs transition-executive cursor-pointer"
                    >
                      <div className="flex items-center justify-between gap-3">
                        <div className="flex items-center gap-3 min-w-0">
                          <div
                            className="h-10 w-10 rounded-2xl flex items-center justify-center shrink-0"
                            style={{ backgroundColor: `${category.color}20` }}
                          >
                            <Icon
                              className="h-4 w-4"
                              style={{ color: category.color }}
                              aria-hidden="true"
                            />
                          </div>
                          <span className="text-sm font-semibold text-[#0F172A] truncate">
                            {category.name}
                          </span>
                        </div>
                        <StatusBadge
                          tone={scopeMeta.tone}
                          label={scopeMeta.label}
                        />
                      </div>
                    </button>
                  );
                })}
              </div>
            )}

            {archivedCategories.length > 0 ? (
              <div className="pt-2 space-y-2">
                <button
                  type="button"
                  onClick={() => setShowArchivedCategories((v) => !v)}
                  className="inline-flex items-center gap-2 min-h-11 text-xs font-medium text-[#475569] hover:text-[#0F172A] cursor-pointer"
                >
                  {showArchivedCategories ? (
                    <ChevronUp className="h-4 w-4" aria-hidden="true" />
                  ) : (
                    <ChevronDown className="h-4 w-4" aria-hidden="true" />
                  )}
                  <span>Archivadas ({archivedCategories.length})</span>
                </button>

                {showArchivedCategories ? (
                  <div className="space-y-2">
                    {archivedCategories.map((category) => (
                      <Card
                        key={category.id}
                        className="flex items-center justify-between gap-3 py-3"
                      >
                        <span className="text-sm text-[#475569] truncate">
                          {category.name}
                        </span>
                        <Button
                          variant="secondary"
                          size="md"
                          onClick={() => handleRestoreCategory(category.id)}
                        >
                          <RotateCcw className="h-4 w-4" aria-hidden="true" />
                          <span>Restaurar</span>
                        </Button>
                      </Card>
                    ))}
                  </div>
                ) : null}
              </div>
            ) : null}
          </div>
        )}

        {/* Pestaña Presupuestos */}
        {activeTab === 'budgets' && (
          <div className="space-y-4">
            <Button
              variant="primary"
              size="lg"
              fullWidth
              onClick={() => {
                setEditingBudget(null);
                setBudgetSheetOpen(true);
              }}
            >
              <Plus className="h-5 w-5" aria-hidden="true" />
              <span>Nuevo presupuesto</span>
            </Button>

            <Card className="space-y-1.5 p-3.5">
              <p className="text-xs text-[#64748B]">
                Semáforos de consumo: verde (&lt; umbral), ámbar (umbral–99%) y
                rojo (≥ 100%). Toca cualquier presupuesto para editarlo o
                eliminarlo.
              </p>
            </Card>

            {loadingBudgets ? (
              <Card className="py-6 text-center text-sm text-[#64748B]">
                Cargando presupuestos…
              </Card>
            ) : budgetEvaluations.length === 0 ? (
              <Card className="py-8 text-center space-y-2">
                <p className="text-sm font-medium text-[#0F172A]">
                  Aún no has definido presupuestos
                </p>
                <p className="text-xs text-[#64748B]">
                  Crea topes por grupo (ej. Emprendimiento o Navidad) o por
                  categoría (ej. Restaurantes) para recibir alertas visuales.
                </p>
              </Card>
            ) : (
              <Card className="p-3.5">
                <GroupBudgetBars
                  evaluations={budgetEvaluations}
                  groupsById={
                    new Map(activeGroups.map((g) => [g.id, g]))
                  }
                  categoriesById={
                    new Map(activeCategories.map((c) => [c.id, c]))
                  }
                  currency={settings.baseCurrency}
                  onSelectBudget={(ev) => {
                    setEditingBudget(ev.budget);
                    setBudgetSheetOpen(true);
                  }}
                />
              </Card>
            )}
          </div>
        )}

        {/* Pestaña Recurrentes */}
        {activeTab === 'recurring' && (
          <div className="space-y-4">
            <Button
              variant="primary"
              size="lg"
              fullWidth
              onClick={() => {
                setEditingRecurring(null);
                setRecurringSheetOpen(true);
              }}
            >
              <Plus className="h-5 w-5" aria-hidden="true" />
              <span>Nuevo gasto recurrente</span>
            </Button>

            {loadingRecurring ? (
              <Card className="py-6 text-center text-sm text-[#64748B]">
                Cargando plantillas…
              </Card>
            ) : recurringTemplates.length === 0 ? (
              <Card className="py-8 text-center space-y-2">
                <Repeat
                  className="h-7 w-7 mx-auto text-[#64748B]"
                  aria-hidden="true"
                />
                <p className="text-sm font-medium text-[#0F172A]">
                  Sin gastos fijos programados
                </p>
                <p className="text-xs text-[#64748B]">
                  Crea plantillas para arriendo, internet o suscripciones y
                  confírmalas en un toque.
                </p>
              </Card>
            ) : (
              <div className="space-y-2.5">
                {recurringTemplates.map((tpl) => {
                  const due = isRecurringDue(tpl);
                  const groupName =
                    allGroups.find((g) => g.id === tpl.groupId)?.name ?? 'Grupo';
                  const catName =
                    allCategories.find((c) => c.id === tpl.categoryId)?.name ??
                    'Categoría';

                  return (
                    <Card key={tpl.id} className="space-y-3 p-3.5">
                      <button
                        type="button"
                        onClick={() => {
                          setEditingRecurring(tpl);
                          setRecurringSheetOpen(true);
                        }}
                        className="w-full text-left flex items-start justify-between gap-2 cursor-pointer"
                      >
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <h4 className="text-sm font-semibold text-[#0F172A] truncate">
                              {tpl.title}
                            </h4>
                            {!tpl.isActive ? (
                              <StatusBadge tone="neutral" label="Pausado" />
                            ) : due ? (
                              <StatusBadge tone="warning" label="Por confirmar" />
                            ) : (
                              <StatusBadge tone="info" label="Programado" />
                            )}
                          </div>
                          <p className="text-xs text-[#64748B] mt-0.5">
                            {tpl.merchant} · {groupName} / {catName}
                          </p>
                          <p className="text-xs text-[#64748B] font-mono-tabular">
                            {RECURRING_FREQUENCY_LABELS[tpl.frequency]} · Próximo:{' '}
                            {tpl.nextDueOn}
                          </p>
                        </div>
                        <span className="text-sm font-bold font-mono-tabular text-[#0F172A] shrink-0">
                          {formatMoney(tpl.amountMinor, tpl.currency)}
                        </span>
                      </button>

                      {tpl.isActive ? (
                        <div className="pt-2 border-t border-slate-100 flex justify-end">
                          <Button
                            variant="secondary"
                            size="md"
                            disabled={confirmingRecurringId === tpl.id}
                            onClick={() => void handleConfirmRecurringNow(tpl)}
                          >
                            {confirmingRecurringId === tpl.id
                              ? 'Registrando…'
                              : 'Registrar ahora'}
                          </Button>
                        </div>
                      ) : null}
                    </Card>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {/* Pestaña Configuración */}
        {activeTab === 'config' && (
          <div className="space-y-3">
            {/* Sincronización en la Nube (Supabase) (RF-16) */}
            <Card className="space-y-4 border-emerald-200/80">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <Cloud
                    className="h-4 w-4 text-[#0E6F55]"
                    aria-hidden="true"
                  />
                  <h3 className="text-sm font-semibold text-[#0F172A]">
                    Sincronización en la Nube (Supabase)
                  </h3>
                </div>
                {cloud.user ? (
                  <StatusBadge
                    tone={
                      cloud.status === 'error'
                        ? 'danger'
                        : cloud.status === 'offline'
                          ? 'warning'
                          : 'success'
                    }
                    label={
                      cloud.status === 'syncing'
                        ? 'Sincronizando…'
                        : cloud.status === 'error'
                          ? 'Error sync'
                          : cloud.status === 'offline'
                            ? 'Sin red'
                            : 'Conectado'
                    }
                  />
                ) : cloud.isConfigured ? (
                  <StatusBadge tone="info" label="Listo para entrar" />
                ) : (
                  <StatusBadge tone="neutral" label="Sin configurar" />
                )}
              </div>

              <p className="text-xs text-[#64748B]">
                Sincroniza automáticamente tus gastos, fotos de facturas,
                grupos, pedidos y presupuestos entre celular y PC usando tu
                propia cuenta privada.
              </p>

              {cloud.configError ? (
                <div
                  role="alert"
                  className="flex items-start gap-2 rounded-2xl border border-amber-300 bg-amber-50 p-3 text-xs text-amber-900"
                >
                  <AlertCircle
                    className="h-4 w-4 shrink-0 mt-0.5 text-[#D97706]"
                    aria-hidden="true"
                  />
                  <span>
                    Configuración de Supabase inválida: {cloud.configError}
                  </span>
                </div>
              ) : null}

              {cloud.configSource !== 'env' ? (
                <div className="space-y-3 rounded-2xl bg-[#F8FAFC] border border-slate-200 p-3">
                  <TextField
                    label="Supabase Project URL"
                    placeholder="https://xxxx.supabase.co"
                    value={supabaseUrlInput}
                    onChange={(e) => setSupabaseUrlInput(e.target.value)}
                  />
                  <div className="flex items-end gap-2">
                    <div className="flex-1">
                      <TextField
                        label="Supabase Anon / Publishable Key"
                        type={showSupabaseKey ? 'text' : 'password'}
                        placeholder="eyJhbGci..."
                        value={supabaseKeyInput}
                        onChange={(e) => setSupabaseKeyInput(e.target.value)}
                      />
                    </div>
                    <Button
                      variant="secondary"
                      size="md"
                      aria-label={
                        showSupabaseKey ? 'Ocultar Key' : 'Mostrar Key'
                      }
                      onClick={() => setShowSupabaseKey((v) => !v)}
                    >
                      {showSupabaseKey ? (
                        <EyeOff className="h-4 w-4" aria-hidden="true" />
                      ) : (
                        <Eye className="h-4 w-4" aria-hidden="true" />
                      )}
                    </Button>
                  </div>
                  <Button
                    variant="secondary"
                    size="md"
                    onClick={() => void handleSaveSupabaseCredentials()}
                  >
                    Guardar credenciales Supabase
                  </Button>
                </div>
              ) : null}

              {cloud.isConfigured && !cloud.user ? (
                <div className="space-y-3 pt-1">
                  <button
                    type="button"
                    disabled={authBusy}
                    onClick={() => void handleCloudGoogleSignIn()}
                    className="inline-flex items-center justify-center gap-3 min-h-12 w-full rounded-2xl border border-slate-300 bg-white px-4 text-sm font-semibold text-[#0F172A] shadow-2xs hover:bg-slate-50 transition-executive cursor-pointer disabled:opacity-50"
                  >
                    <svg
                      className="h-5 w-5 shrink-0"
                      viewBox="0 0 24 24"
                      aria-hidden="true"
                    >
                      <path
                        fill="#4285F4"
                        d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17Z"
                      />
                      <path
                        fill="#34A853"
                        d="M12 24c3.3 0 6.08-1.09 8.11-2.96l-3.88-3.05c-1.09.73-2.48 1.16-4.23 1.16-3.25 0-6.01-2.19-6.99-5.14H1.01v3.14C3.03 21.16 7.19 24 12 24Z"
                      />
                      <path
                        fill="#FBBC05"
                        d="M5.01 14.01c-.25-.73-.39-1.52-.39-2.33s.14-1.6.39-2.33V6.21H1.01C.37 7.49 0 8.95 0 11.68s.37 4.19 1.01 5.47l4-3.14Z"
                      />
                      <path
                        fill="#EA4335"
                        d="M12 4.75c1.8 0 3.41.62 4.68 1.83l3.51-3.51C18.07 1.19 15.3 0 12 0 7.19 0 3.03 2.84 1.01 6.21l4 3.14c.98-2.95 3.74-5.14 6.99-5.14Z"
                      />
                    </svg>
                    <span>
                      {authBusy ? 'Conectando con Google…' : 'Continuar con Google'}
                    </span>
                  </button>

                  {cloud.lastError ? (
                    <p
                      role="alert"
                      className="text-xs font-medium text-[#DC2626]"
                    >
                      {cloud.lastError}
                    </p>
                  ) : null}

                  <button
                    type="button"
                    onClick={() => setShowEmailAuth((v) => !v)}
                    className="inline-flex items-center gap-1.5 min-h-9 text-xs font-medium text-[#475569] hover:text-[#0F172A] cursor-pointer"
                  >
                    {showEmailAuth ? (
                      <ChevronUp className="h-4 w-4" aria-hidden="true" />
                    ) : (
                      <ChevronDown className="h-4 w-4" aria-hidden="true" />
                    )}
                    <span>O usar correo y contraseña</span>
                  </button>

                  {showEmailAuth ? (
                    <div className="space-y-3 rounded-2xl bg-[#F8FAFC] border border-slate-200 p-3">
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        <TextField
                          label="Correo electrónico"
                          type="email"
                          placeholder="tu@correo.com"
                          value={authEmail}
                          onChange={(e) => setAuthEmail(e.target.value)}
                        />
                        <TextField
                          label="Contraseña"
                          type="password"
                          placeholder="Mínimo 6 caracteres"
                          value={authPassword}
                          onChange={(e) => setAuthPassword(e.target.value)}
                        />
                      </div>
                      <div className="flex flex-col sm:flex-row gap-2">
                        <Button
                          variant="primary"
                          size="md"
                          disabled={authBusy}
                          onClick={() => void handleCloudSignIn()}
                        >
                          {authBusy ? 'Procesando…' : 'Iniciar sesión'}
                        </Button>
                        <Button
                          variant="secondary"
                          size="md"
                          disabled={authBusy}
                          onClick={() => void handleCloudSignUp()}
                        >
                          Crear cuenta
                        </Button>
                      </div>
                    </div>
                  ) : null}
                </div>
              ) : null}

              {cloud.user ? (
                <div className="space-y-3">
                  <div className="rounded-2xl bg-[#F8FAFC] border border-slate-200 px-3.5 py-2.5 text-xs space-y-1">
                    <p className="text-[#0F172A] font-medium">
                      Sesión activa:{' '}
                      <span className="font-semibold text-[#0E6F55]">
                        {typeof cloud.user.user_metadata?.full_name === 'string' &&
                        cloud.user.user_metadata.full_name
                          ? `${cloud.user.user_metadata.full_name} (${cloud.user.email})`
                          : cloud.user.email}
                      </span>
                    </p>
                    {cloud.lastSyncedAt ? (
                      <p className="text-[#64748B] font-mono-tabular">
                        Última sincronización:{' '}
                        {new Intl.DateTimeFormat('es-CO', {
                          dateStyle: 'medium',
                          timeStyle: 'short',
                        }).format(new Date(cloud.lastSyncedAt))}
                      </p>
                    ) : null}
                    {cloud.lastError ? (
                      <p className="text-[#DC2626] font-medium">
                        {cloud.lastError}
                      </p>
                    ) : null}
                  </div>

                  <div className="flex flex-col sm:flex-row gap-2">
                    <Button
                      variant="primary"
                      size="md"
                      disabled={cloud.status === 'syncing'}
                      onClick={() => void handleManualCloudSync()}
                    >
                      <RefreshCw
                        className={[
                          'h-4 w-4',
                          cloud.status === 'syncing' ? 'animate-spin' : '',
                        ].join(' ')}
                        aria-hidden="true"
                      />
                      <span>
                        {cloud.status === 'syncing'
                          ? 'Sincronizando…'
                          : 'Sincronizar ahora'}
                      </span>
                    </Button>
                    <Button
                      variant="secondary"
                      size="md"
                      disabled={cloud.status === 'syncing'}
                      onClick={() => void cloud.signOut()}
                    >
                      <LogOut className="h-4 w-4" aria-hidden="true" />
                      <span>Cerrar sesión</span>
                    </Button>
                  </div>
                </div>
              ) : null}
            </Card>

            <Card className="space-y-3">
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-sm font-semibold text-[#0F172A]">
                  Moneda y preferencias locales
                </h3>
                <StatusBadge tone="info" label={settings.baseCurrency} />
              </div>

              <div className="space-y-1.5">
                <label
                  htmlFor="default-group-select"
                  className="block text-xs font-medium text-[#475569]"
                >
                  Grupo predeterminado para registrar
                </label>
                <select
                  id="default-group-select"
                  value={settings.defaultGroupId}
                  onChange={(e) => void handleChangeDefaultGroup(e.target.value)}
                  className="w-full min-h-11 md:min-h-10 rounded-2xl bg-[#F8FAFC] border border-slate-300 px-3.5 text-sm text-[#0F172A] focus:outline-2 focus:outline-[#0E6F55]"
                >
                  {activeGroups.map((group) => (
                    <option key={group.id} value={group.id}>
                      {group.name}
                    </option>
                  ))}
                </select>
                <p className="text-xs text-[#64748B]">
                  Este grupo vendrá preseleccionado al abrir Registro Manual o
                  Escanear Factura.
                </p>
              </div>
            </Card>

            <Card className="space-y-4">
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-sm font-semibold text-[#0F172A]">
                  Motor OCR Dual de Facturas
                </h3>
                <span className="text-xs font-mono-tabular text-[#64748B]">
                  {receiptStats.count} facturas · {receiptStats.totalKb} KB
                </span>
              </div>

              <SegmentedControl
                label="Motor preferido"
                value={ocrProvider}
                options={OCR_OPTIONS}
                onChange={setOcrProvider}
              />

              {ocrProvider === 'gemini' ? (
                <div className="space-y-3 pt-1">
                  <div className="space-y-1.5">
                    <div className="flex items-end gap-2">
                      <div className="flex-1">
                        <TextField
                          label="API Key de Gemini (guardada solo en tu dispositivo)"
                          type={showApiKey ? 'text' : 'password'}
                          placeholder="AIza..."
                          value={geminiApiKey}
                          onChange={(e) => setGeminiApiKey(e.target.value)}
                        />
                      </div>
                      <Button
                        variant="secondary"
                        size="md"
                        aria-label={
                          showApiKey ? 'Ocultar API Key' : 'Mostrar API Key'
                        }
                        onClick={() => setShowApiKey((v) => !v)}
                      >
                        {showApiKey ? (
                          <EyeOff className="h-4 w-4" aria-hidden="true" />
                        ) : (
                          <Eye className="h-4 w-4" aria-hidden="true" />
                        )}
                      </Button>
                    </div>
                  </div>

                  <TextField
                    label="URL de proxy serverless (opcional)"
                    placeholder="https://tu-proxy.workers.dev/ocr"
                    helpText="Si no hay internet o falla Gemini, se usa automáticamente OCR Local offline."
                    value={geminiProxyUrl}
                    onChange={(e) => setGeminiProxyUrl(e.target.value)}
                  />
                </div>
              ) : null}

              <div className="flex flex-col sm:flex-row gap-2">
                <Button
                  variant="primary"
                  size="md"
                  onClick={() => void handleSaveOcrConfig()}
                >
                  Guardar configuración OCR
                </Button>
                {settings.geminiApiKey ? (
                  <Button
                    variant="secondary"
                    size="md"
                    onClick={() => void handleClearApiKey()}
                    className="text-[#DC2626] border-red-200 hover:bg-red-50"
                  >
                    <Trash2 className="h-4 w-4" aria-hidden="true" />
                    <span>Eliminar API Key</span>
                  </Button>
                ) : null}
              </div>
            </Card>

            <Card className="space-y-4">
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-sm font-semibold text-[#0F172A]">
                  Conexión Google Sheets (Pedidos Web)
                </h3>
                {settings.lastOrdersSyncAt ? (
                  <StatusBadge tone="success" label="Conectado" />
                ) : (
                  <StatusBadge tone="neutral" label="Opcional" />
                )}
              </div>

              <TextField
                label="URL de implementación Web App (Apps Script)"
                placeholder="https://script.google.com/macros/s/.../exec"
                value={sheetsWebAppUrl}
                onChange={(e) => setSheetsWebAppUrl(e.target.value)}
              />

              <div className="flex items-end gap-2">
                <div className="flex-1">
                  <TextField
                    label="Token secreto (FINANCE_API_TOKEN)"
                    type={showSheetsToken ? 'text' : 'password'}
                    placeholder="Tu token configurado en Apps Script"
                    value={sheetsApiToken}
                    onChange={(e) => setSheetsApiToken(e.target.value)}
                  />
                </div>
                <Button
                  variant="secondary"
                  size="md"
                  aria-label={
                    showSheetsToken ? 'Ocultar token' : 'Mostrar token'
                  }
                  onClick={() => setShowSheetsToken((v) => !v)}
                >
                  {showSheetsToken ? (
                    <EyeOff className="h-4 w-4" aria-hidden="true" />
                  ) : (
                    <Eye className="h-4 w-4" aria-hidden="true" />
                  )}
                </Button>
              </div>

              <label className="flex items-start gap-2.5 rounded-2xl bg-[#F8FAFC] border border-slate-200 p-3 text-xs text-[#475569] cursor-pointer">
                <input
                  type="checkbox"
                  checked={sheetsWriteBackEnabled}
                  onChange={(e) => setSheetsWriteBackEnabled(e.target.checked)}
                  className="mt-0.5"
                />
                <span>
                  <strong>Sincronizar estados y pagos hacia el Sheet:</strong>{' '}
                  actualiza la columna Estado de Pedidos (ej. &quot;Cancelado&quot;
                  para liberar cupos web) y registra abonos en Pagos_Pedidos.
                </span>
              </label>

              {settings.lastOrdersSyncAt ? (
                <p className="text-xs text-[#64748B] font-mono-tabular">
                  Última sincronización:{' '}
                  {new Intl.DateTimeFormat('es-CO', {
                    dateStyle: 'medium',
                    timeStyle: 'short',
                  }).format(new Date(settings.lastOrdersSyncAt))}
                </p>
              ) : null}

              <div className="flex flex-col sm:flex-row gap-2">
                <Button
                  variant="primary"
                  size="md"
                  onClick={() => void handleSaveSheetsConfig()}
                >
                  Guardar conexión
                </Button>
                <Button
                  variant="secondary"
                  size="md"
                  disabled={testingSheets}
                  onClick={() => void handleTestSheetsConnection()}
                >
                  {testingSheets ? 'Probando...' : 'Probar conexión'}
                </Button>
              </div>
            </Card>

            {/* Exportación CSV (Excel) (RF-10) */}
            <Card className="space-y-3">
              <div>
                <h3 className="text-sm font-semibold text-[#0F172A]">
                  Exportar a CSV (Excel)
                </h3>
                <p className="text-xs text-[#64748B]">
                  Archivos UTF-8 listos para abrir en Excel o Google Sheets sin
                  dañar tildes ni decimales.
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                <Button
                  variant="secondary"
                  size="md"
                  disabled={exportBusy}
                  onClick={() => void handleExportCsv('expenses')}
                >
                  <Download className="h-4 w-4" aria-hidden="true" />
                  <span>Movimientos CSV</span>
                </Button>
                <Button
                  variant="secondary"
                  size="md"
                  disabled={exportBusy}
                  onClick={() => void handleExportCsv('orders')}
                >
                  <Download className="h-4 w-4" aria-hidden="true" />
                  <span>Pedidos CSV</span>
                </Button>
                <Button
                  variant="secondary"
                  size="md"
                  disabled={exportBusy}
                  onClick={() => void handleExportCsv('payments')}
                >
                  <Download className="h-4 w-4" aria-hidden="true" />
                  <span>Pagos de pedidos CSV</span>
                </Button>
                <Button
                  variant="secondary"
                  size="md"
                  disabled={exportBusy}
                  onClick={() => void handleExportCsv('pnl')}
                >
                  <Download className="h-4 w-4" aria-hidden="true" />
                  <span>Resumen P&amp;L del mes</span>
                </Button>
              </div>
            </Card>

            {/* Respaldo y Restauración JSON completo (RF-10) */}
            <Card className="space-y-3">
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-sm font-semibold text-[#0F172A]">
                  Respaldo y Restauración JSON
                </h3>
                <StatusBadge tone="success" label="Portabilidad local" />
              </div>
              <p className="text-xs text-[#64748B]">
                Guarda una copia completa de gastos, pedidos, abonos, grupos,
                presupuestos y plantillas para cambiar de dispositivo sin
                perder datos.
              </p>

              <label className="flex items-center gap-2.5 rounded-2xl bg-[#F8FAFC] border border-slate-200 px-3.5 py-2.5 text-xs text-[#334155] cursor-pointer">
                <input
                  type="checkbox"
                  checked={includeReceiptsInBackup}
                  onChange={(e) => setIncludeReceiptsInBackup(e.target.checked)}
                  className="h-4 w-4 rounded accent-[#0E6F55]"
                />
                <span>
                  Incluir fotos de facturas comprimidas ({receiptStats.totalKb}{' '}
                  KB)
                </span>
              </label>

              {settings.lastBackupAt ? (
                <p className="text-xs text-[#64748B] font-mono-tabular">
                  Último respaldo:{' '}
                  {new Intl.DateTimeFormat('es-CO', {
                    dateStyle: 'medium',
                    timeStyle: 'short',
                  }).format(new Date(settings.lastBackupAt))}
                </p>
              ) : null}

              <div className="flex flex-col sm:flex-row gap-2">
                <Button
                  variant="primary"
                  size="md"
                  disabled={exportBusy}
                  onClick={() => void handleExportJsonBackup()}
                >
                  <Download className="h-4 w-4" aria-hidden="true" />
                  <span>Exportar respaldo JSON</span>
                </Button>
                <div
                  className={[
                    'relative overflow-hidden inline-flex items-center justify-center gap-2 min-h-11 md:min-h-9 px-4 text-sm rounded-2xl bg-white text-[#0F172A] border border-slate-300 hover:bg-slate-50 font-medium shadow-2xs transition-executive select-none',
                    restoreBusy ? 'opacity-50 pointer-events-none' : '',
                  ].join(' ')}
                >
                  <input
                    type="file"
                    accept="application/json,.json"
                    aria-label="Seleccionar archivo JSON de respaldo"
                    onChange={(e) => void handleSelectRestoreFile(e)}
                    className="absolute inset-0 z-10 h-full w-full cursor-pointer opacity-0"
                  />
                  <Upload
                    className="h-4 w-4 pointer-events-none"
                    aria-hidden="true"
                  />
                  <span className="pointer-events-none">
                    Importar respaldo JSON
                  </span>
                </div>
              </div>
            </Card>
          </div>
        )}
      </div>

      <GroupFormSheet
        open={groupSheetOpen}
        group={editingGroup}
        onClose={() => setGroupSheetOpen(false)}
        onSaved={notifySuccess}
      />

      <CategoryFormSheet
        open={categorySheetOpen}
        category={editingCategory}
        onClose={() => setCategorySheetOpen(false)}
        onSaved={notifySuccess}
      />

      <BudgetFormSheet
        open={budgetSheetOpen}
        budget={editingBudget}
        groups={activeGroups}
        categories={activeCategories}
        currency={settings.baseCurrency}
        onClose={() => setBudgetSheetOpen(false)}
        onSaved={notifySuccess}
      />

      <RecurringFormSheet
        open={recurringSheetOpen}
        template={editingRecurring}
        groups={activeGroups}
        categories={activeCategories}
        currency={settings.baseCurrency}
        onClose={() => setRecurringSheetOpen(false)}
        onSaved={notifySuccess}
      />

      <ConfirmDialog
        open={Boolean(pendingRestorePreview)}
        title="Restaurar respaldo JSON"
        description={
          pendingRestorePreview
            ? `Esta acción reemplazará todos los datos locales actuales con el respaldo (${pendingRestorePreview.expenses.length} gastos, ${pendingRestorePreview.orders.length} pedidos, ${pendingRestorePreview.groups.length} grupos y ${pendingRestorePreview.receipts.length} fotos).`
            : ''
        }
        confirmLabel="Sí, reemplazar datos"
        busy={restoreBusy}
        onConfirm={() => void handleConfirmRestore()}
        onCancel={() => {
          setPendingRestoreRaw(null);
          setPendingRestorePreview(null);
        }}
      />
    </AppShell>
  );
}
