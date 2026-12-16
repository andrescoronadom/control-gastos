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
      iconClass: 'pastel-lavender text-[#111315] pastel-tile-badge',
    },
    {
      to: `/escanear${queryString}`,
      title: 'Foto del ticket o comprobante',
      subtitle: 'Cámara o galería con lectura automática',
      icon: Camera,
      iconClass: 'pastel-aqua text-[#111315] pastel-tile-badge',
    },
    {
      to: `/importar-pdf${queryString}`,
      title: 'Resumen o factura en PDF',
      subtitle: 'Importa movimientos de tu tarjeta o factura digital',
      icon: FileText,
      iconClass: 'pastel-butter text-[#111315] pastel-tile-badge',
    },
    {
      to: `/gastos/nuevo${queryString}`,
      title: 'A mano',
      subtitle: 'Registra un gasto o un ingreso paso a paso',
      icon: PenLine,
      iconClass: 'bg-[#C4F82A] text-[#111315] text-on-lime',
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
              className="flex items-center gap-3.5 min-h-14 rounded-2xl border border-[#E6E8EC] bg-[#F7F8FA] hover:bg-[#F0F2F5] px-3.5 py-3 shadow-2xs transition-executive"
            >
              <span
                className={[
                  'h-10 w-10 rounded-full flex items-center justify-center shrink-0',
                  opt.iconClass,
                ].join(' ')}
              >
                <Icon className="h-5 w-5" aria-hidden="true" />
              </span>
              <div className="min-w-0">
                <p className="text-sm font-semibold text-[#111315]">
                  {opt.title}
                </p>
                <p className="text-xs text-[#525866] truncate">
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
