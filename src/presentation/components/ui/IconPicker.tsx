import { useId } from 'react';
import { ICON_OPTIONS } from './icon-registry';

export interface IconPickerProps {
  label?: string;
  value: string;
  accentColor?: string;
  onChange: (iconName: string) => void;
}

export function IconPicker({
  label = 'Ícono',
  value,
  accentColor = '#141517',
  onChange,
}: IconPickerProps) {
  const labelId = useId();

  return (
    <div className="space-y-1.5">
      <span id={labelId} className="block text-xs font-medium text-[#525866]">
        {label}
      </span>
      <div
        role="radiogroup"
        aria-labelledby={labelId}
        className="grid grid-cols-6 sm:grid-cols-9 gap-1.5"
      >
        {ICON_OPTIONS.map((item) => {
          const Icon = item.icon;
          const selected = value === item.id;
          return (
            <button
              key={item.id}
              type="button"
              role="radio"
              aria-checked={selected}
              aria-label={item.label}
              onClick={() => onChange(item.id)}
              style={selected ? { borderColor: accentColor } : undefined}
              className={[
                'min-h-9 md:min-h-8 rounded-xl flex items-center justify-center border cursor-pointer transition-executive',
                selected
                  ? 'bg-white text-[#111315] border-2 shadow-xs'
                  : 'bg-[#F4F5F7] border-[#E6E8EC] text-[#868C98] hover:text-[#111315]',
              ].join(' ')}
            >
              <Icon
                className="h-4 w-4"
                style={selected ? { color: accentColor } : undefined}
                aria-hidden="true"
              />
            </button>
          );
        })}
      </div>
    </div>
  );
}
