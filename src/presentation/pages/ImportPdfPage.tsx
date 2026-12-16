import {
  AlertTriangle,
  Camera,
  CheckCircle2,
  FileText,
} from 'lucide-react';
import { useMemo, useState, type ChangeEvent } from 'react';
import { Link } from 'react-router-dom';
import { useDatabase } from '../../app/database-context';
import {
  analyzePdfStatement,
  commitPdfImportBatch,
  type PdfImportReviewRow,
} from '../../application/imports/pdf-import-service';
import type { IPdfStatementExtractor } from '../../domain/ports/pdf-importer';
import { formatMoney } from '../../domain/services/money';
import { PdfjsStatementExtractor } from '../../infrastructure/pdf/pdfjs-statement-extractor';
import { AppShell } from '../components/layout/AppShell';
import { Button } from '../components/ui/Button';
import { Card } from '../components/ui/Card';
import { useCategories } from '../hooks/useCategories';
import { useGroups } from '../hooks/useGroups';
import { useSettings } from '../hooks/useSettings';
import { useFilterStore } from '../state/filter-store';

export interface ImportPdfPageProps {
  extractor?: IPdfStatementExtractor;
}

export function ImportPdfPage({ extractor }: ImportPdfPageProps) {
  const { repos } = useDatabase();
  const { buildQueryString } = useFilterStore();
  const { settings } = useSettings();
  const { activeGroups } = useGroups();
  const { activeCategories } = useCategories();

  const [step, setStep] = useState<1 | 2>(1);
  const [fileName, setFileName] = useState<string>('');
  const [analyzing, setAnalyzing] = useState(false);
  const [importing, setImporting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [warningMsg, setWarningMsg] = useState<string | null>(null);
  const [needsImageFallback, setNeedsImageFallback] = useState(false);
  const [rows, setRows] = useState<PdfImportReviewRow[]>([]);
  const [batchGroupId, setBatchGroupId] = useState<string>(
    settings.defaultGroupId,
  );
  const [importedSummary, setImportedSummary] = useState<{
    importedExpenses: number;
    importedIncomes: number;
    totalAmountMinor: number;
  } | null>(null);

  const query = buildQueryString();

  const selectedRows = useMemo(
    () => rows.filter((r) => r.selected),
    [rows],
  );
  const selectedTotalMinor = useMemo(
    () => selectedRows.reduce((sum, r) => sum + r.amountMinor, 0),
    [selectedRows],
  );

  async function handleFileChange(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;

    setFileName(file.name);
    setErrorMsg(null);
    setWarningMsg(null);
    setNeedsImageFallback(false);
    setImportedSummary(null);
    setAnalyzing(true);

    try {
      const resolvedExtractor =
        extractor ??
        new PdfjsStatementExtractor({
          currency: settings.baseCurrency,
          categories: activeCategories.map((c) => ({
            id: c.id,
            slug: c.slug,
            name: c.name,
          })),
        });

      const analysis = await analyzePdfStatement(
        file,
        repos,
        resolvedExtractor,
      );

      setBatchGroupId(settings.defaultGroupId);

      if (analysis.extraction.mode === 'image_fallback_needed') {
        setNeedsImageFallback(true);
        setWarningMsg(
          analysis.extraction.warningMessage ??
            'Este PDF parece escaneado y no tiene texto seleccionable.',
        );
        setRows([]);
      } else {
        setRows(analysis.rows);
      }
      setStep(2);
    } catch (err) {
      setErrorMsg(
        err instanceof Error
          ? err.message
          : 'No pudimos leer el PDF seleccionado.',
      );
    } finally {
      setAnalyzing(false);
    }
  }

  function applyBatchGroup(nextGroupId: string) {
    setBatchGroupId(nextGroupId);
    setRows((prev) => prev.map((r) => ({ ...r, groupId: nextGroupId })));
  }

  function toggleAll(selected: boolean) {
    setRows((prev) => prev.map((r) => ({ ...r, selected })));
  }

  function toggleRow(tempId: string) {
    setRows((prev) =>
      prev.map((r) =>
        r.tempId === tempId ? { ...r, selected: !r.selected } : r,
      ),
    );
  }

  function updateRowCategory(tempId: string, categoryId: string) {
    setRows((prev) =>
      prev.map((r) => (r.tempId === tempId ? { ...r, categoryId } : r)),
    );
  }

  async function handleConfirmImport() {
    setErrorMsg(null);
    setImporting(true);
    try {
      const summary = await commitPdfImportBatch(repos, rows);
      setImportedSummary(summary);
      setRows([]);
    } catch (err) {
      setErrorMsg(
        err instanceof Error
          ? err.message
          : 'Ocurrió un error al importar los movimientos.',
      );
    } finally {
      setImporting(false);
    }
  }

  return (
    <AppShell
      title="Importar PDF"
      subtitle="Extractos o facturas digitales · 100% en tu dispositivo"
      backTo="/"
      backLabel="Inicio"
    >
      <div className="space-y-4">
        {/* Stepper */}
        <div className="flex items-center gap-2 text-xs font-semibold">
          <span
            className={[
              'rounded-full px-3 py-1',
              step === 1
                ? 'bg-[#0E6F55] text-white'
                : 'bg-emerald-100 text-[#0E6F55]',
            ].join(' ')}
          >
            1. Seleccionar PDF
          </span>
          <span className="text-[#64748B]">→</span>
          <span
            className={[
              'rounded-full px-3 py-1',
              step === 2
                ? 'bg-[#0E6F55] text-white'
                : 'bg-slate-200 text-[#64748B]',
            ].join(' ')}
          >
            2. Revisar e importar
          </span>
        </div>

        {errorMsg ? (
          <div
            role="alert"
            className="rounded-2xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs font-medium text-[#DC2626]"
          >
            {errorMsg}
          </div>
        ) : null}

        {importedSummary ? (
          <Card className="space-y-3 border-emerald-200 bg-emerald-50/60">
            <div className="flex items-center gap-2 text-[#059669]">
              <CheckCircle2 className="h-5 w-5 shrink-0" aria-hidden="true" />
              <p className="text-sm font-bold">
                Importación completada ({importedSummary.importedExpenses}{' '}
                gastos, {importedSummary.importedIncomes} ingresos)
              </p>
            </div>
            <p className="text-xs text-[#0F172A] font-mono-tabular">
              Total importado:{' '}
              {formatMoney(
                importedSummary.totalAmountMinor,
                settings.baseCurrency,
              )}
            </p>
            <div className="flex flex-wrap gap-2">
              <Link
                to={`/movimientos${query}`}
                className="inline-flex items-center justify-center min-h-10 px-4 rounded-2xl bg-[#0E6F55] text-white text-xs font-semibold"
              >
                Ir a Movimientos
              </Link>
              <Button
                variant="secondary"
                size="md"
                onClick={() => {
                  setStep(1);
                  setImportedSummary(null);
                  setFileName('');
                }}
              >
                Importar otro PDF
              </Button>
            </div>
          </Card>
        ) : null}

        {step === 1 && !importedSummary ? (
          <Card className="space-y-4">
            <div className="flex items-start gap-3">
              <span className="h-10 w-10 rounded-2xl bg-amber-50 text-[#D97706] flex items-center justify-center shrink-0">
                <FileText className="h-5 w-5" aria-hidden="true" />
              </span>
              <div>
                <h3 className="text-sm font-bold text-[#0F172A]">
                  Sube tu extracto o factura digital
                </h3>
                <p className="text-xs text-[#64748B] mt-0.5">
                  Procesamos el PDF directamente en tu navegador sin enviarlo a
                  ningún servidor externo.
                </p>
              </div>
            </div>

            <label className="block space-y-2">
              <span className="text-xs font-semibold text-[#475569]">
                Archivo PDF (.pdf)
              </span>
              <input
                type="file"
                accept="application/pdf,.pdf"
                disabled={analyzing}
                onChange={(e) => void handleFileChange(e)}
                className="block w-full text-xs text-[#475569] file:mr-3 file:min-h-11 file:px-4 file:rounded-2xl file:border-0 file:bg-[#0E6F55] file:text-white file:text-xs file:font-semibold hover:file:bg-[#0B5A45] cursor-pointer"
              />
            </label>

            {analyzing ? (
              <p className="text-xs font-medium text-[#0E6F55]">
                Leyendo páginas de {fileName}…
              </p>
            ) : null}
          </Card>
        ) : null}

        {step === 2 && needsImageFallback ? (
          <Card className="space-y-3 border-amber-200 bg-amber-50/50">
            <div className="flex items-start gap-2.5">
              <AlertTriangle
                className="h-5 w-5 text-[#D97706] shrink-0"
                aria-hidden="true"
              />
              <div className="space-y-1">
                <p className="text-sm font-bold text-[#0F172A]">
                  PDF sin texto seleccionable
                </p>
                <p className="text-xs text-[#64748B]">{warningMsg}</p>
              </div>
            </div>
            <div className="flex flex-wrap gap-2">
              <Link
                to={`/escanear${query}`}
                className="inline-flex items-center gap-1.5 min-h-10 px-4 rounded-2xl bg-[#0E6F55] text-white text-xs font-semibold"
              >
                <Camera className="h-4 w-4" aria-hidden="true" />
                <span>Escanear como imagen</span>
              </Link>
              <Button
                variant="secondary"
                size="md"
                onClick={() => {
                  setStep(1);
                  setNeedsImageFallback(false);
                }}
              >
                Probar otro PDF
              </Button>
            </div>
          </Card>
        ) : null}

        {step === 2 && !needsImageFallback && rows.length > 0 ? (
          <div className="space-y-3">
            <Card className="space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <p className="text-sm font-bold text-[#0F172A]">
                    {rows.length}{' '}
                    {rows.length === 1
                      ? 'movimiento detectado'
                      : 'movimientos detectados'}
                  </p>
                  <p className="text-xs text-[#64748B] truncate">{fileName}</p>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => toggleAll(true)}
                    className="text-xs font-semibold text-[#0E6F55] hover:underline cursor-pointer"
                  >
                    Marcar todos
                  </button>
                  <span className="text-slate-300">|</span>
                  <button
                    type="button"
                    onClick={() => toggleAll(false)}
                    className="text-xs font-semibold text-[#64748B] hover:underline cursor-pointer"
                  >
                    Ninguno
                  </button>
                </div>
              </div>

              <label className="block space-y-1">
                <span className="text-xs font-semibold text-[#475569]">
                  Grupo destino en lote
                </span>
                <select
                  value={batchGroupId}
                  onChange={(e) => applyBatchGroup(e.target.value)}
                  className="w-full min-h-10 rounded-xl border border-slate-300 bg-white px-3 text-xs font-medium text-[#0F172A]"
                >
                  {activeGroups.map((g) => (
                    <option key={g.id} value={g.id}>
                      {g.name}
                    </option>
                  ))}
                </select>
              </label>
            </Card>

            <div className="space-y-2">
              {rows.map((row) => (
                <div
                  key={row.tempId}
                  className={[
                    'rounded-2xl border p-3 bg-white space-y-2 transition-executive',
                    row.selected
                      ? 'border-slate-200'
                      : 'border-slate-200/60 opacity-65',
                  ].join(' ')}
                >
                  <div className="flex items-start justify-between gap-2">
                    <label className="flex items-start gap-2.5 min-w-0 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={row.selected}
                        onChange={() => toggleRow(row.tempId)}
                        aria-label={`Seleccionar ${row.description}`}
                        className="mt-1 h-4 w-4 accent-[#0E6F55] cursor-pointer"
                      />
                      <div className="min-w-0">
                        <p className="text-sm font-semibold text-[#0F172A] truncate">
                          {row.description}
                        </p>
                        <p className="text-xs text-[#64748B]">
                          {row.occurredOn} ·{' '}
                          {row.kind === 'income' ? 'Ingreso' : 'Gasto'}
                        </p>
                      </div>
                    </label>

                    <span
                      className={[
                        'text-sm font-bold font-mono-tabular shrink-0',
                        row.kind === 'income'
                          ? 'text-[#059669]'
                          : 'text-[#0F172A]',
                      ].join(' ')}
                    >
                      {row.kind === 'income' ? '+' : ''}
                      {formatMoney(row.amountMinor, settings.baseCurrency)}
                    </span>
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-2 pl-6">
                    {row.isPossibleDuplicate ? (
                      <span className="inline-flex items-center gap-1 rounded-full bg-amber-100 px-2.5 py-0.5 text-[11px] font-semibold text-[#D97706]">
                        <AlertTriangle className="h-3 w-3" aria-hidden="true" />
                        <span>Posible duplicado</span>
                      </span>
                    ) : (
                      <span />
                    )}

                    {row.kind === 'expense' ? (
                      <select
                        aria-label={`Categoría para ${row.description}`}
                        value={row.categoryId}
                        onChange={(e) =>
                          updateRowCategory(row.tempId, e.target.value)
                        }
                        className="min-h-9 rounded-xl border border-slate-200 bg-slate-50 px-2.5 text-xs text-[#0F172A]"
                      >
                        {activeCategories.map((c) => (
                          <option key={c.id} value={c.id}>
                            {c.name}
                          </option>
                        ))}
                      </select>
                    ) : null}
                  </div>
                </div>
              ))}
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 pt-2">
              <Button
                variant="secondary"
                size="md"
                onClick={() => {
                  setStep(1);
                  setRows([]);
                }}
              >
                Cambiar archivo
              </Button>
              <Button
                variant="primary"
                size="lg"
                disabled={importing || selectedRows.length === 0}
                onClick={() => void handleConfirmImport()}
              >
                {importing
                  ? 'Importando…'
                  : `Importar ${selectedRows.length} movimiento(s) (${formatMoney(
                      selectedTotalMinor,
                      settings.baseCurrency,
                    )})`}
              </Button>
            </div>
          </div>
        ) : null}
      </div>
    </AppShell>
  );
}
