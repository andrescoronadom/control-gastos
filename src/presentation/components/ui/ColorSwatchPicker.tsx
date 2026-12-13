import { Check } from 'lucide-react';
import { useId } from 'react';

export interface ColorOption {
  hex: string;
  name: string;
}

export const COLOR_PALETTE: ColorOption[] = [
  { hex: '#38BDF8', name: 'Cian ejecutivo' },
  { hex: '#10B981', name: 'Esmeralda' },
  { hex: '#F59E0B', name: 'Ámbar' },
  { hex: '#EF4444', name: 'Rojo' },
  { hex: '#A855F7', name: 'Púrpura' },
  { hex: '#06B6D4', name: 'Turquesa' },
  { hex: '#64748B', name: 'Pizarra' },
  { hex: '#14B8A6', name: 'Verde azulado' },
  { hex: '#0EA5E9', name: 'Azul cielo' },
  { hex: '#EC4899', name: 'Rosa' },
  { hex: '#94A3B8', name: 'Gris claro' },
];

export interface ColorSwatchPickerProps {
  label?: string;
  value: string;
  onChange: (hex: string) => void;
}

export function ColorSwatchPicker({
  label = 'Color identificador',
  value,
  onChange,
}: ColorSwatchPickerProps) {
  const labelId = useId();

  return (
    <div className="space-y-1.5">
      <span id={labelId} className="block text-xs font-medium text-[#475569]">
        {label}
      </span>
      <div
        role="radiogroup"
        aria-labelledby={labelId}
        className="flex flex-wrap gap-2"
      >
        {COLOR_PALETTE.map((option) => {
          const selected = value.toUpperCase() === option.hex.toUpperCase();
          return (
            <button
              key={option.hex}
              type="button"
              role="radio"
              aria-checked={selected}
              aria-label={option.name}
              onClick={() => onChange(option.hex)}
              style={{ backgroundColor: option.hex }}
              className={[
                'h-11 w-11 md:h-9 md:w-9 rounded-xl flex items-center justify-center cursor-pointer transition-executive',
                selected
                  ? 'ring-2 ring-[#0F172A] ring-offset-2 ring-offset-white'
                  : 'opacity-85 hover:opacity-100',
              ].join(' ')}
            >
              {selected ? (
                <Check className="h-4 w-4 text-white stroke-[3]" aria-hidden="true" />
              ) : null}
            </button>
          );
        })}
      </div>
    </div>
  );
}
