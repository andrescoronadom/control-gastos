import { useId, type InputHTMLAttributes } from 'react';
import { AlertCircle } from 'lucide-react';
import type { CurrencyCode } from '../../../domain/models/common';
import {
  formatMoneyInputMask,
  getCurrencySymbol,
} from '../../../domain/services/money';

export interface MoneyInputProps
  extends Omit<
    InputHTMLAttributes<HTMLInputElement>,
    'id' | 'type' | 'value' | 'onChange' | 'inputMode'
  > {
  id?: string;
  label?: string;
  currency: CurrencyCode;
  value: string;
  onValueChange: (maskedValue: string) => void;
  variant?: 'hero' | 'field';
  helpText?: string;
  error?: string;
}

/**
 * Input monetario accesible alineado a la derecha con símbolo de divisa y máscara de miles.
 */
export function MoneyInput({
  id,
  label,
  currency,
  value,
  onValueChange,
  variant = 'field',
  placeholder = '0',
  helpText,
  error,
  className = '',
  ...props
}: MoneyInputProps) {
  const autoId = useId();
  const fieldId = id ?? autoId;
  const helpId = `${fieldId}-help`;
  const errorId = `${fieldId}-error`;
  const symbol = getCurrencySymbol(currency);
  const maskedValue = value ? formatMoneyInputMask(value, currency) : '';
  const isDecimalCurrency = currency !== 'COP';

  const describedBy = [helpText ? helpId : '', error ? errorId : '']
    .filter(Boolean)
    .join(' ');

  const isHero = variant === 'hero';

  return (
    <div className="space-y-1.5">
      {label ? (
        <label
          htmlFor={fieldId}
          className="block text-xs font-medium text-[#475569]"
        >
          {label}
        </label>
      ) : null}

      <div
        className={[
          'flex items-center gap-2 rounded-2xl bg-[#F8FAFC] border transition-executive focus-within:outline-2 focus-within:outline-[#0E6F55]',
          isHero ? 'min-h-12 px-4' : 'min-h-11 md:min-h-10 px-3.5',
          error ? 'border-[#DC2626]' : 'border-slate-300',
          className,
        ]
          .filter(Boolean)
          .join(' ')}
      >
        <span
          aria-hidden="true"
          className={[
            'font-mono-tabular font-semibold text-[#64748B] select-none shrink-0',
            isHero ? 'text-xl' : 'text-sm',
          ].join(' ')}
        >
          {symbol}
        </span>

        <input
          id={fieldId}
          type="text"
          inputMode={isDecimalCurrency ? 'decimal' : 'numeric'}
          placeholder={placeholder}
          value={maskedValue}
          onChange={(e) =>
            onValueChange(formatMoneyInputMask(e.target.value, currency))
          }
          aria-invalid={error ? 'true' : undefined}
          aria-describedby={describedBy || undefined}
          className={[
            'w-full bg-transparent text-right font-mono-tabular text-[#0F172A] placeholder:text-[#64748B] focus:outline-none',
            isHero ? 'text-2xl font-bold' : 'text-sm font-semibold',
          ].join(' ')}
          {...props}
        />
      </div>

      {helpText ? (
        <p id={helpId} className="text-xs text-[#64748B]">
          {helpText}
        </p>
      ) : null}

      {error ? (
        <p
          id={errorId}
          role="alert"
          className="inline-flex items-center gap-1.5 text-xs text-[#DC2626] font-medium"
        >
          <AlertCircle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          <span>{error}</span>
        </p>
      ) : null}
    </div>
  );
}
