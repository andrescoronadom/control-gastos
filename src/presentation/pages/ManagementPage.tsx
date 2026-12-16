import { useLiveQuery } from 'dexie-react-hooks';
import { useEffect, useState, type ChangeEvent } from 'react';
import {
  AlertCircle,
  Bell,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  ChevronUp,
  Cloud,
  CreditCard,
  Download,
  Eye,
  EyeOff,
  FolderKanban,
  Hash,
  LogOut,
  Plus,
  RefreshCw,
  Repeat,
  RotateCcw,
  SlidersHorizontal,
  Tag,
  Target,
  Trash2,
  Upload,
  User,
  Wallet,
} from 'lucide-react';
import { Link, useParams } from 'react-router-dom';
import { DomainValidationError } from '../../application/errors';
import { restoreCategory } from '../../application/management/category-service';
import { restoreGroup } from '../../application/management/group-service';
import { confirmRecurringExpense } from '../../application/management/recurring-service';
import { listTagsWithCounts } from '../../application/management/tag-service';
import { syncOrdersFromSheet } from '../../application/orders/sync-orders';
import { useCloudSync } from '../../app/cloud-sync-context';
import { useDatabase } from '../../app/database-context';
import type { Budget } from '../../domain/models/budget';
import type { Category } from '../../domain/models/category';
import type { CurrencyCode, GroupKind } from '../../domain/models/common';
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
import { CategoryGridSection } from '../components/profile/CategoryGridSection';
import { IncomePocketsSection } from '../components/profile/IncomePocketsSection';
import { PaymentAccountsSection } from '../components/profile/PaymentAccountsSection';
import { PreferencesSection } from '../components/profile/PreferencesSection';
import { TagsSection } from '../components/profile/TagsSection';
import { Button } from '../components/ui/Button';
import { Card, HeroCard } from '../components/ui/Card';
import { ConfirmDialog } from '../components/ui/ConfirmDialog';
import { IconBadge } from '../components/ui/IconBadge';
import { SegmentedControl } from '../components/ui/SegmentedControl';
import { StatusBadge, type BadgeTone } from '../components/ui/StatusBadge';
import { TextField } from '../components/ui/TextField';
import { getIcon } from '../components/ui/icon-registry';
import { useBudgets } from '../hooks/useBudgets';
import { useCategories } from '../hooks/useCategories';
import { useGroups } from '../hooks/useGroups';
import { useIncomePockets } from '../hooks/useIncomePockets';
import { usePaymentAccounts } from '../hooks/usePaymentAccounts';
import { useReceiptsStorageStats } from '../hooks/useReceipt';
import { useRecurringTemplates } from '../hooks/useRecurringTemplates';
import { useSettings } from '../hooks/useSettings';

type ProfileSection =
  | 'categorias'
  | 'medios-pago'
  | 'bolsas'
  | 'recurrentes'
  | 'grupos'
  | 'preferencias'
  | 'etiquetas'
  | 'presupuestos'
  | 'datos';

const SECTION_META: Record<
  ProfileSection,
  { title: string; subtitle: string }
> = {
  categorias: {
    title: 'Categorías',
    subtitle: 'Grilla visual con conteo real de usos',
  },
  'medios-pago': {
    title: 'Medios de pago',
    subtitle: 'Efectivo, débito, billeteras y crédito con cuotas',
  },
  bolsas: {
    title: 'Bolsas de ingreso',
    subtitle: 'Administra tus ingresos en bolsas separadas y su saldo disponible',
  },
  recurrentes: {
    title: 'Recurrentes',
    subtitle: 'Gastos e ingresos fijos programados',
  },
  grupos: {
    title: 'Grupos de gastos',
    subtitle: 'Personal, Emprendimiento y Eventos',
  },
  preferencias: {
    title: 'Preferencias',
    subtitle: 'Inicio, ciclo mensual y grupo predeterminado',
  },
  etiquetas: {
    title: 'Etiquetas #',
    subtitle: 'Clasificación transversal entre grupos',
  },
  presupuestos: {
    title: 'Presupuestos',
    subtitle: 'Topes y alertas por grupo o categoría',
  },
  datos: {
    title: 'Integraciones y Datos',
    subtitle: 'Supabase, Google Sheets, OCR, CSV y Respaldo JSON',
  },
};

