import { useEffect, useState, type FormEvent } from 'react';
import { AlertCircle, Archive, Star, Trash2 } from 'lucide-react';
import { DomainValidationError } from '../../../application/errors';
import {
  archiveGroup,
  createGroup,
  deleteGroup,
  setDefaultGroup,
  updateGroup,
} from '../../../application/management/group-service';
import { useDatabase } from '../../../app/database-context';
import type { GroupKind } from '../../../domain/models/common';
import type { ExpenseGroup } from '../../../domain/models/group';
import { Button } from '../ui/Button';
import { ColorSwatchPicker } from '../ui/ColorSwatchPicker';
import { ConfirmDialog } from '../ui/ConfirmDialog';
import { IconPicker } from '../ui/IconPicker';
import { SegmentedControl } from '../ui/SegmentedControl';
import { Sheet } from '../ui/Sheet';
import { TextField } from '../ui/TextField';

export interface GroupFormSheetProps {
  open: boolean;
  group: ExpenseGroup | null;
  onClose: () => void;
  onSaved: (message: string) => void;
}

const KIND_OPTIONS: Array<{ value: GroupKind; label: string }> = [
  { value: 'personal', label: 'Personal' },
  { value: 'business', label: 'Emprendimiento' },
  { value: 'event', label: 'Evento' },
];

