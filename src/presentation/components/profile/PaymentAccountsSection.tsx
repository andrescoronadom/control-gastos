import { useEffect, useState, type FormEvent } from 'react';
import {
  AlertCircle,
  Archive,
  ChevronDown,
  ChevronUp,
  RotateCcw,
  Trash2,
} from 'lucide-react';
import { useDatabase } from '../../../app/database-context';
import { DomainValidationError } from '../../../application/errors';
import {
  archivePaymentAccount,
  createPaymentAccount,
  deletePaymentAccount,
  restorePaymentAccount,
  updatePaymentAccount,
} from '../../../application/management/payment-account-service';
import type { PaymentMethod } from '../../../domain/models/common';
import type { PaymentAccount } from '../../../domain/models/payment-account';
import { usePaymentAccounts } from '../../hooks/usePaymentAccounts';
import { PAYMENT_METHOD_LABELS } from '../../labels';
import {
  ADMIN_CHECKBOX_CARD_CLASS,
  ADMIN_ERROR_BANNER_CLASS,
  ADMIN_SELECT_CLASS,
  AdminFormFooter,
} from '../management/AdminFormFooter';
import { AdminSectionLayout } from '../management/AdminSectionLayout';
import { Button } from '../ui/Button';
import { Card } from '../ui/Card';
import { ColorSwatchPicker } from '../ui/ColorSwatchPicker';
import { ConfirmDialog } from '../ui/ConfirmDialog';
import { FilterChip } from '../ui/FilterChip';
import { PastelAddTile, PastelTile, type PastelTone } from '../ui/PastelTile';
import { Sheet } from '../ui/Sheet';
import { TextField } from '../ui/TextField';
import { getIcon } from '../ui/icon-registry';

export interface PaymentAccountsSectionProps {
  onFeedback: (msg: string) => void;
  onError: (msg: string) => void;
}

type AccountFilter = 'all' | 'regular' | 'credit';

const ACCOUNT_FILTERS: Array<{ id: AccountFilter; label: string }> = [
  { id: 'all', label: 'Todos' },
  { id: 'regular', label: 'Débito y efectivo' },
  { id: 'credit', label: 'Crédito' },
];

const BASE_METHODS: PaymentMethod[] = [
  'cash',
  'debit_card',
  'transfer',
  'credit_card',
  'other',
];

function methodToPastelTone(method: PaymentMethod): PastelTone {
  switch (method) {
    case 'cash':
      return 'mint';
    case 'debit_card':
      return 'aqua';
    case 'transfer':
      return 'lavender';
    case 'credit_card':
      return 'peach';
    case 'other':
    default:
      return 'sand';
  }
}

