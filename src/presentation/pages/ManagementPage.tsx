import { useEffect, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Eye,
  EyeOff,
  Plus,
  RotateCcw,
  Trash2,
} from 'lucide-react';
import { DomainValidationError } from '../../application/errors';
import { restoreCategory } from '../../application/management/category-service';
import {
  restoreGroup,
  setDefaultGroup,
} from '../../application/management/group-service';
import { useDatabase } from '../../app/database-context';
import type { Category } from '../../domain/models/category';
import type { CategoryScope, GroupKind } from '../../domain/models/common';
import type { ExpenseGroup } from '../../domain/models/group';
import type { AppSettings } from '../../domain/models/settings';
import { AppShell } from '../components/layout/AppShell';
import { CategoryFormSheet } from '../components/management/CategoryFormSheet';
import { GroupFormSheet } from '../components/management/GroupFormSheet';
import { Button } from '../components/ui/Button';
import { Card } from '../components/ui/Card';
import { getIcon } from '../components/ui/icon-registry';
import { SegmentedControl } from '../components/ui/SegmentedControl';
import { StatusBadge, type BadgeTone } from '../components/ui/StatusBadge';
import { TextField } from '../components/ui/TextField';
import { useCategories } from '../hooks/useCategories';
import { useGroups } from '../hooks/useGroups';
import { useReceiptsStorageStats } from '../hooks/useReceipt';
import { useSettings } from '../hooks/useSettings';

type ManagementTab = 'groups' | 'categories' | 'budgets' | 'config';
type ScopeFilter = 'all' | CategoryScope;

const TABS: { id: ManagementTab; label: string }[] = [
  { id: 'groups', label: 'Grupos' },
  { id: 'categories', label: 'Categorías' },
  { id: 'budgets', label: 'Presupuestos' },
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
  const { repos } = useDatabase();
  const { activeGroups, archivedGroups, isLoading: loadingGroups } = useGroups();
  const {
    activeCategories,
    archivedCategories,
    isLoading: loadingCategories,
  } = useCategories();
  const { settings } = useSettings();
  const receiptStats = useReceiptsStorageStats();

  const [activeTab, setActiveTab] = useState<ManagementTab>('groups');
  const [scopeFilter, setScopeFilter] = useState<ScopeFilter>('all');

  const [groupSheetOpen, setGroupSheetOpen] = useState(false);
  const [editingGroup, setEditingGroup] = useState<ExpenseGroup | null>(null);
  const [showArchivedGroups, setShowArchivedGroups] = useState(false);

  const [categorySheetOpen, setCategorySheetOpen] = useState(false);
  const [editingCategory, setEditingCategory] = useState<Category | null>(null);
  const [showArchivedCategories, setShowArchivedCategories] = useState(false);

  // Estado de configuración OCR
  const [ocrProvider, setOcrProvider] = useState<AppSettings['ocrProvider']>(
    settings.ocrProvider,
  );
  const [geminiApiKey, setGeminiApiKey] = useState(settings.geminiApiKey ?? '');
  const [geminiProxyUrl, setGeminiProxyUrl] = useState(
    settings.geminiProxyUrl ?? '',
  );
  const [showApiKey, setShowApiKey] = useState(false);

  const [feedback, setFeedback] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  useEffect(() => {
    setOcrProvider(settings.ocrProvider);
    setGeminiApiKey(settings.geminiApiKey ?? '');
    setGeminiProxyUrl(settings.geminiProxyUrl ?? '');
  }, [settings.ocrProvider, settings.geminiApiKey, settings.geminiProxyUrl]);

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
          <Card className="space-y-2">
            <h3 className="text-sm font-semibold text-[#0F172A]">
              Presupuestos y alertas de umbral (Fase 5)
            </h3>
            <p className="text-xs text-[#64748B]">
              Semáforos de consumo: verde (&lt; 75%), ámbar (75%–99%) y rojo
              (≥ 100%).
            </p>
          </Card>
        )}

        {/* Pestaña Configuración */}
        {activeTab === 'config' && (
          <div className="space-y-3">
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

            <Card className="space-y-2">
              <h3 className="text-sm font-semibold text-[#0F172A]">
                Conexión Google Sheets (Pedidos Web — Fase 4)
              </h3>
              <p className="text-xs text-[#64748B]">
                En Fase 4 se habilitará la configuración de URL de Apps Script y
                token secreto para sincronizar las hojas Pedidos y
                Detalle_Pedidos.
              </p>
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
    </AppShell>
  );
}
