import { useEffect, useState, type FormEvent } from 'react';
import {
  Archive,
  ChevronDown,
  ChevronUp,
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
import {
  PastelAddTile,
  PastelTile,
  pocketKindToPastelTone,
} from '../ui/PastelTile';
import { Sheet } from '../ui/Sheet';
import { TextField } from '../ui/TextField';
import { getIcon } from '../ui/icon-registry';

export interface IncomePocketsSectionProps {
  onFeedback: (msg: string) => void;
  onError: (msg: string) => void;
}

const KIND_LABELS: Record<IncomePocketKind, string> = {
  personal: 'Personal',
  business: 'Emprendimiento',
  savings: 'Ahorro',
  other: 'Otra',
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
  const [color, setColor] = useState('#141517');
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
      setColor('#141517');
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
      <p className="text-xs text-[#525866]">
        Separa tus ingresos en bolsas y consulta su saldo disponible al registrar gastos o pagos.
      </p>

      {isLoading ? (
        <Card className="py-6 text-center text-sm text-[#868C98]">
          Cargando bolsas…
        </Card>
      ) : (
        <div
          className="grid grid-cols-2 sm:grid-cols-3 gap-3"
          role="list"
          aria-label="Grilla de bolsas de ingreso"
        >
          {activePockets.map((pocket, index) => {
            const Icon = getIcon(pocket.icon);
            const stat = balanceReport.byPocketId.get(pocket.id);
            const balanceMinor = stat?.balanceMinor ?? 0;
            const totalMoves =
              (stat?.incomeCount ?? 0) + (stat?.expenseCount ?? 0);
            const formattedBalance = `${balanceMinor < 0 ? '-' : ''}${formatMoney(
              Math.abs(balanceMinor),
              settings.baseCurrency,
            )}`;

            return (
              <div key={pocket.id} role="listitem" className="h-full">
                <PastelTile
                  tone={pocketKindToPastelTone(pocket.kind, index)}
                  icon={Icon}
                  title={pocket.name}
                  amountText={formattedBalance}
                  subtitle={`${KIND_LABELS[pocket.kind]} · ${totalMoves} ${
                    totalMoves === 1 ? 'mov.' : 'movs.'
                  }`}
                  badge={
                    pocket.isDefault ? (
                      <span className="inline-flex items-center rounded-full bg-white/80 px-2 py-0.5 text-[10px] font-semibold text-[#111315] pastel-tile-badge">
                        Default
                      </span>
                    ) : undefined
                  }
                  onClick={() => {
                    setEditing(pocket);
                    setSheetOpen(true);
                  }}
                />
              </div>
            );
          })}

          <div role="listitem" className="h-full">
            <PastelAddTile
              label="Nueva bolsa"
              onClick={() => {
                setEditing(null);
                setSheetOpen(true);
              }}
            />
          </div>
        </div>
      )}

      {archivedPockets.length > 0 ? (
        <div className="pt-2 space-y-2">
          <button
            type="button"
            onClick={() => setShowArchived((v) => !v)}
            className="inline-flex items-center gap-2 min-h-11 text-xs font-medium text-[#525866] hover:text-[#111315] cursor-pointer"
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
                  <span className="text-sm text-[#525866] truncate">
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
              className="rounded-2xl border border-red-200 bg-[#FEF2F2] px-3 py-2 text-xs font-medium text-[#EF4444]"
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
                className="block text-xs font-medium text-[#525866] mb-1.5"
              >
                Tipo de bolsa
              </label>
              <select
                id="pocket-kind"
                value={kind}
                onChange={(e) => setKind(e.target.value as IncomePocketKind)}
                className="w-full min-h-11 md:min-h-10 rounded-2xl bg-[#F4F5F7] border border-[#E6E8EC] px-3 text-sm text-[#111315] focus:bg-white focus:outline-2 focus:outline-[#141517]"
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

          <label className="flex items-center gap-2 rounded-2xl bg-[#F4F5F7] border border-[#E6E8EC] px-3 py-2 text-xs text-[#111315] cursor-pointer">
            <input
              type="checkbox"
              checked={isDefault}
              onChange={(e) => setIsDefault(e.target.checked)}
              className="h-4 w-4 accent-[#141517]"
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