const GROUP_KIND_META: Record<GroupKind, { label: string; tone: BadgeTone }> = {
  personal: { label: 'Personal', tone: 'info' },
  business: { label: 'Emprendimiento', tone: 'success' },
  event: { label: 'Evento', tone: 'warning' },
};

const OCR_OPTIONS: Array<{
  value: AppSettings['ocrProvider'];
  label: string;
}> = [
    { value: 'gemini', label: 'Gemini IA' },
    { value: 'tesseract', label: 'OCR Local' },
    { value: 'manual_only', label: 'Solo manual' },
  ];

type ThemeMode = NonNullable<AppSettings['themeMode']>;
const THEME_OPTIONS: Array<{ value: ThemeMode; label: string }> = [
  { value: 'dark', label: 'Oscuro' },
  { value: 'light', label: 'Claro' },
  { value: 'system', label: 'Sistema' },
];

const HOME_DISPLAY_LABELS: Record<
  NonNullable<AppSettings['homeDisplayMode']>,
  string
> = {
  both: 'Ambos',
  expenses_only: 'Solo gastos',
  incomes_only: 'Solo ingresos',
};

const CURRENCIES: CurrencyCode[] = ['COP', 'USD', 'MXN', 'EUR'];

function isProfileSection(value: string | undefined): value is ProfileSection {
  return Boolean(value && value in SECTION_META);
}

