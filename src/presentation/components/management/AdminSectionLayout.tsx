import type { ReactNode } from 'react';
import { Plus } from 'lucide-react';
import { Button } from '../ui/Button';
import { Card } from '../ui/Card';

export interface AdminSectionLayoutProps {
  description: string;
  countLabel: string;
  createLabel: string;
  onCreate: () => void;
  filterBar?: ReactNode;
  isLoading?: boolean;
  loadingLabel?: string;
  children: ReactNode;
  archivedSection?: ReactNode;
}

/**
 * Disposición unificada para las sub-secciones de administración rápida
 * (Categorías, Medios de pago, Recurrentes y Grupos de gastos).
 */
export function AdminSectionLayout({
  description,
  countLabel,
  createLabel,
  onCreate,
  filterBar,
  isLoading = false,
  loadingLabel = 'Cargando…',
  children,
  archivedSection,
}: AdminSectionLayoutProps) {
  return (
    <div className="space-y-4">
      <div className="rounded-3xl bg-white border border-[#E6E8EC]/80 p-3.5 shadow-[var(--shadow-card)] flex items-center justify-between gap-3">
        <div className="min-w-0 space-y-1">
          <span className="inline-flex items-center rounded-full bg-[#F4F5F7] px-2.5 py-0.5 text-[11px] font-semibold font-mono-tabular text-[#111315]">
            {countLabel}
          </span>
          <p className="text-xs text-[#525866]">{description}</p>
        </div>
        <Button
          variant="primary"
          size="sm"
          onClick={onCreate}
          className="shrink-0"
        >
          <Plus className="h-4 w-4" aria-hidden="true" />
          <span>{createLabel}</span>
        </Button>
      </div>

      {filterBar ? <div>{filterBar}</div> : null}

      {isLoading ? (
        <Card className="py-8 text-center text-sm text-[#868C98]">
          {loadingLabel}
        </Card>
      ) : (
        children
      )}

      {archivedSection ? archivedSection : null}
    </div>
  );
}
