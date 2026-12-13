import { useId, type InputHTMLAttributes } from 'react';
import { AlertCircle } from 'lucide-react';

export interface TextFieldProps
  extends Omit<InputHTMLAttributes<HTMLInputElement>, 'id'> {
  id?: string;
  label: string;
  helpText?: string;
  error?: string;
}

export function TextField({
  id,
  label,
  helpText,
  error,
  className = '',
  ...props
}: TextFieldProps) {
  const autoId = useId();
  const fieldId = id ?? autoId;
  const helpId = `${fieldId}-help`;
  const errorId = `${fieldId}-error`;

  const describedBy = [helpText ? helpId : '', error ? errorId : '']
    .filter(Boolean)
    .join(' ');

  return (
    <div className="space-y-1.5">
      <label
        htmlFor={fieldId}
        className="block text-xs font-medium text-[#475569]"
      >
        {label}
      </label>
      <input
        id={fieldId}
        aria-invalid={error ? 'true' : undefined}
        aria-describedby={describedBy || undefined}
        className={[
          'w-full min-h-11 md:min-h-10 rounded-2xl bg-[#F8FAFC] px-3.5 text-sm text-[#0F172A] placeholder:text-[#64748B]',
          'border focus:outline-2 focus:outline-[#0E6F55]',
          error ? 'border-[#DC2626]' : 'border-slate-300',
          className,
        ]
          .filter(Boolean)
          .join(' ')}
        {...props}
      />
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