export function ManagementPage() {
  const { section } = useParams<{ section?: string }>();
  const activeSection = isProfileSection(section) ? section : null;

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
  const { activeAccounts } = usePaymentAccounts();
  const { activePockets } = useIncomePockets();
  const { settings } = useSettings();
  const { evaluations: budgetEvaluations, isLoading: loadingBudgets } =
    useBudgets();
  const {
    templates: recurringTemplates,
    activeTemplates,
    isLoading: loadingRecurring,
  } = useRecurringTemplates();
  const receiptStats = useReceiptsStorageStats();
  const tagsList = useLiveQuery(() => listTagsWithCounts(db), [db]) ?? [];

  const [groupSheetOpen, setGroupSheetOpen] = useState(false);
  const [editingGroup, setEditingGroup] = useState<ExpenseGroup | null>(null);
  const [showArchivedGroups, setShowArchivedGroups] = useState(false);

  const [categorySheetOpen, setCategorySheetOpen] = useState(false);
  const [editingCategory, setEditingCategory] = useState<Category | null>(null);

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
    setFeedback(null);
    setActionError(null);
  }, [activeSection]);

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

  function notifyErrorMessage(message: string) {
    setFeedback(null);
    setActionError(message);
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

  async function handleChangeCurrency(baseCurrency: CurrencyCode) {
    try {
      await repos.settings.update({ baseCurrency });
      notifySuccess(`Moneda base cambiada a ${baseCurrency}`);
    } catch (error) {
      handleActionError(error);
    }
  }

  async function handleChangeTheme(themeMode: ThemeMode) {
    try {
      await repos.settings.update({ themeMode });
      notifySuccess(
        `Apariencia cambiada a ${themeMode === 'dark'
          ? 'Oscuro'
          : themeMode === 'light'
            ? 'Claro'
            : 'Sistema'
        }`,
      );
    } catch (error) {
      handleActionError(error);
    }
  }

  async function handleToggleReminders(enabled: boolean) {
    try {
      await repos.settings.update({ remindersEnabled: enabled });
      notifySuccess(
        enabled
          ? 'Recordatorios locales activados'
          : 'Recordatorios locales desactivados',
      );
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
        `respaldo-control-finanzas-${today}.json`,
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
      setActionError(
        'Ingresa tu correo y una contraseña de al menos 6 caracteres.',
      );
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
      setActionError(
        'Ingresa tu correo y una contraseña de al menos 6 caracteres.',
      );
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

  const resolvedName =
    settings.displayName?.trim() ||
    (typeof cloud.user?.user_metadata?.full_name === 'string' &&
      cloud.user.user_metadata.full_name.trim()) ||
    cloud.user?.email?.split('@')[0] ||
    'Mi Perfil';
  const avatarInitial = resolvedName.charAt(0).toUpperCase();

  const shellProps = activeSection
    ? {
      title: SECTION_META[activeSection].title,
      subtitle: SECTION_META[activeSection].subtitle,
      backTo: '/perfil',
      backLabel: 'Perfil',
    }
    : {
      title: 'Perfil & Gestión',
      subtitle: 'Cuenta, organización y personalización',
    };

  return (
    <AppShell {...shellProps}>
      <div className="space-y-4">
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

        {/* HUB PRINCIPAL: /perfil o /gestion */}
        {!activeSection ? (
          <div className="space-y-5">
            {/* Tarjeta de Perfil / Cuenta Carbon Obsidian */}
            <HeroCard variant="carbon" className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-3.5 min-w-0">
                <div className="h-12 w-12 rounded-full bg-[#C4F82A] text-[#111315] text-on-lime font-display font-bold text-lg flex items-center justify-center shrink-0">
                  {avatarInitial || <User className="h-5 w-5" aria-hidden="true" />}
                </div>
                <div className="min-w-0">
                  <p className="text-base font-display font-bold text-white truncate">
                    {resolvedName}
                  </p>
                  <p className="text-xs text-[#9BA1AE] truncate">
                    {cloud.user
                      ? `Google / Supabase activo (${cloud.user.email})`
                      : 'Modo Local-First · Mis datos en este dispositivo'}
                  </p>
                </div>
              </div>
              <Link
                to="/perfil/preferencias"
                className="inline-flex items-center rounded-full bg-white/10 hover:bg-white/20 px-3.5 py-1.5 text-xs font-semibold text-[#C4F82A] transition-executive shrink-0"
              >
                Editar
              </Link>
            </HeroCard>

            {/* Grilla 2x2 de administración rápida con pastel badges y contadores en vivo */}
            <section aria-label="Administración rápida" className="grid grid-cols-2 gap-3">
              <Link
                to="/perfil/categorias"
                className="pastel-lavender rounded-[22px] p-4 shadow-2xs hover:brightness-[0.98] transition-executive space-y-2.5"
              >
                <IconBadge variant="circle-white" size="md" icon={Tag} />
                <div>
                  <p className="text-sm font-display font-bold text-[#111315] pastel-tile-text">
                    Categorías
                  </p>
                  <p className="text-xs text-[#111315]/75 pastel-tile-subtext font-mono-tabular">
                    {activeCategories.length} activas
                  </p>
                </div>
              </Link>

              <Link
                to="/perfil/medios-pago"
                className="pastel-aqua rounded-[22px] p-4 shadow-2xs hover:brightness-[0.98] transition-executive space-y-2.5"
              >
                <IconBadge variant="circle-white" size="md" icon={CreditCard} />
                <div>
                  <p className="text-sm font-display font-bold text-[#111315] pastel-tile-text">
                    Medios de pago
                  </p>
                  <p className="text-xs text-[#111315]/75 pastel-tile-subtext font-mono-tabular">
                    {activeAccounts.length} medios
                  </p>
                </div>
              </Link>

              <Link
                to="/perfil/recurrentes"
                className="pastel-peach rounded-[22px] p-4 shadow-2xs hover:brightness-[0.98] transition-executive space-y-2.5"
              >
                <IconBadge variant="circle-white" size="md" icon={Repeat} />
                <div>
                  <p className="text-sm font-display font-bold text-[#111315] pastel-tile-text">
                    Recurrentes
                  </p>
                  <p className="text-xs text-[#111315]/75 pastel-tile-subtext font-mono-tabular">
                    {activeTemplates.length}{' '}
                    {activeTemplates.length === 1 ? 'fijo' : 'fijos'}
                  </p>
                </div>
              </Link>

              <Link
                to="/perfil/grupos"
                className="pastel-mint rounded-[22px] p-4 shadow-2xs hover:brightness-[0.98] transition-executive space-y-2.5"
              >
                <IconBadge variant="circle-white" size="md" icon={FolderKanban} />
                <div>
                  <p className="text-sm font-display font-bold text-[#111315] pastel-tile-text">
                    Grupos de gastos
                  </p>
                  <p className="text-xs text-[#111315]/75 pastel-tile-subtext font-mono-tabular">
                    {activeGroups.length} grupos
                  </p>
                </div>
              </Link>
            </section>

            {/* Organización y Reglas */}
            <section aria-label="Organización y reglas" className="space-y-2">
              <h3 className="text-xs font-semibold uppercase tracking-wider text-[#64748B] px-1">
                Organización y reglas
              </h3>
              <Card className="p-0 overflow-hidden divide-y divide-slate-100">
                <Link
                  to="/perfil/preferencias"
                  className="flex items-center justify-between gap-3 px-4 min-h-14 hover:bg-slate-50 transition-executive"
                >
                  <span className="flex items-center gap-3 min-w-0">
                    <SlidersHorizontal
                      className="h-4 w-4 text-[#0E6F55] shrink-0"
                      aria-hidden="true"
                    />
                    <span>
                      <span className="text-sm font-semibold text-[#0F172A] block">
                        Preferencias
                      </span>
                      <span className="text-xs text-[#64748B]">
                        Inicio:{' '}
                        {HOME_DISPLAY_LABELS[settings.homeDisplayMode ?? 'both']} ·
                        Corte día {settings.monthStartDay ?? 1}
                      </span>
                    </span>
                  </span>
                  <ChevronRight className="h-4 w-4 text-[#64748B]" aria-hidden="true" />
                </Link>

                <Link
                  to="/perfil/etiquetas"
                  className="flex items-center justify-between gap-3 px-4 min-h-14 hover:bg-slate-50 transition-executive"
                >
                  <span className="flex items-center gap-3 min-w-0">
                    <Hash className="h-4 w-4 text-[#0E6F55] shrink-0" aria-hidden="true" />
                    <span>
                      <span className="text-sm font-semibold text-[#0F172A] block">
                        Etiquetas #
                      </span>
                      <span className="text-xs text-[#64748B]">
                        {tagsList.length} etiquetas registradas
                      </span>
                    </span>
                  </span>
                  <ChevronRight className="h-4 w-4 text-[#64748B]" aria-hidden="true" />
                </Link>

                <Link
                  to="/perfil/bolsas"
                  className="flex items-center justify-between gap-3 px-4 min-h-14 hover:bg-slate-50 transition-executive"
                >
                  <span className="flex items-center gap-3 min-w-0">
                    <Wallet className="h-4 w-4 text-[#0E6F55] shrink-0" aria-hidden="true" />
                    <span>
                      <span className="text-sm font-semibold text-[#0F172A] block">
                        Bolsas de ingreso
                      </span>
                      <span className="text-xs text-[#64748B]">
                        {activePockets.length} bolsas activas
                      </span>
                    </span>
                  </span>
                  <ChevronRight className="h-4 w-4 text-[#64748B]" aria-hidden="true" />
                </Link>

                <Link
                  to="/perfil/presupuestos"
                  className="flex items-center justify-between gap-3 px-4 min-h-14 hover:bg-slate-50 transition-executive"
                >
                  <span className="flex items-center gap-3 min-w-0">
                    <Target className="h-4 w-4 text-[#0E6F55] shrink-0" aria-hidden="true" />
                    <span>
                      <span className="text-sm font-semibold text-[#0F172A] block">
                        Presupuestos
                      </span>
                      <span className="text-xs text-[#64748B]">
                        {budgetEvaluations.length} activos
                      </span>
                    </span>
                  </span>
                  <ChevronRight className="h-4 w-4 text-[#64748B]" aria-hidden="true" />
                </Link>
              </Card>
            </section>

            {/* Personalización: Moneda y Apariencia */}
            <section aria-label="Personalización" className="space-y-2">
              <h3 className="text-xs font-semibold uppercase tracking-wider text-[#64748B] px-1">
                Personalización
              </h3>
              <Card className="space-y-4">
                <div className="flex items-center justify-between gap-3">
                  <span className="text-sm font-semibold text-[#0F172A]">
                    Moneda
                  </span>
                  <select
                    aria-label="Moneda base"
                    value={settings.baseCurrency}
                    onChange={(e) =>
                      void handleChangeCurrency(e.target.value as CurrencyCode)
                    }
                    className="min-h-10 rounded-xl border border-slate-300 bg-[#F8FAFC] px-3 text-sm font-semibold text-[#0F172A]"
                  >
                    {CURRENCIES.map((code) => (
                      <option key={code} value={code}>
                        {code}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="space-y-1.5">
                  <span className="text-sm font-semibold text-[#0F172A] block">
                    Apariencia
                  </span>
                  <SegmentedControl
                    label="Apariencia de la interfaz"
                    value={settings.themeMode ?? 'light'}
                    options={THEME_OPTIONS}
                    onChange={(val) => void handleChangeTheme(val)}
                  />
                </div>
              </Card>
            </section>

            {/* Integraciones y Datos */}
            <section aria-label="Integraciones y datos" className="space-y-2">
              <h3 className="text-xs font-semibold uppercase tracking-wider text-[#64748B] px-1">
                Integraciones y datos
              </h3>
              <Card className="p-0 overflow-hidden">
                <Link
                  to="/perfil/datos"
                  className="flex items-center justify-between gap-3 px-4 min-h-14 hover:bg-slate-50 transition-executive"
                >
                  <span className="flex items-center gap-3 min-w-0">
                    <Cloud className="h-4 w-4 text-[#0E6F55] shrink-0" aria-hidden="true" />
                    <span>
                      <span className="text-sm font-semibold text-[#0F172A] block">
                        Nube, Google Sheets, OCR y Respaldos
                      </span>
                      <span className="text-xs text-[#64748B]">
                        Exportar CSV/JSON · Restaurar respaldo · Conectar cuentas
                      </span>
                    </span>
                  </span>
                  <ChevronRight className="h-4 w-4 text-[#64748B]" aria-hidden="true" />
                </Link>
              </Card>
            </section>

            {/* Seguridad y Cuenta */}
            <section aria-label="Seguridad y cuenta" className="space-y-2">
              <h3 className="text-xs font-semibold uppercase tracking-wider text-[#64748B] px-1">
                Seguridad y cuenta
              </h3>
              <Card className="space-y-3">
                <label className="flex items-center justify-between gap-3 cursor-pointer">
                  <span className="flex items-center gap-2.5">
                    <Bell className="h-4 w-4 text-[#0E6F55]" aria-hidden="true" />
                    <span className="text-sm font-semibold text-[#0F172A]">
                      Recordatorios locales
                    </span>
                  </span>
                  <input
                    type="checkbox"
                    checked={Boolean(settings.remindersEnabled)}
                    onChange={(e) =>
                      void handleToggleReminders(e.target.checked)
                    }
                    className="h-4 w-4 accent-[#0E6F55]"
                  />
                </label>

                {cloud.user ? (
                  <div className="pt-2 border-t border-slate-100">
                    <Button
                      variant="secondary"
                      size="md"
                      fullWidth
                      onClick={() => void cloud.signOut()}
                      className="text-[#DC2626]"
                    >
                      <LogOut className="h-4 w-4" aria-hidden="true" />
                      <span>Cerrar sesión</span>
                    </Button>
                  </div>
                ) : null}
              </Card>

              <p className="text-center text-[11px] text-[#64748B]">
                Control de Finanzas · v3.0
              </p>
            </section>
          </div>
        ) : null}

        {/* SUB-VISTA: Categorías en grilla 3 cols */}
        {activeSection === 'categorias' ? (
          <CategoryGridSection
            activeCategories={activeCategories}
            archivedCategories={archivedCategories}
            isLoading={loadingCategories}
            onCreateCategory={() => {
              setEditingCategory(null);
              setCategorySheetOpen(true);
            }}
            onEditCategory={(cat) => {
              setEditingCategory(cat);
              setCategorySheetOpen(true);
            }}
            onRestoreCategory={(id) => void handleRestoreCategory(id)}
          />
        ) : null}

        {/* SUB-VISTA: Medios de pago */}
        {activeSection === 'medios-pago' ? (
          <PaymentAccountsSection
            onFeedback={notifySuccess}
            onError={notifyErrorMessage}
          />
        ) : null}

        {/* SUB-VISTA: Bolsas de ingreso */}
        {activeSection === 'bolsas' ? (
          <IncomePocketsSection
            onFeedback={notifySuccess}
            onError={notifyErrorMessage}
          />
        ) : null}

        {/* SUB-VISTA: Preferencias */}
        {activeSection === 'preferencias' ? (
          <PreferencesSection
            settings={settings}
            activeGroups={activeGroups}
            onFeedback={notifySuccess}
            onError={notifyErrorMessage}
          />
        ) : null}

        {/* SUB-VISTA: Etiquetas */}
        {activeSection === 'etiquetas' ? (
          <TagsSection
            onFeedback={notifySuccess}
            onError={notifyErrorMessage}
          />
        ) : null}

        {/* SUB-VISTA: Grupos */}
        {activeSection === 'grupos' ? (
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
                          onClick={() => void handleRestoreGroup(group.id)}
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
        ) : null}

        {/* SUB-VISTA: Presupuestos */}
        {activeSection === 'presupuestos' ? (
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
                  Crea topes por grupo o por categoría para recibir alertas
                  visuales.
                </p>
              </Card>
            ) : (
              <Card className="p-3.5">
                <GroupBudgetBars
                  evaluations={budgetEvaluations}
                  groupsById={new Map(activeGroups.map((g) => [g.id, g]))}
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
        ) : null}

        {/* SUB-VISTA: Recurrentes */}
        {activeSection === 'recurrentes' ? (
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
                  Sin movimientos fijos programados
                </p>
                <p className="text-xs text-[#64748B]">
                  Crea plantillas para arriendo, internet, suscripciones o
                  sueldo.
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
        ) : null}

        {/* SUB-VISTA: Integraciones y Datos */}
        {activeSection === 'datos' ? (
          <div className="space-y-3">
            {/* Sincronización en la Nube (Supabase) */}
            <Card className="space-y-4 border-emerald-200/80">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <Cloud className="h-4 w-4 text-[#0E6F55]" aria-hidden="true" />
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
                  <Button
                    variant="primary"
                    size="lg"
                    fullWidth
                    disabled={authBusy}
                    onClick={() => void handleCloudGoogleSignIn()}
                  >
                    {authBusy ? 'Conectando con Google…' : 'Continuar con Google'}
                  </Button>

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
                          Iniciar sesión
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
                </div>
              ) : null}
            </Card>

            {/* Motor OCR Dual */}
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
                  <div className="flex items-end gap-2">
                    <div className="flex-1">
                      <TextField
                        label="API Key de Gemini"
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

                  <TextField
                    label="URL de proxy serverless (opcional)"
                    placeholder="https://tu-proxy.workers.dev/ocr"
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
                    className="text-[#DC2626]"
                  >
                    <Trash2 className="h-4 w-4" aria-hidden="true" />
                    <span>Eliminar API Key</span>
                  </Button>
                ) : null}
              </div>
            </Card>

            {/* Conexión Google Sheets */}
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
                  <strong>Sincronizar estados y pagos hacia el Sheet</strong>
                </span>
              </label>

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

            {/* Exportación CSV */}
            <Card className="space-y-3">
              <h3 className="text-sm font-semibold text-[#0F172A]">
                Exportar a CSV (Excel)
              </h3>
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

            {/* Respaldo y Restauración JSON */}
            <Card className="space-y-3">
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-sm font-semibold text-[#0F172A]">
                  Respaldo y Restauración JSON
                </h3>
                <StatusBadge tone="success" label="Portabilidad local" />
              </div>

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
                <label className="inline-flex items-center gap-2 min-h-11 md:min-h-9 px-3 rounded-2xl bg-white border border-slate-300 text-xs font-medium text-[#0F172A] hover:bg-slate-50 cursor-pointer">
                  <Upload className="h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>Importar respaldo JSON</span>
                  <input
                    type="file"
                    accept="application/json,.json"
                    aria-label="Seleccionar archivo JSON de respaldo"
                    onChange={(e) => void handleSelectRestoreFile(e)}
                    className="sr-only"
                  />
                </label>
              </div>
            </Card>
          </div>
        ) : null}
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
