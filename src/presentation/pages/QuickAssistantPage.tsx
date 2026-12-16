import { useLiveQuery } from 'dexie-react-hooks';
import {
  Camera,
  CheckCircle2,
  FileText,
  HelpCircle,
  Mic,
  MicOff,
  Send,
  Sparkles,
} from 'lucide-react';
import { useMemo, useRef, useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { useDatabase } from '../../app/database-context';
import { createExpense } from '../../application/expenses/expense-service';
import { createIncome } from '../../application/incomes/income-service';
import type { ExpenseSource, PaymentMethod } from '../../domain/models/common';
import {
  formatMoney,
  parseMoneyInput,
} from '../../domain/services/money';
import { parseNaturalLanguageEntry } from '../../domain/services/nl-entry-parser';
import { todayYmd } from '../../domain/services/period';
import {
  computeFrequentEntries,
  computeQuickInsight,
  type QuickInsightQueryId,
  type QuickInsightResult,
} from '../../domain/services/quick-insights';
import {
  startVoiceCapture,
  type VoiceCaptureSession,
} from '../../infrastructure/voice/web-speech-adapter';
import { AppShell } from '../components/layout/AppShell';
import { Button } from '../components/ui/Button';
import { Card, PaperCard } from '../components/ui/Card';
import { useCategories } from '../hooks/useCategories';
import { useGroups } from '../hooks/useGroups';
import { useSettings } from '../hooks/useSettings';
import { PAYMENT_METHOD_LABELS } from '../labels';
import { useFilterStore } from '../state/filter-store';

interface EditableDraft {
  source: Extract<ExpenseSource, 'text_nl' | 'voice_nl'>;
  confidence: 'high' | 'medium' | 'low';
  kind: 'expense' | 'income';
  amountText: string;
  merchantOrTitle: string;
  occurredOn: string;
  groupId: string;
  categoryId: string;
  paymentMethod: PaymentMethod;
  installmentCount?: number;
}

const INSIGHT_CHIPS: Array<{ id: QuickInsightQueryId; label: string }> = [
  { id: 'month_total', label: 'Gastos del mes' },
  { id: 'year_total', label: 'Este año' },
  { id: 'top_categories', label: 'En qué gasté más' },
  { id: 'vs_last_month', label: 'Vs. mes pasado' },
  { id: 'largest_expenses', label: 'Más grandes' },
  { id: 'budgets', label: 'Presupuestos' },
];

export function QuickAssistantPage() {
  const { db, repos } = useDatabase();
  const { groupId, buildQueryString } = useFilterStore();
  const { settings } = useSettings();
  const { activeGroups } = useGroups();
  const { activeCategories } = useCategories();

  const snapshot = useLiveQuery(async () => {
    const [expenses, allocations, budgets] = await Promise.all([
      db.expenses.toArray(),
      db.allocations.toArray(),
      db.budgets.toArray(),
    ]);
    return { expenses, allocations, budgets };
  }, [db]);

  const expenses = snapshot?.expenses ?? [];
  const allocations = snapshot?.allocations ?? [];
  const budgets = snapshot?.budgets ?? [];

  const [inputText, setInputText] = useState('');
  const [showHelp, setShowHelp] = useState(false);
  const [activeInsight, setActiveInsight] = useState<QuickInsightResult | null>(
    null,
  );
  const [draft, setDraft] = useState<EditableDraft | null>(null);
  const [isListening, setIsListening] = useState(false);
  const [voiceWarning, setVoiceWarning] = useState<string | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const [savedNotice, setSavedNotice] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const voiceSessionRef = useRef<VoiceCaptureSession | null>(null);

  const frequentEntries = useMemo(
    () => computeFrequentEntries(expenses, 4),
    [expenses],
  );

  const fallbackGroupId =
    (groupId !== 'all' ? groupId : undefined) ??
    settings.defaultGroupId ??
    activeGroups[0]?.id ??
    '';

  const fallbackCategoryId =
    activeCategories.find((c) => c.slug === 'otros')?.id ??
    activeCategories[0]?.id ??
    '';

  const query = buildQueryString();

  function analyzePhrase(
    text: string,
    source: Extract<ExpenseSource, 'text_nl' | 'voice_nl'>,
  ) {
    const clean = text.trim();
    if (!clean) return;

    setFormError(null);
    setSavedNotice(null);

    const candidate = parseNaturalLanguageEntry(clean, {
      today: todayYmd(),
      categories: activeCategories.map((c) => ({
        id: c.id,
        name: c.name,
        slug: c.slug,
        scope: c.scope,
      })),
      groups: activeGroups.map((g) => ({
        id: g.id,
        name: g.name,
        groupKind: g.groupKind,
      })),
    });

    setDraft({
      source,
      confidence: candidate.confidence,
      kind: candidate.kind,
      amountText: candidate.amountMinor ? String(candidate.amountMinor) : '',
      merchantOrTitle: candidate.merchantOrTitle ?? '',
      occurredOn: candidate.occurredOn,
      groupId: candidate.suggestedGroupId ?? fallbackGroupId,
      categoryId: candidate.suggestedCategoryId ?? fallbackCategoryId,
      paymentMethod: candidate.paymentMethod ?? 'cash',
      installmentCount: candidate.installmentCount,
    });
  }

  function handleSubmit(e: FormEvent) {
    e.preventDefault();
    analyzePhrase(inputText, 'text_nl');
  }

  function handleInsightClick(queryId: QuickInsightQueryId) {
    const res = computeQuickInsight(queryId, {
      expenses,
      allocations,
      categories: activeCategories,
      budgets,
      groupId,
      currency: settings.baseCurrency,
      today: todayYmd(),
    });
    setActiveInsight(res);
  }

  function handleMicToggle() {
    if (isListening) {
      voiceSessionRef.current?.stop();
      setIsListening(false);
      return;
    }

    setVoiceWarning(null);
    setIsListening(true);
    let latestTranscript = '';

    const session = startVoiceCapture({
      lang: 'es-CO',
      onTranscript: (transcript, isFinal) => {
        latestTranscript = transcript;
        setInputText(transcript);
        if (isFinal && transcript.trim()) {
          analyzePhrase(transcript, 'voice_nl');
        }
      },
      onError: (msg) => {
        setVoiceWarning(msg);
        setIsListening(false);
      },
      onEnd: () => {
        setIsListening(false);
        if (latestTranscript.trim()) {
          analyzePhrase(latestTranscript, 'voice_nl');
        }
      },
    });

    if (!session) {
      setIsListening(false);
      return;
    }
    voiceSessionRef.current = session;
  }

  async function handleConfirmSave() {
    if (!draft) return;
    setFormError(null);

    const amountMinor = parseMoneyInput(draft.amountText, settings.baseCurrency);
    if (!amountMinor || amountMinor <= 0) {
      setFormError('Ingresa un monto mayor que cero antes de confirmar.');
      return;
    }

    const title = draft.merchantOrTitle.trim();
    if (title.length < 2) {
      setFormError('Escribe el comercio o concepto del movimiento.');
      return;
    }

    setSaving(true);
    try {
      const today = todayYmd();
      if (draft.kind === 'income') {
        await createIncome(
          repos,
          {
            amountMinor,
            currency: settings.baseCurrency,
            occurredOn: draft.occurredOn,
            title,
            groupId: draft.groupId,
            paymentMethod: draft.paymentMethod,
          },
          { today },
        );
        setSavedNotice(
          `Ingreso "${title}" (${formatMoney(amountMinor, settings.baseCurrency)}) guardado.`,
        );
      } else {
        await createExpense(
          repos,
          {
            amountMinor,
            occurredOn: draft.occurredOn,
            merchant: title,
            paymentMethod: draft.paymentMethod,
            groupId: draft.groupId,
            categoryId: draft.categoryId,
            note:
              draft.installmentCount && draft.installmentCount > 1
                ? `${draft.installmentCount} cuotas`
                : undefined,
          },
          {
            today,
            source: draft.source,
            allowDuplicate: true,
          },
        );
        setSavedNotice(
          `Gasto "${title}" (${formatMoney(amountMinor, settings.baseCurrency)}) guardado.`,
        );
      }
      setDraft(null);
      setInputText('');
    } catch (err) {
      setFormError(
        err instanceof Error ? err.message : 'No pudimos guardar el movimiento.',
      );
    } finally {
      setSaving(false);
    }
  }

  return (
    <AppShell
      title="Asistente rápido"
      subtitle="Anota por voz o texto · Consultas locales"
      backTo="/"
      backLabel="Inicio"
      rightSlot={
        <button
          type="button"
          aria-label="Ver ejemplos de frases"
          aria-expanded={showHelp}
          onClick={() => setShowHelp((prev) => !prev)}
          className="inline-flex items-center justify-center min-h-11 min-w-11 md:min-h-9 md:min-w-9 rounded-full bg-white border border-slate-200 text-[#475569] hover:text-[#0F172A] cursor-pointer"
        >
          <HelpCircle className="h-4 w-4" aria-hidden="true" />
        </button>
      }
    >
      <div className="space-y-4 pb-24">
        {showHelp ? (
          <Card className="space-y-2 border-emerald-200 bg-emerald-50/60">
            <p className="text-xs font-semibold text-[#0E6F55]">
              Ejemplos que puedes escribir o dictar:
            </p>
            <ul className="text-xs text-[#0F172A] space-y-1 list-disc pl-4">
              <li>"café 3500"</li>
              <li>"almuerzo 42.000 nequi ayer"</li>
              <li>"harina 85.000 emprendimiento efectivo"</li>
              <li>"tv 600.000 en 12 cuotas"</li>
              <li>"sueldo 2.500.000 bancolombia"</li>
            </ul>
          </Card>
        ) : null}

        {savedNotice ? (
          <div
            role="status"
            className="flex items-center justify-between gap-2 rounded-2xl border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-xs font-medium text-[#059669]"
          >
            <span className="flex items-center gap-2">
              <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>{savedNotice}</span>
            </span>
            <Link
              to={`/movimientos${query}`}
              className="font-semibold underline shrink-0"
            >
              Ver lista
            </Link>
          </div>
        ) : null}

        {voiceWarning ? (
          <div
            role="status"
            className="flex items-center gap-2 rounded-2xl border border-amber-200 bg-amber-50 px-3.5 py-2.5 text-xs text-amber-900"
          >
            <MicOff className="h-4 w-4 shrink-0 text-[#D97706]" aria-hidden="true" />
            <span>{voiceWarning}</span>
          </div>
        ) : null}

        {/* Tarjeta de confirmación editable tras analizar frase */}
        {draft ? (
          <PaperCard className="space-y-3 border-emerald-200">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Sparkles className="h-4 w-4 text-[#0E6F55]" aria-hidden="true" />
                <h3 className="text-sm font-bold text-[#0F172A]">
                  Confirmar movimiento detectado
                </h3>
              </div>
              <span
                className={[
                  'rounded-full px-2.5 py-0.5 text-[11px] font-semibold',
                  draft.confidence === 'high'
                    ? 'bg-emerald-100 text-[#059669]'
                    : 'bg-amber-100 text-[#D97706]',
                ].join(' ')}
              >
                {draft.confidence === 'high' ? 'Verificado' : 'Revisar'}
              </span>
            </div>

            {draft.installmentCount && draft.installmentCount > 1 ? (
              <p className="rounded-xl bg-sky-50 border border-sky-200 px-3 py-1.5 text-xs font-medium text-[#0284C7]">
                Compra en {draft.installmentCount} cuotas detectada.
              </p>
            ) : null}

            <div className="grid grid-cols-2 gap-1 rounded-2xl bg-[#EDF1F7] p-1">
              {(['expense', 'income'] as const).map((kindOption) => {
                const active = draft.kind === kindOption;
                return (
                  <button
                    key={kindOption}
                    type="button"
                    onClick={() =>
                      setDraft((prev) =>
                        prev ? { ...prev, kind: kindOption } : null,
                      )
                    }
                    className={[
                      'min-h-9 rounded-xl text-xs font-semibold transition-executive cursor-pointer',
                      active
                        ? 'bg-[#0E6F55] text-white shadow-xs'
                        : 'text-[#475569] hover:text-[#0F172A]',
                    ].join(' ')}
                  >
                    {kindOption === 'expense' ? 'Gasto' : 'Ingreso'}
                  </button>
                );
              })}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs">
              <label className="space-y-1 block">
                <span className="font-semibold text-[#475569]">
                  Monto ({settings.baseCurrency})
                </span>
                <input
                  type="text"
                  inputMode="decimal"
                  value={draft.amountText}
                  onChange={(e) =>
                    setDraft((prev) =>
                      prev ? { ...prev, amountText: e.target.value } : null,
                    )
                  }
                  className="w-full min-h-10 rounded-xl border border-slate-300 bg-white px-3 text-sm font-mono-tabular text-[#0F172A]"
                />
              </label>

              <label className="space-y-1 block">
                <span className="font-semibold text-[#475569]">
                  {draft.kind === 'income' ? 'Concepto' : 'Comercio / Descripción'}
                </span>
                <input
                  type="text"
                  value={draft.merchantOrTitle}
                  onChange={(e) =>
                    setDraft((prev) =>
                      prev ? { ...prev, merchantOrTitle: e.target.value } : null,
                    )
                  }
                  className="w-full min-h-10 rounded-xl border border-slate-300 bg-white px-3 text-sm text-[#0F172A]"
                />
              </label>

              <label className="space-y-1 block">
                <span className="font-semibold text-[#475569]">Fecha</span>
                <input
                  type="date"
                  value={draft.occurredOn}
                  onChange={(e) =>
                    setDraft((prev) =>
                      prev ? { ...prev, occurredOn: e.target.value } : null,
                    )
                  }
                  className="w-full min-h-10 rounded-xl border border-slate-300 bg-white px-3 text-sm text-[#0F172A]"
                />
              </label>

              <label className="space-y-1 block">
                <span className="font-semibold text-[#475569]">Grupo</span>
                <select
                  value={draft.groupId}
                  onChange={(e) =>
                    setDraft((prev) =>
                      prev ? { ...prev, groupId: e.target.value } : null,
                    )
                  }
                  className="w-full min-h-10 rounded-xl border border-slate-300 bg-white px-3 text-sm text-[#0F172A]"
                >
                  {activeGroups.map((g) => (
                    <option key={g.id} value={g.id}>
                      {g.name}
                    </option>
                  ))}
                </select>
              </label>

              {draft.kind === 'expense' ? (
                <label className="space-y-1 block">
                  <span className="font-semibold text-[#475569]">Categoría</span>
                  <select
                    value={draft.categoryId}
                    onChange={(e) =>
                      setDraft((prev) =>
                        prev ? { ...prev, categoryId: e.target.value } : null,
                      )
                    }
                    className="w-full min-h-10 rounded-xl border border-slate-300 bg-white px-3 text-sm text-[#0F172A]"
                  >
                    {activeCategories.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name}
                      </option>
                    ))}
                  </select>
                </label>
              ) : null}

              <label className="space-y-1 block">
                <span className="font-semibold text-[#475569]">
                  Medio de pago
                </span>
                <select
                  value={draft.paymentMethod}
                  onChange={(e) =>
                    setDraft((prev) =>
                      prev
                        ? {
                            ...prev,
                            paymentMethod: e.target.value as PaymentMethod,
                          }
                        : null,
                    )
                  }
                  className="w-full min-h-10 rounded-xl border border-slate-300 bg-white px-3 text-sm text-[#0F172A]"
                >
                  {(Object.keys(PAYMENT_METHOD_LABELS) as PaymentMethod[]).map(
                    (method) => (
                      <option key={method} value={method}>
                        {PAYMENT_METHOD_LABELS[method]}
                      </option>
                    ),
                  )}
                </select>
              </label>
            </div>

            {formError ? (
              <p role="alert" className="text-xs font-medium text-[#DC2626]">
                {formError}
              </p>
            ) : null}

            <div className="flex flex-wrap items-center justify-end gap-2 pt-1">
              <Button
                variant="secondary"
                size="md"
                onClick={() => setDraft(null)}
              >
                Descartar
              </Button>
              <Button
                variant="primary"
                size="md"
                disabled={saving}
                onClick={() => void handleConfirmSave()}
              >
                {saving ? 'Guardando…' : 'Confirmar y Guardar'}
              </Button>
            </div>
          </PaperCard>
        ) : null}

        {/* Consultas rápidas locales */}
        <section aria-label="Consultas rápidas" className="space-y-2.5">
          <h3 className="text-xs font-semibold uppercase tracking-wider text-[#64748B]">
            Pregúntale a tu app
          </h3>
          <div className="flex flex-wrap gap-2">
            {INSIGHT_CHIPS.map((chip) => {
              const selected = activeInsight?.queryId === chip.id;
              return (
                <button
                  key={chip.id}
                  type="button"
                  onClick={() => handleInsightClick(chip.id)}
                  className={[
                    'min-h-10 px-3.5 rounded-full text-xs font-semibold transition-executive cursor-pointer',
                    selected
                      ? 'bg-[#0E6F55] text-white shadow-xs'
                      : 'bg-white border border-slate-200 text-[#0F172A] hover:bg-slate-50',
                  ].join(' ')}
                >
                  {chip.label}
                </button>
              );
            })}
          </div>

          {activeInsight ? (
            <Card className="space-y-2.5">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <p className="text-xs font-semibold uppercase tracking-wider text-[#0E6F55]">
                    {activeInsight.title}
                  </p>
                  <p className="text-xl font-bold font-mono-tabular text-[#0F172A]">
                    {activeInsight.headline}
                  </p>
                </div>
              </div>
              <p className="text-xs text-[#64748B]">{activeInsight.summary}</p>
              {activeInsight.lines.length > 0 ? (
                <div className="divide-y divide-slate-100 pt-1">
                  {activeInsight.lines.map((line) => (
                    <div
                      key={`${line.label}-${line.hint ?? ''}`}
                      className="flex items-center justify-between gap-2 py-1.5 text-xs"
                    >
                      <div className="min-w-0">
                        <span className="font-medium text-[#0F172A] truncate block">
                          {line.label}
                        </span>
                        {line.hint ? (
                          <span className="text-[11px] text-[#64748B]">
                            {line.hint}
                          </span>
                        ) : null}
                      </div>
                      <span className="font-bold font-mono-tabular text-[#0F172A] shrink-0">
                        {line.value}
                      </span>
                    </div>
                  ))}
                </div>
              ) : null}
            </Card>
          ) : null}
        </section>

        {/* Lo que más anotas */}
        <section aria-label="Lo que más anotas" className="space-y-2">
          <h3 className="text-xs font-semibold uppercase tracking-wider text-[#64748B]">
            Lo que más anotas
          </h3>
          <div className="space-y-2">
            {frequentEntries.map((item) => (
              <button
                key={item.key}
                type="button"
                onClick={() => {
                  setInputText(item.phrase);
                  analyzePhrase(item.phrase, 'text_nl');
                }}
                className="w-full flex items-center justify-between gap-2 min-h-11 rounded-2xl bg-white border border-slate-200/90 hover:bg-slate-50 px-3.5 py-2 text-left transition-executive cursor-pointer"
              >
                <span className="text-sm font-medium text-[#0F172A] truncate">
                  {item.label}
                </span>
                <span className="text-xs text-[#0E6F55] font-semibold shrink-0">
                  Repetir ↗
                </span>
              </button>
            ))}
          </div>
        </section>

        {/* Barra inferior de captura en zona del pulgar */}
        <form
          onSubmit={handleSubmit}
          className="fixed bottom-16 md:bottom-4 inset-x-0 md:left-64 z-20 px-4 pointer-events-none"
        >
          <div className="mx-auto max-w-4xl pointer-events-auto rounded-3xl bg-white border border-slate-200 shadow-lg p-2 flex items-center gap-1.5">
            <input
              type="text"
              value={inputText}
              onChange={(e) => setInputText(e.target.value)}
              placeholder="Anota o pregunta…"
              aria-label="Anota o pregunta"
              className="flex-1 min-w-0 min-h-11 px-3 text-sm text-[#0F172A] bg-transparent focus:outline-none"
            />
            <Link
              to={`/importar-pdf${query}`}
              aria-label="Importar PDF"
              className="inline-flex items-center justify-center min-h-11 min-w-10 rounded-2xl text-[#475569] hover:text-[#0F172A] hover:bg-slate-100"
            >
              <FileText className="h-4 w-4" aria-hidden="true" />
            </Link>
            <Link
              to={`/escanear${query}`}
              aria-label="Escanear foto"
              className="inline-flex items-center justify-center min-h-11 min-w-10 rounded-2xl text-[#475569] hover:text-[#0F172A] hover:bg-slate-100"
            >
              <Camera className="h-4 w-4" aria-hidden="true" />
            </Link>
            <button
              type="submit"
              aria-label="Procesar texto"
              className="inline-flex items-center justify-center min-h-11 min-w-11 rounded-2xl bg-slate-100 text-[#0F172A] hover:bg-slate-200 cursor-pointer"
            >
              <Send className="h-4 w-4" aria-hidden="true" />
            </button>
            <button
              type="button"
              onClick={handleMicToggle}
              aria-label={isListening ? 'Detener dictado' : 'Dictar por voz'}
              aria-pressed={isListening}
              className={[
                'inline-flex items-center justify-center min-h-11 min-w-11 rounded-full transition-executive cursor-pointer',
                isListening
                  ? 'bg-[#DC2626] text-white animate-pulse'
                  : 'bg-[#0E6F55] text-white hover:bg-[#0B5A45]',
              ].join(' ')}
            >
              <Mic className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
        </form>
      </div>
    </AppShell>
  );
}
