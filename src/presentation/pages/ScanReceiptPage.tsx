import {
  useEffect,
  useMemo,
  useRef,
  useState,
  type ChangeEvent,
} from 'react';
import {
  AlertCircle,
  AlertTriangle,
  Camera,
  Check,
  CheckCircle2,
  Maximize2,
  RefreshCw,
  Upload,
} from 'lucide-react';
import { Link } from 'react-router-dom';
import { DomainValidationError } from '../../application/errors';
import { DuplicateExpenseError } from '../../application/expenses/errors';
import { createExpense } from '../../application/expenses/expense-service';
import { useDatabase } from '../../app/database-context';
import type { Category } from '../../domain/models/category';
import type { PaymentMethod } from '../../domain/models/common';
import type { Expense, ExpenseItemLine } from '../../domain/models/expense';
import type { ExpenseGroup } from '../../domain/models/group';
import type {
  FieldConfidence,
  ReceiptExtractionResult,
} from '../../domain/models/receipt';
import type { CompressedImage } from '../../domain/ports/media';
import {
  formatMoney,
  minorToMaskedInput,
  parseMoneyInput,
} from '../../domain/services/money';
import { todayYmd } from '../../domain/services/period';
import { validateAllocations } from '../../domain/services/split-validator';
import {
  parseSplitRows,
  seedSplitRows,
  SplitEditor,
  type SplitDraftRow,
} from '../components/expenses/SplitEditor';
import { AppShell } from '../components/layout/AppShell';
import { LiveCameraSheet } from '../components/receipts/LiveCameraSheet';
import { Button } from '../components/ui/Button';
import { Card, PaperCard } from '../components/ui/Card';
import { MoneyInput } from '../components/ui/MoneyInput';
import { getIcon } from '../components/ui/icon-registry';
import { Sheet } from '../components/ui/Sheet';
import { StatusBadge } from '../components/ui/StatusBadge';
import { TextField } from '../components/ui/TextField';
import { useCategories } from '../hooks/useCategories';
import { useGroups } from '../hooks/useGroups';
import { useIncomePockets } from '../hooks/useIncomePockets';
import { useOrders } from '../hooks/useOrders';
import { useSettings } from '../hooks/useSettings';
import { PAYMENT_METHOD_OPTIONS } from '../labels';
import { useFilterStore } from '../state/filter-store';

const STEPS = [
  '1. Capturar Foto',
  '2. Revisar Datos',
  '3. Clasificar y Guardar',
];

function isCategoryCompatible(
  category: Category,
  group: ExpenseGroup | undefined,
): boolean {
  if (!group || group.groupKind === 'event') return true;
  if (group.groupKind === 'personal') {
    return category.scope === 'personal' || category.scope === 'both';
  }
  return category.scope === 'business' || category.scope === 'both';
}

function confidenceBadge(confidence?: FieldConfidence) {
  if (confidence === 'high') {
    return <StatusBadge tone="success" label="Verificado" />;
  }
  return <StatusBadge tone="warning" label="Revisar" />;
}

