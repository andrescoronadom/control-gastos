import { useEffect, useState, type FormEvent } from 'react';
import { AlertCircle, Archive, Trash2 } from 'lucide-react';
import { DomainValidationError } from '../../../application/errors';
import {
  archiveCategory,
  createCategory,
  deleteCategory,
  updateCategory,
} from '../../../application/management/category-service';
import { useDatabase } from '../../../app/database-context';
import type { Category } from '../../../domain/models/category';
import type { CategoryScope } from '../../../domain/models/common';
import { Button } from '../ui/Button';
import { ColorSwatchPicker } from '../ui/ColorSwatchPicker';
import { ConfirmDialog } from '../ui/ConfirmDialog';
import { IconPicker } from '../ui/IconPicker';
import { SegmentedControl } from '../ui/SegmentedControl';
import { Sheet } from '../ui/Sheet';
import { TextField } from '../ui/TextField';

export interface CategoryFormSheetProps {
  open: boolean;
  category: Category | null;
  defaultScope?: CategoryScope;
  onClose: () => void;
  onSaved: (message: string) => void;
  onCreated?: (category: Category) => void;
}

const SCOPE_OPTIONS: Array<{ value: CategoryScope; label: string }> = [
  { value: 'personal', label: 'Personal' },
  { value: 'business', label: 'Emprendimiento' },
  { value: 'both', label: 'Ambos' },
];

export function CategoryFormSheet({
  open,
  category,
  defaultScope = 'both',
  onClose,
  onSaved,
  onCreated,
}: CategoryFormSheetProps) {
  const { repos } = useDatabase();
  const isEditing = Boolean(category);

  const [name, setName] = useState('');
  const [scope, setScope] = useState<CategoryScope>('both');
  const [color, setColor] = useState('#38BDF8');
  const [icon, setIcon] = useState('circle-ellipsis');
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

    if (category) {
      setName(category.name);
      setScope(category.scope);
      setColor(category.color);
      setIcon(category.icon);

      if (category.isSystem) {
        setCanDelete(false);
      } else {
        void repos.categories
          .countUsage(category.id)
          .then((count) => setCanDelete(count === 0))
          .catch(() => setCanDelete(false));
      }
    } else {
      setName('');
      setScope(defaultScope);
      setColor('#38BDF8');
      setIcon('package');
      setCanDelete(false);
    }
  }, [open, category, defaultScope, repos.categories]);

  function handleError(error: unknown) {
    if (error instanceof DomainValidationError) {
      setFieldErrors(error.fieldErrors ?? {});
      setFormError(error.message);
      return;
    }
    setFormError('Ocurrió un error al guardar la categoría. Intenta de nuevo.');
  }

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    setBusy(true);
    setFieldErrors({});
    setFormError(null);

    const payload = { name, scope, color, icon };

    try {
      if (category) {
        await updateCategory(repos, category.id, payload);
        onSaved('Categoría actualizada');
      } else {
        const created = await createCategory(repos, payload);
        onCreated?.(created);
        onSaved('Categoría guardada');
      }
      onClose();
    } catch (error) {
      handleError(error);
    } finally {
      setBusy(false);
    }
  }

  async function handleConfirmDanger() {
    if (!category || !confirmAction) return;
    setBusy(true);
    setFormError(null);
    try {
      if (confirmAction === 'archive') {
        await archiveCategory(repos, category.id);
        onSaved('Categoría archivada');
      } else {
        await deleteCategory(repos, category.id);
        onSaved('Categoría eliminada');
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
        title={isEditing ? 'Editar categoría' : 'Nueva categoría'}
        description="Clasifica tus compras personales y los rubros de tu emprendimiento."
      >
        <form onSubmit={handleSubmit} className="space-y-4">
          {formError ? (
            <div
              role="alert"
              className="flex items-start gap-2 rounded-2xl border border-red-200 bg-red-50 p-3 text-xs text-[#DC2626]"
            >
              <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" aria-hidden="true" />
              <span>{formError}</span>
            </div>
          ) : null}

          <TextField
            label="Nombre de la categoría"
            placeholder="Ej: Empaques navideños"
            value={name}
            onChange={(e) => setName(e.target.value)}
            error={fieldErrors.name}
            required
          />

          <SegmentedControl
            label="Ámbito"
            value={scope}
            options={SCOPE_OPTIONS}
            onChange={setScope}
          />

          <ColorSwatchPicker value={color} onChange={setColor} />

          <IconPicker value={icon} accentColor={color} onChange={setIcon} />

          <div className="pt-2">
            <Button type="submit" variant="primary" size="lg" fullWidth disabled={busy}>
              {busy
                ? 'Guardando...'
                : isEditing
                  ? 'Guardar cambios'
                  : 'Crear categoría'}
            </Button>
          </div>

          {isEditing && category && !category.isArchived ? (
            <div className="mt-4 pt-4 border-t border-red-200 space-y-2">
              <p className="text-xs font-semibold uppercase tracking-wider text-[#DC2626]">
                Zona de riesgo
              </p>
              <div className="flex flex-col sm:flex-row gap-2">
                <Button
                  variant="secondary"
                  size="md"
                  fullWidth
                  disabled={busy}
                  onClick={() => setConfirmAction('archive')}
                  className="border-amber-300 text-[#D97706] hover:bg-amber-50"
                >
                  <Archive className="h-4 w-4" aria-hidden="true" />
                  <span>Archivar categoría</span>
                </Button>
                {canDelete ? (
                  <Button
                    variant="danger"
                    size="md"
                    fullWidth
                    disabled={busy}
                    onClick={() => setConfirmAction('delete')}
                  >
                    <Trash2 className="h-4 w-4" aria-hidden="true" />
                    <span>Eliminar categoría</span>
                  </Button>
                ) : null}
              </div>
            </div>
          ) : null}
        </form>
      </Sheet>

      <ConfirmDialog
        open={confirmAction !== null}
        title={
          confirmAction === 'delete'
            ? '¿Eliminar categoría permanentemente?'
            : '¿Archivar esta categoría?'
        }
        description={
          confirmAction === 'delete'
            ? `La categoría "${category?.name ?? ''}" se eliminará porque aún no tiene movimientos asociados.`
            : `La categoría "${category?.name ?? ''}" dejará de mostrarse en nuevos registros, pero se conservarán los gastos previos.`
        }
        confirmLabel={confirmAction === 'delete' ? 'Eliminar' : 'Archivar'}
        busy={busy}
        onCancel={() => setConfirmAction(null)}
        onConfirm={handleConfirmDanger}
      />
    </>
  );
}
