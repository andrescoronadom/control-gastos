import { useEffect, useState, type FormEvent } from 'react';
import {
  Archive,
  ChevronDown,
  ChevronUp,
  Plus,
  RotateCcw,
  Trash2,
} from 'lucide-react';
import { useDatabase } from '../../../app/database-context';
import { DomainValidationError } from '../../../application/errors';
import {
  archiveIncomePocket,
  createIncomePocket,
  deleteIncomePocket,
  restoreIncomePocket,
  updateIncomePocket,
} from '../../../application/management/income-pocket-service';
import type {
  IncomePocket,
  IncomePocketKind,
} from '../../../domain/models/income-pocket';
import { formatMoney } from '../../../domain/services/money';
import { useIncomePockets } from '../../hooks/useIncomePockets';
import { useSettings } from '../../hooks/useSettings';
import { Button } from '../ui/Button';
import { Card } from '../ui/Card';
import { ColorSwatchPicker } from '../ui/ColorSwatchPicker';
import { IconPicker } from '../ui/IconPicker';
import { Sheet } from '../ui/Sheet';
import { StatusBadge, type BadgeTone } from '../ui/StatusBadge';
import { TextField } from '../ui/TextField';
import { getIcon } from '../ui/icon-registry';

export interface IncomePocketsSectionProps {
  onFeedback: (msg: string) => void;
  onError: (msg: string) => void;
}

const KIND_META: Record<IncomePocketKind, { label: string; tone: BadgeTone }> = {
  personal: { label: 'Personal', tone: 'info' },
  business: { label: 'Emprendimiento', tone: 'success' },
  savings: { label: 'Ahorro', tone: 'warning' },
  other: { label: 'Otra', tone: 'neutral' },
};

const KIND_OPTIONS: Array<{ value: IncomePocketKind; label: string }> = [
  { value: 'personal', label: 'Personal' },
  { value: 'business', label: 'Emprendimiento' },
  { value: 'savings', label: 'Ahorro' },
  { value: 'other', label: 'Otra' },
];