export function PaymentAccountsSection({
  onFeedback,
  onError,
}: PaymentAccountsSectionProps) {
  const { repos } = useDatabase();
  const {
    activeAccounts,
    archivedAccounts,
    usageCountByAccountId,
    isLoading,
  } = usePaymentAccounts();

  const [filter, setFilter] = useState<AccountFilter>('all');
  const [showArchived, setShowArchived] = useState(false);
  const [sheetOpen, setSheetOpen] = useState(false);
  const [editing, setEditing] = useState<PaymentAccount | null>(null);

  const [name, setName] = useState('');
  const [baseMethod, setBaseMethod] = useState<PaymentMethod>('transfer');
  const [supportsInstallments, setSupportsInstallments] = useState(false);
  const [color, setColor] = useState('#141517');
  const [formError, setFormError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [confirmAction, setConfirmAction] = useState<'archive' | 'delete' | null>(
    null,
  );

  useEffect(() => {
    if (!sheetOpen) return;
    setFormError(null);
    setConfirmAction(null);
    if (editing) {
      setName(editing.name);
      setBaseMethod(editing.baseMethod);
      setSupportsInstallments(editing.supportsInstallments);
      setColor(editing.color);
    } else {
      setName('');
      setBaseMethod('transfer');
      setSupportsInstallments(false);
      setColor('#141517');
    }
  }, [sheetOpen, editing]);

  const regularAccounts = activeAccounts.filter(
    (a) => a.baseMethod !== 'credit_card',
  );
  const creditAccounts = activeAccounts.filter(
    (a) => a.baseMethod === 'credit_card',
  );

  function openCreateModal() {
    setEditing(null);
    setSheetOpen(true);
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setFormError(null);
    setBusy(true);
    try {
      if (editing) {
        await updatePaymentAccount(repos, editing.id, {
          name,
          baseMethod,
          supportsInstallments:
            baseMethod === 'credit_card' ? supportsInstallments : false,
          color,
        });
        onFeedback('Medio de pago actualizado');
      } else {
        await createPaymentAccount(repos, {
          name,
          baseMethod,
          supportsInstallments:
            baseMethod === 'credit_card' ? supportsInstallments : false,
          color,
        });
        onFeedback('Medio de pago creado');
      }
      setSheetOpen(false);
    } catch (err) {
      if (err instanceof DomainValidationError) {
        setFormError(err.message);
      } else {
        setFormError('No se pudo guardar el medio de pago.');
      }
    } finally {
      setBusy(false);
    }
  }

  async function handleConfirmDanger() {
    if (!editing || !confirmAction) return;
    setBusy(true);
    setFormError(null);
    try {
      if (confirmAction === 'archive') {
        await archivePaymentAccount(repos, editing.id);
        onFeedback('Medio de pago archivado');
      } else {
        await deletePaymentAccount(repos, editing.id);
        onFeedback('Medio de pago eliminado');
      }
      setConfirmAction(null);
      setSheetOpen(false);
    } catch (err) {
      setConfirmAction(null);
      setFormError(
        err instanceof DomainValidationError
          ? err.message
          : 'No pudimos completar la acción.',
      );
    } finally {
      setBusy(false);
    }
  }

  async function handleRestore(id: string) {
    try {
      await restorePaymentAccount(repos, id);
      onFeedback('Medio de pago restaurado');
    } catch (err) {
      onError(
        err instanceof DomainValidationError
          ? err.message
          : 'No se pudo restaurar el medio de pago.',
      );
    }
  }

  function renderAccountTile(account: PaymentAccount) {
    const Icon = getIcon(account.icon);
    const count = usageCountByAccountId.get(account.id) ?? 0;
    const countText =
      count === 0
        ? 'Sin gastos'
        : count === 1
          ? '1 movimiento'
          : `${count} movimientos`;

    return (
      <div key={account.id} role="listitem" className="h-full">
        <PastelTile
          tone={methodToPastelTone(account.baseMethod)}
          icon={Icon}
          title={account.name}
          subtitle={countText}
          badge={
            account.supportsInstallments ? (
              <span className="inline-flex items-center rounded-full bg-white/85 px-2 py-0.5 text-[10px] font-semibold text-[#111315] pastel-tile-badge">
                cuotas
              </span>
            ) : account.name.trim().toLowerCase() !==
              PAYMENT_METHOD_LABELS[account.baseMethod].toLowerCase() ? (
              <span className="inline-flex items-center rounded-full bg-white/75 px-2 py-0.5 text-[10px] font-medium text-[#111315] pastel-tile-badge">
                {PAYMENT_METHOD_LABELS[account.baseMethod]}
              </span>
            ) : undefined
          }
          onClick={() => {
            setEditing(account);
            setSheetOpen(true);
          }}
          className="min-h-[112px]"
        />
      </div>
    );
  }

  const filterBar = (
    <div
      role="group"
      aria-label="Filtrar medios de pago"
      className="flex gap-2 overflow-x-auto pb-1"
    >
      {ACCOUNT_FILTERS.map((item) => (
        <FilterChip
          key={item.id}
          tone="obsidian"
          active={filter === item.id}
          onClick={() => setFilter(item.id)}
        >
          {item.label}
        </FilterChip>
      ))}
    </div>
  );

  const archivedSection =
    archivedAccounts.length > 0 ? (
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
          <span>Archivados ({archivedAccounts.length})</span>
        </button>

        {showArchived ? (
          <div className="space-y-2">
            {archivedAccounts.map((acc) => (
              <Card
                key={acc.id}
                className="flex items-center justify-between gap-3 py-3"
              >
                <span className="text-sm text-[#525866] truncate">
                  {acc.name}
                </span>
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={() => void handleRestore(acc.id)}
                >
                  <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Restaurar</span>
                </Button>
              </Card>
            ))}
          </div>
        ) : null}
      </div>
    ) : null;

  return (
    <>
      <AdminSectionLayout
        countLabel={`${activeAccounts.length} ${
          activeAccounts.length === 1 ? 'medio activo' : 'medios activos'
        }`}
        description="Administra tus cuentas de efectivo, débito, billeteras y tarjetas."
        createLabel="+ Nuevo"
        onCreate={openCreateModal}
        filterBar={filterBar}
        isLoading={isLoading}
        loadingLabel="Cargando medios de pago…"
        archivedSection={archivedSection}
      >
        <div className="space-y-5">
          {filter === 'all' || filter === 'regular' ? (
            <section
              aria-label="Débito, efectivo y transferencias"
              className="space-y-2.5"
            >
              <h3 className="text-xs font-semibold uppercase tracking-wider text-[#868C98] px-1">
                Débito, efectivo y transferencias
              </h3>
              <div
                role="list"
                className="grid grid-cols-2 sm:grid-cols-3 gap-3"
              >
                {regularAccounts.map(renderAccountTile)}
              </div>
            </section>
          ) : null}

          {filter === 'all' || filter === 'credit' ? (
            <section aria-label="Crédito" className="space-y-2.5">
              <h3 className="text-xs font-semibold uppercase tracking-wider text-[#868C98] px-1">
                Crédito
              </h3>
              <div
                role="list"
                className="grid grid-cols-2 sm:grid-cols-3 gap-3"
              >
                {creditAccounts.map(renderAccountTile)}
                <div role="listitem" className="h-full">
                  <PastelAddTile
                    label="Agregar medio"
                    onClick={openCreateModal}
                    className="min-h-[112px]"
                  />
                </div>
              </div>
            </section>
          ) : null}
        </div>
      </AdminSectionLayout>

      <Sheet
        open={sheetOpen}
        onClose={() => {
          if (!busy) setSheetOpen(false);
        }}
        size="lg"
        title={editing ? 'Editar medio de pago' : 'Nuevo medio de pago'}
        description="Elige el nombre de tu cuenta (ej. Nequi, Bancolombia, Nu Crédito)."
      >
        <form onSubmit={(e) => void handleSubmit(e)} className="space-y-3">
          {formError ? (
            <div role="alert" className={ADMIN_ERROR_BANNER_CLASS}>
              <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" aria-hidden="true" />
              <span>{formError}</span>
            </div>
          ) : null}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 items-start">
            <TextField
              label="Nombre del medio de pago"
              placeholder="Ej. Nequi o Nu Crédito"
              value={name}
              onChange={(e) => setName(e.target.value)}
              required
            />

            <label className="block space-y-1.5">
              <span className="text-xs font-medium text-[#525866] block">
                Tipo base compatible
              </span>
              <select
                value={baseMethod}
                onChange={(e) => {
                  const next = e.target.value as PaymentMethod;
                  setBaseMethod(next);
                  setSupportsInstallments(next === 'credit_card');
                }}
                className={ADMIN_SELECT_CLASS}
              >
                {BASE_METHODS.map((method) => (
                  <option key={method} value={method}>
                    {PAYMENT_METHOD_LABELS[method]}
                  </option>
                ))}
              </select>
            </label>
          </div>

          {baseMethod === 'credit_card' ? (
            <label className={ADMIN_CHECKBOX_CARD_CLASS}>
              <input
                type="checkbox"
                checked={supportsInstallments}
                onChange={(e) => setSupportsInstallments(e.target.checked)}
                className="h-4 w-4 accent-[#141517]"
              />
              <span>Habilitar compras en cuotas</span>
            </label>
          ) : null}

          <ColorSwatchPicker
            label="Color identificativo"
            value={color}
            onChange={setColor}
          />

          <AdminFormFooter
            onCancel={() => setSheetOpen(false)}
            busy={busy}
            submitLabel={
              busy ? 'Guardando…' : editing ? 'Guardar cambios' : 'Crear medio'
            }
            leftActions={
              editing ? (
                <>
                  <Button
                    variant="secondary"
                    size="sm"
                    disabled={busy}
                    onClick={() => setConfirmAction('archive')}
                  >
                    <Archive className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Archivar</span>
                  </Button>
                  {!editing.isSystem ? (
                    <Button
                      variant="danger"
                      size="sm"
                      disabled={busy}
                      onClick={() => setConfirmAction('delete')}
                    >
                      <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Eliminar</span>
                    </Button>
                  ) : null}
                </>
              ) : null
            }
          />
        </form>
      </Sheet>

      <ConfirmDialog
        open={confirmAction !== null}
        title={
          confirmAction === 'delete'
            ? '¿Eliminar medio de pago?'
            : '¿Archivar este medio de pago?'
        }
        description={
          confirmAction === 'delete'
            ? `El medio "${editing?.name ?? ''}" se eliminará de tu configuración.`
            : `El medio "${editing?.name ?? ''}" dejará de mostrarse en nuevos registros, conservando el historial.`
        }
        confirmLabel={confirmAction === 'delete' ? 'Eliminar' : 'Archivar'}
        busy={busy}
        onCancel={() => setConfirmAction(null)}
        onConfirm={handleConfirmDanger}
      />
    </>
  );
}
