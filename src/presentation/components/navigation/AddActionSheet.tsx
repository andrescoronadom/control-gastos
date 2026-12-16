import { Camera, FileText, Mic, PenLine } from 'lucide-react';
import { Link } from 'react-router-dom';
import { Sheet } from '../ui/Sheet';

export interface AddActionSheetProps {
  open: boolean;
  onClose: () => void;
  queryString?: string;
}

export function AddActionSheet({
  open,
  onClose,
  queryString = '',
}: AddActionSheetProps) {
  const options = [
    {
      to: `/asistente${queryString}`,
      title: 'Por voz o escribiendo',
      subtitle: 'Escríbelo o díctalo en tus palabras (ej. almuerzo 35.000)',
      icon: Mic,
      iconClass: 'bg-emerald-50 text-[#0E6F55]',
    },
    {
      to: `/escanear${queryString}`,
      title: 'Foto del ticket o comprobante',
      subtitle: 'Cámara o galería con lectura automática',
      icon: Camera,
      iconClass: 'bg-sky-50 text-[#0284C7]',
    },
    {
      to: `/importar-pdf${queryString}`,
      title: 'Resumen o factura en PDF',
      subtitle: 'Importa movimientos de tu tarjeta o factura digital',
      icon: FileText,
      iconClass: 'bg-amber-50 text-[#D97706]',
    },
    {
      to: `/gastos/nuevo${queryString}`,
      title: 'A mano',
      subtitle: 'Registra un gasto o un ingreso paso a paso',
      icon: PenLine,
      iconClass: 'bg-[#0E6F55] text-white',
    },
  ];

  return (
    <Sheet
      open={open}
      onClose={onClose}
      title="Agregar movimiento"
      description="Elige cómo quieres registrar tu gasto o ingreso."
    >
      <div className="space-y-2.5">
        {options.map((opt) => {
          const Icon = opt.icon;
          return (
            <Link
              key={opt.to}
              to={opt.to}
              onClick={onClose}
              className="flex items-center gap-3.5 min-h-14 rounded-2xl border border-slate-200/90 bg-white hover:bg-slate-50 px-3.5 py-3 shadow-[0_1px_4px_rgba(15,23,42,0.03)] transition-executive"
            >
              <span
                className={[
                  'h-10 w-10 rounded-2xl flex items-center justify-center shrink-0',
                  opt.iconClass,
                ].join(' ')}
              >
                <Icon className="h-5 w-5" aria-hidden="true" />
              </span>
              <div className="min-w-0">
                <p className="text-sm font-semibold text-[#0F172A]">
                  {opt.title}
                </p>
                <p className="text-xs text-[#64748B] truncate">
                  {opt.subtitle}
                </p>
              </div>
            </Link>
          );
        })}
      </div>
    </Sheet>
  );
}