export function IncomePocketsSection({
  onFeedback,
  onError,
}: IncomePocketsSectionProps) {
  const { repos } = useDatabase();
  const { settings } = useSettings();
  const {
    activePockets,
    archivedPockets,
    balanceReport,
    isLoading,
  } = useIncomePockets();

  const [sheetOpen, setSheetOpen] = useState(false);
  const [editing, setEditing] = useState<IncomePocket | null>(null);
  const [showArchived, setShowArchived] = useState(false);

  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [kind, setKind] = useState<IncomePocketKind>('personal');
  const [color, setColor] = useState('#0E6F55');
  const [icon, setIcon] = useState('wallet');
  const [isDefault, setIsDefault] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!sheetOpen) return;
    if (editing) {
      setName(editing.name);
      setDescription(editing.description ?? '');
      setKind(editing.kind);
      setColor(editing.color);
      setIcon(editing.icon);
      setIsDefault(editing.isDefault);
    } else {
      setName('');
      setDescription('');
      setKind('personal');
      setColor('#0E6F55');
      setIcon('wallet');
      setIsDefault(false);
    }
    setFormError(null);
  }, [sheetOpen, editing]);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setFormError(null);
    setBusy(true);
    try {
      if (editing) {
        await updateIncomePocket(repos.incomePockets, editing.id, {
          name,
          description,
          kind,
          color,
          icon,
          isDefault,
        });
        onFeedback('Bolsa de ingreso actualizada');
      } else {
        await createIncomePocket(repos.incomePockets, {
          name,
          description,
          kind,
          color,
          icon,
          isDefault,
        });
        onFeedback('Bolsa de ingreso creada');
      }
      setSheetOpen(false);
    } catch (err) {
      setFormError(
        err instanceof DomainValidationError
          ? err.message
          : 'No se pudo guardar la bolsa de ingreso.',
      );
    } finally {
      setBusy(false);
    }
  }

  async function handleArchiveOrDelete(mode: 'archive' | 'delete') {
    if (!editing) return;
    setFormError(null);
    setBusy(true);
    try {
      if (mode === 'archive') {
        await archiveIncomePocket(repos.incomePockets, editing.id);
        onFeedback('Bolsa archivada');
      } else {
        await deleteIncomePocket(repos.incomePockets, editing.id);
        onFeedback('Bolsa eliminada');
      }
      setSheetOpen(false);
    } catch (err) {
      setFormError(
        err instanceof DomainValidationError
          ? err.message
          : 'No se pudo completar la acción.',
      );
    } finally {
      setBusy(false);
    }
  }

  async function handleRestore(id: string) {
    try {
      await restoreIncomePocket(repos.incomePockets, id);
      onFeedback('Bolsa restaurada');
    } catch (err) {
      onError(
        err instanceof DomainValidationError
          ? err.message
          : 'No se pudo restaurar la bolsa.',
      );
    }
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-2">
        <p className="text-xs text-[#64748B]">
          Separa tus ingresos en bolsas y consulta su saldo disponible al gastar.
        </p>
        <Button
          variant="primary"
          size="md"
          onClick={() => {
            setEditing(null);
            setSheetOpen(true);
          }}
        >
          <Plus className="h-4 w-4" aria-hidden="true" />
          <span>Nueva bolsa</span>
        </Button>
      </div>

      {isLoading ? (
        <Card className="py-6 text-center text-sm text-[#64748B]">
          Cargando bolsas…
        </Card>
      ) : (
        <div className="space-y-2.5">
          {activePockets.map((pocket) => {
            const Icon = getIcon(pocket.icon);
            const stat = balanceReport.byPocketId.get(pocket.id);
            const kindMeta = KIND_META[pocket.kind];
            const balanceMinor = stat?.balanceMinor ?? 0;
            const totalIncomesMinor = stat?.totalIncomesMinor ?? 0;
            const totalExpensesMinor = stat?.totalExpensesMinor ?? 0;
            const totalMoves =
              (stat?.incomeCount ?? 0) + (stat?.expenseCount ?? 0);

            return (
              <button
                key={pocket.id}
                type="button"
                onClick={() => {
                  setEditing(pocket);
                  setSheetOpen(true);
                }}
                className="w-full text-left rounded-3xl border border-slate-200/90 bg-white hover:bg-slate-50 p-4 shadow-[0_1px_6px_rgba(15,23,42,0.03)] transition-executive cursor-pointer space-y-2"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-3 min-w-0">
                    <span
                      className="h-10 w-10 rounded-2xl flex items-center justify-center shrink-0"
                      style={{ backgroundColor: `${pocket.color}1F` }}
                    >
                      <Icon
                        className="h-4 w-4"
                        style={{ color: pocket.color }}
                        aria-hidden="true"
                      />
                    </span>
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <h4 className="text-sm font-bold text-[#0F172A] truncate">
                          {pocket.name}
                        </h4>
                        <StatusBadge tone={kindMeta.tone} label={kindMeta.label} />
                        {pocket.isDefault ? (
                          <StatusBadge tone="neutral" label="Predeterminada" />
                        ) : null}
                      </div>
                      {pocket.description ? (
                        <p className="text-xs text-[#64748B] truncate mt-0.5">
                          {pocket.description}
                        </p>
                      ) : null}
                    </div>
                  </div>

                  <div className="text-right shrink-0">
                    <p className="text-[11px] uppercase tracking-wider text-[#64748B]">
                      Disponible
                    </p>
                    <p
                      className={[
                        'text-base font-bold font-mono-tabular',
                        balanceMinor < 0 ? 'text-[#DC2626]' : 'text-[#059669]',
                      ].join(' ')}
                    >
                      {balanceMinor < 0 ? '-' : ''}
                      {formatMoney(Math.abs(balanceMinor), settings.baseCurrency)}
                    </p>
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-100 text-xs font-mono-tabular text-[#64748B]">
                  <span>
                    Ingresos:{' '}
                    <strong className="text-[#059669]">
                      +{formatMoney(totalIncomesMinor, settings.baseCurrency)}
                    </strong>{' '}
                    · Gastos:{' '}
                    <strong className="text-[#0F172A]">
                      -{formatMoney(totalExpensesMinor, settings.baseCurrency)}
                    </strong>
                  </span>
                  <span>
                    {totalMoves}{' '}
                    {totalMoves === 1 ? 'movimiento' : 'movimientos'}
                  </span>
                </div>
              </button>
            );
          })}
        </div>
      )}

      {archivedPockets.length > 0 ? (
        <div className="pt-2 space-y-2">
          <button
            type="button"
            onClick={() => setShowArchived((v) => !v)}
            className="inline-flex items-center gap-2 min-h-11 text-xs font-medium text-[#475569] hover:text-[#0F172A] cursor-pointer"
          >
            {showArchived ? (
              <ChevronUp className="h-4 w-4" aria-hidden="true" />
            ) : (
              <ChevronDown className="h-4 w-4" aria-hidden="true" />
            )}
            <span>Archivadas ({archivedPockets.length})</span>
          </button>

          {showArchived ? (
            <div className="space-y-2">
              {archivedPockets.map((pocket) => (
                <Card
                  key={pocket.id}
                  className="flex items-center justify-between gap-3 py-3"
                >
                  <span className="text-sm text-[#475569] truncate">
                    {pocket.name}
                  </span>
                  <Button
                    variant="secondary"
                    size="md"
                    onClick={() => void handleRestore(pocket.id)}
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

      <Sheet
        open={sheetOpen}
        onClose={() => setSheetOpen(false)}
        size="lg"
        title={editing ? 'Editar bolsa de ingreso' : 'Nueva bolsa de ingreso'}
        description="Organiza el origen de tus fondos para descontar gastos con claridad."
      >
        <form onSubmit={handleSubmit} className="space-y-3">
          {formError ? (
            <div
              role="alert"
              className="rounded-2xl border border-red-200 bg-red-50 px-3 py-2 text-xs font-medium text-[#DC2626]"
            >
              {formError}
            </div>
          ) : null}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <TextField
              label="Nombre de la bolsa"
              placeholder="Ej: Bolsa Navidad, Caja Chica..."
              value={name}
              onChange={(e) => setName(e.target.value)}
              required
            />

            <div>
              <label
                htmlFor="pocket-kind"
                className="block text-xs font-medium text-[#475569] mb-1.5"
              >
                Tipo de bolsa
              </label>
              <select
                id="pocket-kind"
                value={kind}
                onChange={(e) => setKind(e.target.value as IncomePocketKind)}
                className="w-full min-h-11 md:min-h-10 rounded-2xl bg-[#F8FAFC] border border-slate-300 px-3 text-sm text-[#0F172A] focus:outline-2 focus:outline-[#0E6F55]"
              >
                {KIND_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <TextField
            label="Descripción (opcional)"
            placeholder="Ej: Dinero reservado para temporada o gastos del hogar"
            value={description}
            onChange={(e) => setDescription(e.target.value)}
          />

          <ColorSwatchPicker label="Color" value={color} onChange={setColor} />

          <IconPicker label="Ícono" value={icon} onChange={setIcon} />

          <label className="flex items-center gap-2 rounded-2xl bg-[#F8FAFC] border border-slate-200 px-3 py-2 text-xs text-[#0F172A] cursor-pointer">
            <input
              type="checkbox"
              checked={isDefault}
              onChange={(e) => setIsDefault(e.target.checked)}
              className="h-4 w-4 accent-[#0E6F55]"
            />
            <span>Usar como bolsa predeterminada en nuevos ingresos</span>
          </label>

          <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
            {editing ? (
              <div className="flex items-center gap-2">
                <Button
                  variant="secondary"
                  size="md"
                  disabled={busy}
                  onClick={() => void handleArchiveOrDelete('archive')}
                >
                  <Archive className="h-4 w-4" aria-hidden="true" />
                  <span>Archivar</span>
                </Button>
                <Button
                  variant="danger"
                  size="md"
                  disabled={busy}
                  onClick={() => void handleArchiveOrDelete('delete')}
                >
                  <Trash2 className="h-4 w-4" aria-hidden="true" />
                  <span>Eliminar</span>
                </Button>
              </div>
            ) : (
              <span />
            )}

            <Button type="submit" variant="primary" size="md" disabled={busy}>
              {busy
                ? 'Guardando...'
                : editing
                  ? 'Guardar cambios'
                  : 'Crear bolsa'}
            </Button>
          </div>
        </form>
      </Sheet>
    </div>
  );
}
