import { useLiveQuery } from 'dexie-react-hooks';
import { useState, type FormEvent } from 'react';
import { ArrowRight, Hash, Pencil, Plus, Trash2 } from 'lucide-react';
import { Link } from 'react-router-dom';
import { useDatabase } from '../../../app/database-context';
import { DomainValidationError } from '../../../application/errors';
import {
  createTag,
  deleteTag,
  listTagsWithCounts,
  renameTag,
} from '../../../application/management/tag-service';
import { Button } from '../ui/Button';
import { Card } from '../ui/Card';

export interface TagsSectionProps {
  onFeedback: (msg: string) => void;
  onError: (msg: string) => void;
}

export function TagsSection({ onFeedback, onError }: TagsSectionProps) {
  const { db } = useDatabase();
  const tags = useLiveQuery(() => listTagsWithCounts(db), [db]) ?? [];

  const [newTagInput, setNewTagInput] = useState('');
  const [renamingTag, setRenamingTag] = useState<string | null>(null);
  const [renameValue, setRenameValue] = useState('');

  async function handleCreateTag(e: FormEvent) {
    e.preventDefault();
    try {
      const created = await createTag(db, newTagInput);
      setNewTagInput('');
      onFeedback(`Etiqueta #${created} creada`);
    } catch (err) {
      onError(
        err instanceof DomainValidationError
          ? err.message
          : 'No pudimos crear la etiqueta.',
      );
    }
  }

  async function handleConfirmRename(oldTag: string) {
    try {
      const next = await renameTag(db, oldTag, renameValue);
      setRenamingTag(null);
      setRenameValue('');
      onFeedback(`Etiqueta renombrada a #${next}`);
    } catch (err) {
      onError(
        err instanceof DomainValidationError
          ? err.message
          : 'No pudimos renombrar la etiqueta.',
      );
    }
  }

  async function handleDelete(tag: string) {
    try {
      await deleteTag(db, tag);
      onFeedback(`Etiqueta #${tag} eliminada`);
    } catch {
      onError('No pudimos eliminar la etiqueta.');
    }
  }

  return (
    <div className="space-y-4">
      <Card className="space-y-3">
        <form
          onSubmit={(e) => void handleCreateTag(e)}
          className="flex items-end gap-2"
        >
          <label className="flex-1 space-y-1">
            <span className="text-xs font-semibold text-[#475569]">
              Nueva etiqueta (#)
            </span>
            <input
              type="text"
              placeholder="Ej. deducible o reembolsable"
              value={newTagInput}
              onChange={(e) => setNewTagInput(e.target.value)}
              className="w-full min-h-11 rounded-2xl bg-[#F8FAFC] border border-slate-300 px-3.5 text-sm text-[#0F172A]"
            />
          </label>
          <Button type="submit" variant="primary" size="md">
            <Plus className="h-4 w-4" aria-hidden="true" />
            <span>Crear</span>
          </Button>
        </form>
      </Card>

      {tags.length === 0 ? (
        <Card className="py-8 text-center space-y-2">
          <Hash className="h-6 w-6 mx-auto text-[#64748B]" aria-hidden="true" />
          <p className="text-sm font-medium text-[#0F172A]">
            Sin etiquetas creadas
          </p>
          <p className="text-xs text-[#64748B]">
            Usa etiquetas transversales como #deducible o #reembolsable para
            cruzar gastos entre grupos.
          </p>
        </Card>
      ) : (
        <div className="space-y-2">
          {tags.map((item) => (
            <Card key={item.tag} className="space-y-2 p-3.5">
              {renamingTag === item.tag ? (
                <div className="flex flex-wrap items-center gap-2">
                  <input
                    type="text"
                    value={renameValue}
                    onChange={(e) => setRenameValue(e.target.value)}
                    aria-label={`Nuevo nombre para #${item.tag}`}
                    className="flex-1 min-h-10 rounded-xl border border-slate-300 bg-white px-3 text-sm text-[#0F172A]"
                  />
                  <Button
                    variant="primary"
                    size="md"
                    onClick={() => void handleConfirmRename(item.tag)}
                  >
                    Guardar
                  </Button>
                  <Button
                    variant="secondary"
                    size="md"
                    onClick={() => setRenamingTag(null)}
                  >
                    Cancelar
                  </Button>
                </div>
              ) : (
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <p className="text-sm font-semibold text-[#0F172A]">
                      #{item.tag}
                    </p>
                    <p className="text-xs text-[#64748B] font-mono-tabular">
                      {item.usageCount}{' '}
                      {item.usageCount === 1 ? 'gasto' : 'gastos'}
                    </p>
                  </div>

                  <div className="flex items-center gap-1.5">
                    <Link
                      to={`/movimientos?tag=${encodeURIComponent(item.tag)}`}
                      className="inline-flex items-center gap-1 min-h-9 px-3 rounded-xl bg-emerald-50 text-xs font-semibold text-[#0E6F55] hover:bg-emerald-100/70"
                    >
                      <span>Ver</span>
                      <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                    </Link>
                    <Button
                      variant="secondary"
                      size="md"
                      aria-label={`Renombrar #${item.tag}`}
                      onClick={() => {
                        setRenamingTag(item.tag);
                        setRenameValue(item.tag);
                      }}
                    >
                      <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                    </Button>
                    <Button
                      variant="secondary"
                      size="md"
                      aria-label={`Eliminar #${item.tag}`}
                      onClick={() => void handleDelete(item.tag)}
                      className="text-[#DC2626]"
                    >
                      <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                    </Button>
                  </div>
                </div>
              )}
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