export function ScanReceiptPage() {
  const { repos, services } = useDatabase();
  const { settings } = useSettings();
  const { activeGroups } = useGroups();
  const { activeCategories } = useCategories();
  const { activePockets, balanceReport } = useIncomePockets();
  const { orders } = useOrders();
  const { groupId: filterGroupId, buildQueryString } = useFilterStore();

  const today = useMemo(() => todayYmd(), []);
  const scanTokenRef = useRef(0);
  const pendingCompressedRef = useRef<CompressedImage | null>(null);
  const appliedCategoryForRef = useRef<ReceiptExtractionResult | null>(null);
  const [liveCameraOpen, setLiveCameraOpen] = useState(false);

  const [step, setStep] = useState<1 | 2 | 3>(1);
  const [processingStatus, setProcessingStatus] = useState<string | null>(null);
  const [compressed, setCompressed] = useState<CompressedImage | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [extraction, setExtraction] = useState<ReceiptExtractionResult | null>(
    null,
  );
  const [zoomOpen, setZoomOpen] = useState(false);

  // Campos editables Paso 2 y Paso 3
  const [amountText, setAmountText] = useState('');
  const [merchant, setMerchant] = useState('');
  const [occurredOn, setOccurredOn] = useState(today);
  const [taxText, setTaxText] = useState('');
  const [items, setItems] = useState<ExpenseItemLine[]>([]);

  const [groupId, setGroupId] = useState('');
  const [categoryId, setCategoryId] = useState('');
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('cash');
  const [incomePocketId, setIncomePocketId] = useState('');
  const [note, setNote] = useState('');
  const [linkedOrderId, setLinkedOrderId] = useState('');
  const [splitMode, setSplitMode] = useState(false);
  const [splitRows, setSplitRows] = useState<SplitDraftRow[]>([]);

  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [duplicateMatches, setDuplicateMatches] = useState<Expense[] | null>(
    null,
  );
  const [saving, setSaving] = useState(false);
  const [savedExpense, setSavedExpense] = useState<Expense | null>(null);

  useEffect(() => {
    if (!compressed?.blob || typeof URL.createObjectURL !== 'function') {
      setPreviewUrl(null);
      return;
    }
    const url = URL.createObjectURL(compressed.blob);
    setPreviewUrl(url);
    return () => {
      if (typeof URL.revokeObjectURL === 'function') {
        URL.revokeObjectURL(url);
      }
    };
  }, [compressed]);

  useEffect(() => {
    if (groupId || activeGroups.length === 0) return;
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
  }, [groupId, activeGroups, filterGroupId, settings.defaultGroupId]);

  const selectedGroup = useMemo(
    () => activeGroups.find((g) => g.id === groupId),
    [activeGroups, groupId],
  );

  useEffect(() => {
    if (
      !extraction ||
      appliedCategoryForRef.current === extraction ||
      activeCategories.length === 0 ||
      activeGroups.length === 0
    ) {
      return;
    }

    const suggestedSlug = extraction.suggestedCategorySlug?.value;
    if (!suggestedSlug) {
      appliedCategoryForRef.current = extraction;
      return;
    }

    const matched = activeCategories.find((c) => c.slug === suggestedSlug);
    if (!matched) {
      appliedCategoryForRef.current = extraction;
      return;
    }

    if (selectedGroup && isCategoryCompatible(matched, selectedGroup)) {
      setCategoryId(matched.id);
      appliedCategoryForRef.current = extraction;
      return;
    }

    if (filterGroupId === 'all') {
      const preferredKind =
        matched.scope === 'personal'
          ? 'personal'
          : matched.scope === 'business'
            ? 'business'
            : undefined;
      const compatibleGroup =
        (preferredKind
          ? activeGroups.find(
              (g) =>
                g.groupKind === preferredKind &&
                isCategoryCompatible(matched, g),
            )
          : undefined) ??
        activeGroups.find(
          (g) => g.isDefault && isCategoryCompatible(matched, g),
        ) ??
        activeGroups.find((g) => isCategoryCompatible(matched, g));
      if (compatibleGroup) {
        setGroupId(compatibleGroup.id);
        setCategoryId(matched.id);
        appliedCategoryForRef.current = extraction;
      }
    } else if (!selectedGroup) {
      setCategoryId(matched.id);
      appliedCategoryForRef.current = extraction;
    }
  }, [extraction, activeCategories, activeGroups, selectedGroup, filterGroupId]);

  const compatibleCategories = useMemo(
    () => activeCategories.filter((cat) => isCategoryCompatible(cat, selectedGroup)),
    [activeCategories, selectedGroup],
  );

  const parsedAmountMinor = useMemo(
    () => parseMoneyInput(amountText, settings.baseCurrency) ?? 0,
    [amountText, settings.baseCurrency],
  );

  const parsedTaxMinor = useMemo(() => {
    if (!taxText.trim()) return undefined;
    return parseMoneyInput(taxText, settings.baseCurrency) ?? undefined;
  }, [taxText, settings.baseCurrency]);

  async function processFile(file: File) {
    const token = ++scanTokenRef.current;
    pendingCompressedRef.current = null;
    setFormError(null);
    setFieldErrors({});
    setDuplicateMatches(null);
    setProcessingStatus('Comprimiendo imagen (≤ 350 KB)…');

    try {
      const compressedImg = await services.compressor.compress(file, {
        maxDimension: 1800,
        maxBytes: 350 * 1024,
      });
      if (scanTokenRef.current !== token) return;

      pendingCompressedRef.current = compressedImg;
      setCompressed(compressedImg);

      const extractor = services.extractorFactory(settings);
      setProcessingStatus(
        extractor.engine === 'gemini'
          ? 'Leyendo factura con Gemini Vision…'
          : extractor.engine === 'tesseract'
            ? 'Leyendo factura con OCR local…'
            : 'Preparando imagen para captura manual…',
      );

      let outcomeExtraction: ReceiptExtractionResult;
      try {
        outcomeExtraction = await extractor.extract(
          compressedImg.blob,
          activeCategories.map((c) => ({
            slug: c.slug,
            name: c.name,
          })),
          settings.baseCurrency,
        );
      } catch {
        outcomeExtraction = {
          engine: 'manual_fallback',
          overallConfidence: 'low',
          items: [],
          errorMessage:
            'No pudimos leer automáticamente la factura. Tu foto quedó guardada para completarla manualmente.',
        };
      }

      if (scanTokenRef.current !== token) return;

      setExtraction(outcomeExtraction);

      setAmountText(
        outcomeExtraction.totalAmountMinor
          ? minorToMaskedInput(
              outcomeExtraction.totalAmountMinor.value,
              settings.baseCurrency,
            )
          : '',
      );
      setMerchant(outcomeExtraction.merchant?.value ?? '');
      setOccurredOn(outcomeExtraction.occurredOn?.value ?? today);
      setTaxText(
        outcomeExtraction.taxAmountMinor
          ? minorToMaskedInput(
              outcomeExtraction.taxAmountMinor.value,
              settings.baseCurrency,
            )
          : '',
      );
      setPaymentMethod(outcomeExtraction.paymentMethod?.value ?? 'cash');
      setItems(outcomeExtraction.items ?? []);

      setStep(2);
    } catch (error) {
      if (scanTokenRef.current !== token) return;
      setFormError(
        error instanceof Error
          ? error.message
          : 'No pudimos procesar esa imagen. Intenta con otra foto.',
      );
    } finally {
      if (scanTokenRef.current === token) {
        setProcessingStatus(null);
      }
    }
  }

  function handleSkipOcr() {
    scanTokenRef.current += 1;
    const ready = pendingCompressedRef.current ?? compressed;
    if (ready) {
      setCompressed(ready);
      setExtraction({
        engine: 'manual_fallback',
        overallConfidence: 'low',
        items: [],
        errorMessage:
          'Lectura automática omitida. Completa los datos usando tu foto como referencia.',
      });
      setOccurredOn(today);
      setStep(2);
    }
    setProcessingStatus(null);
  }

  async function handleFileChange(event: ChangeEvent<HTMLInputElement>) {
    const input = event.currentTarget;
    const file = input.files?.[0];
    if (!file) return;
    try {
      await processFile(file);
    } finally {
      input.value = '';
    }
  }

  function handleContinueToStep3() {
    const nextErrors: Record<string, string> = {};
    if (parsedAmountMinor <= 0) {
      nextErrors.amountMinor = 'Escribe un monto mayor que cero.';
    }
    if (merchant.trim().length < 2) {
      nextErrors.merchant = 'Escribe el nombre del comercio o emisor.';
    }
    if (!/^\d{4}-\d{2}-\d{2}$/.test(occurredOn) || occurredOn > today) {
      nextErrors.occurredOn = 'Usa una fecha válida (no futura).';
    }

    if (Object.keys(nextErrors).length > 0) {
      setFieldErrors(nextErrors);
      setFormError('Revisa los campos marcados antes de continuar.');
      return;
    }

    setFieldErrors({});
    setFormError(null);
    setStep(3);
  }

  async function handleSave(allowDuplicate = false) {
    if (!compressed) return;
    setSaving(true);
    setFieldErrors({});
    setFormError(null);
    if (!allowDuplicate) {
      setDuplicateMatches(null);
    }

    const ocrEngine =
      extraction?.engine === 'gemini'
        ? 'gemini'
        : extraction?.engine === 'tesseract'
          ? 'tesseract'
          : 'none';

    const source =
      extraction?.engine === 'gemini'
        ? 'ocr_gemini'
        : extraction?.engine === 'tesseract'
          ? 'ocr_tesseract'
          : 'manual';

    try {
      const parsedSplitRows = parseSplitRows(splitRows, settings.baseCurrency);
      const created = await createExpense(
        repos,
        {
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
          taxAmountMinor: parsedTaxMinor,
          allocations: splitMode
            ? parsedSplitRows.map((line) => ({
                ...line,
                orderId: linkedOrderId || undefined,
              }))
            : undefined,
        },
        {
          allowDuplicate,
          today,
          source,
          items,
          receipt: {
            compressed,
            rawOcrText: extraction?.rawText,
            ocrEngine,
          },
        },
      );
      setSavedExpense(created);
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
      setFormError('No pudimos guardar el gasto con la factura.');
    } finally {
      setSaving(false);
    }
  }

  function handleResetFlow() {
    setStep(1);
    setCompressed(null);
    setExtraction(null);
    appliedCategoryForRef.current = null;
    setAmountText('');
    setMerchant('');
    setOccurredOn(today);
    setTaxText('');
    setItems([]);
    setCategoryId('');
    setPaymentMethod('cash');
    setNote('');
    setSplitMode(false);
    setSplitRows([]);
    setFieldErrors({});
    setFormError(null);
    setDuplicateMatches(null);
    setSavedExpense(null);
  }

  const query = buildQueryString();

  if (savedExpense) {
    return (
      <AppShell
        title="Registrar desde Factura"
        subtitle="Comprobante guardado en el dispositivo"
        backTo="/"
        backLabel="Inicio"
      >
        <Card className="py-8 px-5 text-center space-y-5">
          <div className="mx-auto h-14 w-14 rounded-2xl bg-[#ECFDF3] text-[#16A34A] flex items-center justify-center">
            <CheckCircle2 className="h-8 w-8" aria-hidden="true" />
          </div>
          <div className="space-y-1">
            <h3 className="text-lg font-bold text-[#111315]">
              Gasto guardado con factura
            </h3>
            <p className="text-2xl font-bold font-mono-tabular text-[#111315]">
              {formatMoney(savedExpense.totalAmountMinor, savedExpense.currency)}
            </p>
            <p className="text-sm text-[#525866]">{savedExpense.merchant}</p>
          </div>

          <div className="space-y-2.5 pt-2">
            <Button
              variant="primary"
              size="lg"
              fullWidth
              onClick={handleResetFlow}
            >
              Escanear otra factura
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
      title="Registrar desde Factura"
      subtitle="Extracción asistida con validación antes de guardar"
      backTo="/"
      backLabel="Inicio"
    >
      <div className="space-y-4 pb-8">
        {/* Stepper Secuencial Guiado (P4) */}
        <ol className="grid grid-cols-3 gap-2" aria-label="Pasos de escaneo">
          {STEPS.map((label, index) => {
            const current = index + 1 === step;
            const completed = index + 1 < step;
            return (
              <li
                key={label}
                className={[
                  'rounded-2xl px-2.5 py-2 text-center text-xs font-medium border transition-executive',
                  current
                    ? 'bg-[#141517] border-[#141517] text-[#C4F82A] font-semibold shadow-xs'
                    : completed
                      ? 'bg-[#ECFDF3] border-emerald-200 text-[#15803D]'
                      : 'bg-white border-[#E6E8EC] text-[#868C98]',
                ].join(' ')}
              >
                {label}
              </li>
            );
          })}
        </ol>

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

        {/* PASO 1: CAPTURAR FOTO */}
        {step === 1 ? (
          <Card className="space-y-4">
            <p className="text-sm text-[#525866]">
              Captura una foto de tu factura o selecciónala de la galería. Se
              comprimirá localmente (≤ 350 KB) antes de extraer comercio, fecha y
              total.
            </p>

            {processingStatus ? (
              <div
                role="status"
                className="rounded-2xl border border-[#E6E8EC] bg-[#F4F5F7] p-4 text-center space-y-3"
              >
                <RefreshCw
                  className="h-6 w-6 text-[#111315] animate-spin mx-auto"
                  aria-hidden="true"
                />
                <p className="text-sm font-semibold text-[#111315]">
                  {processingStatus}
                </p>
                {compressed ? (
                  <Button
                    variant="secondary"
                    size="md"
                    onClick={handleSkipOcr}
                  >
                    Omitir lectura y llenar manualmente
                  </Button>
                ) : null}
              </div>
            ) : (
              <div className="space-y-2.5">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className="relative overflow-hidden inline-flex items-center justify-center gap-2 min-h-12 w-full px-5 text-base rounded-full bg-[#C4F82A] text-[#111315] text-on-lime hover:bg-[#B4EC15] font-semibold shadow-sm transition-executive select-none focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-[#141517]">
                    <input
                      type="file"
                      accept="image/*"
                      capture="environment"
                      aria-label="Capturar foto con cámara"
                      onChange={handleFileChange}
                      className="absolute inset-0 z-10 h-full w-full cursor-pointer opacity-0"
                    />
                    <Camera
                      className="h-5 w-5 pointer-events-none"
                      aria-hidden="true"
                    />
                    <span className="pointer-events-none">Tomar Foto</span>
                  </div>

                  <div className="relative overflow-hidden inline-flex items-center justify-center gap-2 min-h-12 w-full px-5 text-base rounded-full bg-white text-[#111315] border border-[#E6E8EC] hover:bg-[#F4F5F7] font-medium shadow-2xs transition-executive select-none focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-[#141517]">
                    <input
                      type="file"
                      accept="image/*"
                      aria-label="Seleccionar imagen de galería"
                      onChange={handleFileChange}
                      className="absolute inset-0 z-10 h-full w-full cursor-pointer opacity-0"
                    />
                    <Upload
                      className="h-5 w-5 pointer-events-none"
                      aria-hidden="true"
                    />
                    <span className="pointer-events-none">Elegir de Galería</span>
                  </div>
                </div>

                <Button
                  variant="ghost"
                  size="md"
                  fullWidth
                  onClick={() => setLiveCameraOpen(true)}
                >
                  <Camera className="h-4 w-4" aria-hidden="true" />
                  <span>Usar cámara integrada (alternativa)</span>
                </Button>

                <div className="rounded-2xl border border-[#E6E8EC] bg-[#F4F5F7] p-3 space-y-1.5">
                  <label
                    htmlFor="scan-native-fallback"
                    className="block text-xs font-medium text-[#525866]"
                  >
                    Selector directo (respaldo si tu celular no abre los botones de arriba)
                  </label>
                  <input
                    id="scan-native-fallback"
                    type="file"
                    accept="image/*"
                    aria-label="Selector directo de imagen de factura"
                    onChange={handleFileChange}
                    className="block w-full text-xs text-[#525866] file:mr-3 file:min-h-11 file:rounded-full file:border file:border-[#E6E8EC] file:bg-white file:px-4 file:py-2 file:text-sm file:font-medium file:text-[#111315] file:shadow-2xs file:cursor-pointer hover:file:bg-[#F4F5F7]"
                  />
                </div>
              </div>
            )}
          </Card>
        ) : null}

        {/* PASO 2: REVISAR DATOS VS FOTO */}
        {step === 2 ? (
          <div className="space-y-4">
            {extraction?.errorMessage ||
            extraction?.engine === 'manual_fallback' ? (
              <div
                role="status"
                className="flex items-start gap-2.5 rounded-2xl border border-amber-300 bg-amber-50 p-3.5 text-xs text-amber-900"
              >
                <AlertTriangle
                  className="h-4 w-4 text-[#D97706] shrink-0 mt-0.5"
                  aria-hidden="true"
                />
                <span>
                  {extraction.errorMessage ??
                    'Completa los datos usando tu foto como referencia.'}
                </span>
              </div>
            ) : null}

            {/* Comparativa escaneable: Foto de factura */}
            <Card className="space-y-3">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <h3 className="text-sm font-semibold text-[#111315]">
                    Factura adjunta
                  </h3>
                  {compressed ? (
                    <p className="text-xs text-[#868C98] font-mono-tabular">
                      {Math.round(compressed.sizeBytes / 1024)} KB ·{' '}
                      {compressed.width}×{compressed.height}
                    </p>
                  ) : null}
                </div>
                <div className="flex gap-2">
                  {previewUrl ? (
                    <Button
                      variant="secondary"
                      size="md"
                      onClick={() => setZoomOpen(true)}
                    >
                      <Maximize2 className="h-4 w-4" aria-hidden="true" />
                      <span>Ampliar factura</span>
                    </Button>
                  ) : null}
                </div>
              </div>

              {previewUrl ? (
                <img
                  src={previewUrl}
                  alt="Vista previa de la factura"
                  className="w-full max-h-48 object-contain rounded-2xl bg-[#F4F5F7] border border-[#E6E8EC]"
                />
              ) : null}
            </Card>

            {/* Campos extraídos editables */}
            <Card className="space-y-4">
              <div className="space-y-1.5">
                <div className="flex items-center justify-between gap-2">
                  <label
                    htmlFor="scan-amount"
                    className="text-xs font-medium text-[#525866]"
                  >
                    Monto Total ({settings.baseCurrency})
                  </label>
                  {confidenceBadge(extraction?.totalAmountMinor?.confidence)}
                </div>
                <MoneyInput
                  id="scan-amount"
                  currency={settings.baseCurrency}
                  variant="hero"
                  value={amountText}
                  onValueChange={setAmountText}
                  error={fieldErrors.amountMinor}
                />
                <div className="flex items-center justify-end text-xs">
                  <span className="font-mono-tabular font-semibold text-[#111315]">
                    = {formatMoney(parsedAmountMinor, settings.baseCurrency)}
                  </span>
                </div>
              </div>

              <div className="space-y-1.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-medium text-[#525866]">
                    Comercio / Emisor
                  </span>
                  {confidenceBadge(extraction?.merchant?.confidence)}
                </div>
                <TextField
                  label="Nombre del comercio"
                  value={merchant}
                  onChange={(e) => setMerchant(e.target.value)}
                  error={fieldErrors.merchant}
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-medium text-[#525866]">
                      Fecha de compra
                    </span>
                    {confidenceBadge(extraction?.occurredOn?.confidence)}
                  </div>
                  <TextField
                    label="Fecha"
                    type="date"
                    max={today}
                    value={occurredOn}
                    onChange={(e) => setOccurredOn(e.target.value)}
                    error={fieldErrors.occurredOn}
                  />
                </div>

                <div className="space-y-1.5">
                  {extraction?.taxAmountMinor ? (
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-medium text-[#525866]">
                        Impuesto / IVA ({settings.baseCurrency}) (opcional)
                      </span>
                      {confidenceBadge(extraction.taxAmountMinor.confidence)}
                    </div>
                  ) : null}
                  <MoneyInput
                    label={
                      extraction?.taxAmountMinor
                        ? undefined
                        : `Impuesto / IVA (${settings.baseCurrency}) (opcional)`
                    }
                    aria-label={`Impuesto / IVA (${settings.baseCurrency}) (opcional)`}
                    currency={settings.baseCurrency}
                    value={taxText}
                    onValueChange={setTaxText}
                  />
                </div>
              </div>
            </Card>

            {items.length > 0 ? (
              <PaperCard className="space-y-2">
                <p className="text-xs font-semibold uppercase tracking-wider text-[#868C98]">
                  Ítems detectados ({items.length})
                </p>
                <ul className="divide-y divide-[#E6E8EC] text-xs">
                  {items.map((item, idx) => (
                    <li
                      key={`${item.description}-${idx}`}
                      className="py-1.5 flex items-center justify-between gap-2"
                    >
                      <span className="text-[#111315] truncate">
                        {item.description}
                      </span>
                      <span className="font-mono-tabular font-semibold text-[#111315] shrink-0">
                        {formatMoney(
                          item.totalPriceMinor,
                          settings.baseCurrency,
                        )}
                      </span>
                    </li>
                  ))}
                </ul>
              </PaperCard>
            ) : null}

            <div className="flex flex-col sm:flex-row gap-2.5">
              <Button
                variant="primary"
                size="lg"
                fullWidth
                onClick={handleContinueToStep3}
              >
                Continuar a clasificar
              </Button>
              <Button
                variant="secondary"
                size="md"
                onClick={() => setStep(1)}
              >
                Cambiar foto
              </Button>
            </div>
          </div>
        ) : null}

        {/* PASO 3: CLASIFICAR Y GUARDAR */}
        {step === 3 ? (
          <div className="space-y-4">
            <Card className="flex items-center justify-between gap-3">
              <div className="min-w-0">
                <p className="text-sm font-semibold text-[#111315] truncate">
                  {merchant}
                </p>
                <p className="text-xs text-[#868C98] font-mono-tabular">
                  {occurredOn}
                </p>
              </div>
              <p className="text-lg font-bold font-mono-tabular text-[#111315] shrink-0">
                {formatMoney(parsedAmountMinor, settings.baseCurrency)}
              </p>
            </Card>

            {duplicateMatches && duplicateMatches.length > 0 ? (
              <Card className="border-amber-300 bg-amber-50 space-y-3">
                <div className="flex items-start gap-2 text-[#D97706]">
                  <AlertTriangle
                    className="h-5 w-5 shrink-0 mt-0.5"
                    aria-hidden="true"
                  />
                  <div>
                    <p className="text-sm font-semibold text-[#111315]">
                      Posible gasto duplicado
                    </p>
                    <p className="text-xs text-[#525866]">
                      Existe un registro similar ({duplicateMatches[0].merchant} ·{' '}
                      {duplicateMatches[0].occurredOn}).
                    </p>
                  </div>
                </div>
                <div className="flex gap-2">
                  <Button
                    variant="primary"
                    size="md"
                    fullWidth
                    disabled={saving}
                    onClick={() => void handleSave(true)}
                  >
                    Guardar de todas formas
                  </Button>
                  <Button
                    variant="secondary"
                    size="md"
                    fullWidth
                    disabled={saving}
                    onClick={() => setDuplicateMatches(null)}
                  >
                    Cancelar
                  </Button>
                </div>
              </Card>
            ) : null}

            <Card className="p-3.5">
              <label className="flex items-center justify-between gap-3 cursor-pointer">
                <div>
                  <span className="text-sm font-medium text-[#111315] block">
                    Dividir factura entre varios grupos/categorías
                  </span>
                  <span className="text-xs text-[#868C98]">
                    Reparte un comprobante mixto conservando esta misma foto.
                  </span>
                </div>
                <input
                  type="checkbox"
                  checked={splitMode}
                  onChange={(e) => {
                    const enabled = e.target.checked;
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
                  }}
                  className="h-5 w-5 rounded accent-[#141517] shrink-0 cursor-pointer"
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
                          onClick={() => {
                            setGroupId(group.id);
                            const currentCat = activeCategories.find(
                              (c) => c.id === categoryId,
                            );
                            if (
                              currentCat &&
                              !isCategoryCompatible(currentCat, group)
                            ) {
                              setCategoryId('');
                            }
                          }}
                          className={[
                            'inline-flex items-center gap-2 min-h-11 md:min-h-9 px-3.5 rounded-2xl text-xs sm:text-sm font-medium border transition-executive cursor-pointer',
                            selected
                              ? 'bg-[#F0F2F5] text-[#111315] border-2 border-[#141517] font-semibold'
                              : 'bg-[#F4F5F7] border-[#E6E8EC] text-[#525866]',
                          ].join(' ')}
                        >
                          <Icon
                            className="h-4 w-4 shrink-0"
                            style={{ color: group.color }}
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
                    <p role="alert" className="text-xs text-[#DC2626] font-medium">
                      {fieldErrors.groupId}
                    </p>
                  ) : null}
                </Card>

                <Card className="space-y-2">
                  <span className="block text-xs font-medium text-[#525866]">
                    Categoría
                  </span>
                  <div
                    role="radiogroup"
                    aria-label="Categoría del gasto"
                    className="grid grid-cols-2 gap-2"
                  >
                    {compatibleCategories.map((cat) => {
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
                              ? 'bg-[#F0F2F5] text-[#111315] border-2 border-[#141517] font-semibold'
                              : 'bg-[#F4F5F7] border-[#E6E8EC] text-[#525866]',
                          ].join(' ')}
                        >
                          <span className="flex items-center gap-2 min-w-0">
                            <Icon
                              className="h-4 w-4 shrink-0"
                              style={{ color: cat.color }}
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
                    <p role="alert" className="text-xs text-[#DC2626] font-medium">
                      {fieldErrors.categoryId}
                    </p>
                  ) : null}
                </Card>
              </>
            )}

            <Card className="space-y-3">
              <div className="flex items-center justify-between gap-2">
                <span className="block text-xs font-medium text-[#525866]">
                  Método de pago
                </span>
                {extraction?.paymentMethod
                  ? confidenceBadge(extraction.paymentMethod.confidence)
                  : null}
              </div>
              <div
                role="radiogroup"
                aria-label="Método de pago"
                className="flex flex-wrap gap-2"
              >
                {PAYMENT_METHOD_OPTIONS.map((opt) => {
                  const selected = paymentMethod === opt.value;
                  return (
                    <button
                      key={opt.value}
                      type="button"
                      role="radio"
                      aria-checked={selected}
                      onClick={() => setPaymentMethod(opt.value)}
                      className={[
                        'min-h-11 md:min-h-9 px-3.5 rounded-full text-xs sm:text-sm font-medium border transition-executive cursor-pointer',
                        selected
                          ? 'bg-[#141517] text-white border-[#141517] font-semibold'
                          : 'bg-[#F4F5F7] text-[#525866] border-[#E6E8EC]',
                      ].join(' ')}
                    >
                      {opt.label}
                    </button>
                  );
                })}
              </div>

              <TextField
                label="Nota (opcional)"
                placeholder="Ej: Compra de insumos para pedido semanal"
                value={note}
                onChange={(e) => setNote(e.target.value)}
              />

              <div className="space-y-1.5">
                <label
                  htmlFor="scan-income-pocket"
                  className="block text-xs font-medium text-[#525866]"
                >
                  Bolsa de ingreso (opcional)
                </label>
                <select
                  id="scan-income-pocket"
                  value={incomePocketId}
                  onChange={(e) => setIncomePocketId(e.target.value)}
                  className="w-full min-h-11 md:min-h-10 rounded-2xl bg-[#F4F5F7] border border-[#E6E8EC] px-3.5 text-sm text-[#111315] focus:outline-2 focus:outline-[#141517]"
                >
                  <option value="">Sin bolsa asignada</option>
                  {activePockets.map((pocket) => {
                    const bal =
                      balanceReport.byPocketId.get(pocket.id)?.balanceMinor ?? 0;
                    return (
                      <option key={pocket.id} value={pocket.id}>
                        {pocket.name} ({bal < 0 ? '-' : ''}
                        {formatMoney(Math.abs(bal), settings.baseCurrency)})
                      </option>
                    );
                  })}
                </select>
              </div>

              <div className="space-y-1.5">
                <label
                  htmlFor="scan-linked-order"
                  className="block text-xs font-medium text-[#525866]"
                >
                  Vincular a pedido (gasto directo opcional)
                </label>
                <select
                  id="scan-linked-order"
                  value={linkedOrderId}
                  onChange={(e) => setLinkedOrderId(e.target.value)}
                  className="w-full min-h-11 md:min-h-10 rounded-2xl bg-[#F4F5F7] border border-[#E6E8EC] px-3.5 text-sm text-[#111315] focus:outline-2 focus:outline-[#141517]"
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

            <div className="flex flex-col sm:flex-row gap-2.5">
              <Button
                variant="primary"
                size="lg"
                fullWidth
                disabled={
                  saving ||
                  (splitMode &&
                    !validateAllocations(
                      parsedAmountMinor,
                      parseSplitRows(splitRows, settings.baseCurrency),
                    ).ok)
                }
                onClick={() => void handleSave(false)}
              >
                {saving ? 'Guardando...' : 'Confirmar y Guardar'}
              </Button>
              <Button
                variant="secondary"
                size="md"
                disabled={saving}
                onClick={() => setStep(2)}
              >
                Revisar datos
              </Button>
            </div>
          </div>
        ) : null}
      </div>

      <Sheet
        open={zoomOpen}
        onClose={() => setZoomOpen(false)}
        title="Comprobante capturado"
      >
        {previewUrl ? (
          <img
            src={previewUrl}
            alt="Factura ampliada"
            className="w-full max-h-[70dvh] object-contain rounded-2xl bg-[#F4F5F7]"
          />
        ) : null}
      </Sheet>

      <LiveCameraSheet
        open={liveCameraOpen}
        onClose={() => setLiveCameraOpen(false)}
        onCaptured={(file) => void processFile(file)}
      />
    </AppShell>
  );
}