export function GroupFormSheet({
  open,
  group,
  onClose,
  onSaved,
}: GroupFormSheetProps) {
  const { repos } = useDatabase();
  const isEditing = Boolean(group);

  const [name, setName] = useState('');
  const [groupKind, setGroupKind] = useState<GroupKind>('personal');
  const [color, setColor] = useState('#38BDF8');
  const [icon, setIcon] = useState('wallet');
  const [description, setDescription] = useState('');
  const [startsOn, setStartsOn] = useState('');
  const [endsOn, setEndsOn] = useState('');
  const [canDelete, setCanDelete] = useState(false);

  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [confirmAction, setConfirmAction] = useState<'archive' | 'delete' | null>(
    null,
  );

  useEffect(() => {
    if (!open) return;

    setFieldErrors({});
    setFormError(null);
    setConfirmAction(null);

    if (group) {
      setName(group.name);
      setGroupKind(group.groupKind);
      setColor(group.color);
      setIcon(group.icon);
      setDescription(group.description ?? '');
      setStartsOn(group.startsOn ?? '');
      setEndsOn(group.endsOn ?? '');

      if (group.isDefault) {
        setCanDelete(false);
      } else {
        void repos.groups
          .countUsage(group.id)
          .then((count) => setCanDelete(count === 0))
          .catch(() => setCanDelete(false));
      }
    } else {
      setName('');
      setGroupKind('personal');
      setColor('#38BDF8');
      setIcon('wallet');
      setDescription('');
      setStartsOn('');
      setEndsOn('');
      setCanDelete(false);
    }
  }, [open, group, repos.groups]);

  function handleError(error: unknown) {
    if (error instanceof DomainValidationError) {
      setFieldErrors(error.fieldErrors ?? {});
      setFormError(error.message);
      return;
    }
    setFormError('Ocurrió un error al guardar el grupo. Intenta de nuevo.');
  }

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    setBusy(true);
    setFieldErrors({});
    setFormError(null);

    const payload = {
      name,
      groupKind,
      color,
      icon,
      description,
      startsOn: groupKind === 'event' ? startsOn : undefined,
      endsOn: groupKind === 'event' ? endsOn : undefined,
    };

    try {
      if (group) {
        await updateGroup(repos, group.id, payload);
        onSaved('Grupo actualizado');
      } else {
        await createGroup(repos, payload);
        onSaved('Grupo guardado');
      }
      onClose();
    } catch (error) {
      handleError(error);
    } finally {
      setBusy(false);
    }
  }

  async function handleSetDefault() {
    if (!group) return;
    setBusy(true);
    setFormError(null);
    try {
      await setDefaultGroup(repos, group.id);
      onSaved('Grupo predeterminado actualizado');
      onClose();
    } catch (error) {
      handleError(error);
    } finally {
      setBusy(false);
    }
  }

  async function handleConfirmDanger() {
    if (!group || !confirmAction) return;
    setBusy(true);
    setFormError(null);
    try {
      if (confirmAction === 'archive') {
        await archiveGroup(repos, group.id);
        onSaved('Grupo archivado');
      } else {
        await deleteGroup(repos, group.id);
        onSaved('Grupo eliminado');
      }
      setConfirmAction(null);
      onClose();
    } catch (error) {
      setConfirmAction(null);
      handleError(error);
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <Sheet
        open={open}
        onClose={onClose}
        size="lg"
        title={isEditing ? 'Editar grupo' : 'Nuevo grupo'}
        description="Separa tus gastos personales, del emprendimiento o de eventos especiales."
      >
        <form onSubmit={handleSubmit} className="space-y-3">
          {formError ? (
            <div
              role="alert"
              className="flex items-start gap-2 rounded-2xl border border-red-200 bg-red-50 p-2.5 text-xs text-[#DC2626]"
            >
              <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" aria-hidden="true" />
              <span>{formError}</span>
            </div>
          ) : null}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <TextField
              label="Nombre del grupo"
              placeholder="Ej: Gastos Cumpleaños"
              value={name}
              onChange={(e) => setName(e.target.value)}
              error={fieldErrors.name}
              required
            />

            <TextField
              label="Descripción breve (opcional)"
              placeholder="Ej: Compras de temporada o eventos"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              error={fieldErrors.description}
            />
          </div>

          <SegmentedControl
            label="Tipo de grupo"
            value={groupKind}
            options={KIND_OPTIONS}
            onChange={setGroupKind}
          />

          <ColorSwatchPicker value={color} onChange={setColor} />

          <IconPicker value={icon} accentColor={color} onChange={setIcon} />

          {groupKind === 'event' ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 rounded-2xl bg-[#F8FAFC] border border-slate-200 p-2.5">
              <TextField
                label="Fecha inicial (opcional)"
                type="date"
                value={startsOn}
                onChange={(e) => setStartsOn(e.target.value)}
                error={fieldErrors.startsOn}
              />
              <TextField
                label="Fecha final (opcional)"
                type="date"
                value={endsOn}
                onChange={(e) => setEndsOn(e.target.value)}
                error={fieldErrors.endsOn}
              />
            </div>
          ) : null}

          <div className="pt-2 border-t border-slate-100 flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-1.5">
              {isEditing && group && !group.isDefault && !group.isArchived ? (
                <Button
                  variant="secondary"
                  size="md"
                  disabled={busy}
                  onClick={handleSetDefault}
                >
                  <Star className="h-4 w-4 text-[#F59E0B]" aria-hidden="true" />
                  <span>Usar como predeterminado</span>
                </Button>
              ) : null}
              {isEditing && group && !group.isArchived ? (
                <>
                  <Button
                    variant="secondary"
                    size="md"
                    disabled={busy}
                    onClick={() => setConfirmAction('archive')}
                    className="border-amber-300 text-[#D97706] hover:bg-amber-50"
                  >
                    <Archive className="h-4 w-4" aria-hidden="true" />
                    <span>Archivar grupo</span>
                  </Button>
                  {canDelete ? (
                    <Button
                      variant="danger"
                      size="md"
                      disabled={busy}
                      onClick={() => setConfirmAction('delete')}
                    >
                      <Trash2 className="h-4 w-4" aria-hidden="true" />
                      <span>Eliminar grupo</span>
                    </Button>
                  ) : null}
                </>
              ) : null}
            </div>

            <Button type="submit" variant="primary" size="md" disabled={busy}>
              {busy ? 'Guardando...' : isEditing ? 'Guardar cambios' : 'Crear grupo'}
            </Button>
          </div>
        </form>
      </Sheet>

      <ConfirmDialog
        open={confirmAction !== null}
        title={
          confirmAction === 'delete'
            ? '¿Eliminar grupo permanentemente?'
            : '¿Archivar este grupo?'
        }
        description={
          confirmAction === 'delete'
            ? `El grupo "${group?.name ?? ''}" se eliminará porque aún no tiene movimientos asociados.`
            : `El grupo "${group?.name ?? ''}" dejará de mostrarse al registrar nuevos gastos, pero conservarás todo su historial.`
        }
        confirmLabel={confirmAction === 'delete' ? 'Eliminar' : 'Archivar'}
        busy={busy}
        onCancel={() => setConfirmAction(null)}
        onConfirm={handleConfirmDanger}
      />
    </>
  );
}
