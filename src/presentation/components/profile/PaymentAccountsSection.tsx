import { useEffect, useState, type FormEvent } from 'react';
import {
  Archive,
  ChevronRight,
  Plus,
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
import { Button } from '../ui/Button';
import { Card } from '../ui/Card';
import { ColorSwatchPicker } from '../ui/ColorSwatchPicker';
import { Sheet } from '../ui/Sheet';
import { TextField } from '../ui/TextField';
import { getIcon } from '../ui/icon-registry';

export interface PaymentAccountsSectionProps {
  onFeedback: (msg: string) => void;
  onError: (msg: string) => void;
}

const BASE_METHODS: PaymentMethod[] = [
  'cash',
  'debit_card',
  'transfer',
  'credit_card',
  'other',
];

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

  const [sheetOpen, setSheetOpen] = useState(false);
  const [editing, setEditing] = useState<PaymentAccount | null>(null);

  const [name, setName] = useState('');
  const [baseMethod, setBaseMethod] = useState<PaymentMethod>('transfer');
  const [supportsInstallments, setSupportsInstallments] = useState(false);
  const [color, setColor] = useState('#0E6F55');
  const [formError, setFormError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!sheetOpen) return;
    if (editing) {
      setName(editing.name);
      setBaseMethod(editing.baseMethod);
      setSupportsInstallments(editing.supportsInstallments);
      setColor(editing.color);
    } else {
      setName('');
      setBaseMethod('transfer');
      setSupportsInstallments(false);
      setColor('#0E6F55');
    }
    setFormError(null);
  }, [sheetOpen, editing]);

  const regularAccounts = activeAccounts.filter(
    (a) => a.baseMethod !== 'credit_card',
  );
  const creditAccounts = activeAccounts.filter(
    (a) => a.baseMethod === 'credit_card',
  );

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

  async function handleArchiveOrDelete(mode: 'archive' | 'delete') {
    if (!editing) return;
    setBusy(true);
    try {
      if (mode === 'archive') {
        await archivePaymentAccount(repos, editing.id);
        onFeedback('Medio de pago archivado');
      } else {
        await deletePaymentAccount(repos, editing.id);
        onFeedback('Medio de pago eliminado');
      }
      setSheetOpen(false);
    } catch (err) {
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

  function renderAccountRow(account: PaymentAccount) {
    const Icon = getIcon(account.icon);
    const count = usageCountByAccountId.get(account.id) ?? 0;

    return (
      <button
        key={account.id}
        type="button"
        onClick={() => {
          setEditing(account);
          setSheetOpen(true);
        }}
        className="w-full flex items-center justify-between gap-3 min-h-14 rounded-2xl border border-slate-200/90 bg-white hover:bg-slate-50 px-3.5 py-2.5 text-left shadow-[0_1px_4px_rgba(15,23,42,0.03)] transition-executive cursor-pointer"
      >
        <div className="flex items-center gap-3 min-w-0">
          <span
            className="h-10 w-10 rounded-2xl flex items-center justify-center shrink-0"
            style={{ backgroundColor: `${account.color}1F` }}
          >
            <Icon
              className="h-4 w-4"
              style={{ color: account.color }}
              aria-hidden="true"
            />
          </span>
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <p className="text-sm font-semibold text-[#0F172A] truncate">
                {account.name}
              </p>
              {account.supportsInstallments ? (
                <span className="rounded-full bg-emerald-100 px-2 py-0.5 text-[11px] font-semibold text-[#059669]">
                  cuotas
                </span>
              ) : null}
            </div>
            <p className="text-xs text-[#64748B] font-mono-tabular">
              {count === 0
                ? 'Sin gastos'
                : count === 1
                  ? '1 movimiento'
                  : `${count} movimientos`}
            </p>
          </div>
        </div>
        <ChevronRight className="h-4 w-4 text-[#64748B] shrink-0" aria-hidden="true" />
      </button>
    );
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-2">
        <p className="text-xs text-[#64748B]">
          Administra tus cuentas de efectivo, débito, billeteras y tarjetas.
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
          <span>+ Nuevo</span>
        </Button>
      </div>

      {isLoading ? (
        <Card className="py-6 text-center text-sm text-[#64748B]">
          Cargando medios de pago…
        </Card>
      ) : (
        <div className="space-y-5">
          <section
            aria-label="Débito, efectivo y transferencias"
            className="space-y-2"
          >
            <h3 className="text-xs font-semibold uppercase tracking-wider text-[#64748B] px-1">
              Débito, efectivo y transferencias
            </h3>
            <div className="space-y-2">
              {regularAccounts.map(renderAccountRow)}
            </div>
          </section>

          <section aria-label="Crédito" className="space-y-2">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-[#64748B] px-1">
              Crédito
            </h3>
            {creditAccounts.length === 0 ? (
              <Card className="py-4 text-center text-xs text-[#64748B]">
                No tienes tarjetas de crédito activas.
              </Card>
            ) : (
              <div className="space-y-2">
                {creditAccounts.map(renderAccountRow)}
              </div>
            )}
          </section>

          {archivedAccounts.length > 0 ? (
            <section aria-label="Medios archivados" className="space-y-2">
              <h3 className="text-xs font-semibold uppercase tracking-wider text-[#64748B] px-1">
                Archivados ({archivedAccounts.length})
              </h3>
              <div className="space-y-2">
                {archivedAccounts.map((acc) => (
                  <Card
                    key={acc.id}
                    className="flex items-center justify-between gap-3 py-3"
                  >
                    <span className="text-sm text-[#475569] truncate">
                      {acc.name}
                    </span>
                    <Button
                      variant="secondary"
                      size="md"
                      onClick={() => void handleRestore(acc.id)}
                    >
                      <RotateCcw className="h-4 w-4" aria-hidden="true" />
                      <span>Restaurar</span>
                    </Button>
                  </Card>
                ))}
              </div>
            </section>
          ) : null}
        </div>
      )}

      <Sheet
        open={sheetOpen}
        onClose={() => setSheetOpen(false)}
        size="lg"
        title={editing ? 'Editar medio de pago' : 'Nuevo medio de pago'}
        description="Elige el nombre de tu cuenta (ej. Nequi, Bancolombia, Nu Crédito)."
      >
        <form onSubmit={(e) => void handleSubmit(e)} className="space-y-3">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 items-start">
            <TextField
              label="Nombre del medio de pago"
              placeholder="Ej. Nequi o Nu Crédito"
              value={name}
              onChange={(e) => setName(e.target.value)}
              required
            />

            <label className="block space-y-1.5">
              <span className="text-xs font-medium text-[#475569] block">
                Tipo base compatible
              </span>
              <select
                value={baseMethod}
                onChange={(e) => {
                  const next = e.target.value as PaymentMethod;
                  setBaseMethod(next);
                  setSupportsInstallments(next === 'credit_card');
                }}
                className="w-full min-h-11 md:min-h-10 rounded-2xl bg-[#F8FAFC] border border-slate-300 px-3.5 text-sm text-[#0F172A]"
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
            <label className="flex items-center gap-2.5 rounded-2xl border border-slate-200 bg-[#F8FAFC] px-3.5 py-2 text-xs text-[#0F172A] cursor-pointer">
              <input
                type="checkbox"
                checked={supportsInstallments}
                onChange={(e) => setSupportsInstallments(e.target.checked)}
                className="h-4 w-4 accent-[#0E6F55]"
              />
              <span>Habilitar compras en cuotas</span>
            </label>
          ) : null}

          <ColorSwatchPicker
            label="Color identificativo"
            value={color}
            onChange={setColor}
          />

          {formError ? (
            <p role="alert" className="text-xs font-medium text-[#DC2626]">
              {formError}
            </p>
          ) : null}

          <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-100">
            {editing ? (
              <div className="flex items-center gap-1.5">
                <Button
                  variant="secondary"
                  size="md"
                  disabled={busy}
                  onClick={() => void handleArchiveOrDelete('archive')}
                >
                  <Archive className="h-4 w-4" aria-hidden="true" />
                  <span>Archivar</span>
                </Button>
                {!editing.isSystem ? (
                  <Button
                    variant="danger"
                    size="md"
                    disabled={busy}
                    onClick={() => void handleArchiveOrDelete('delete')}
                  >
                    <Trash2 className="h-4 w-4" aria-hidden="true" />
                    <span>Eliminar</span>
                  </Button>
                ) : null}
              </div>
            ) : (
              <span />
            )}

            <Button type="submit" variant="primary" size="md" disabled={busy}>
              {busy ? 'Guardando…' : editing ? 'Guardar cambios' : 'Crear medio'}
            </Button>
          </div>
        </form>
      </Sheet>
    </div>
  );
}
