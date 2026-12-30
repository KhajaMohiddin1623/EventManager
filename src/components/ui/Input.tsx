import type { InputHTMLAttributes, SelectHTMLAttributes, TextareaHTMLAttributes } from 'react';

interface FieldWrapperProps {
  label?: string;
  error?: string;
  hint?: string;
  required?: boolean;
}

const baseInputClass =
  'w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 py-2 text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:border-champagne-500 focus:outline-none focus:ring-2 focus:ring-champagne-400/20 disabled:opacity-60 transition-colors';

export function Input({
  label,
  error,
  hint,
  required,
  className = '',
  id,
  ...props
}: InputHTMLAttributes<HTMLInputElement> & FieldWrapperProps) {
  const inputId = id ?? props.name;
  const isNumeric = props.type === 'number';
  const normalizedValue =
    isNumeric && (props.value === 0 || props.value === '0') ? '' : props.value;
  return (
    <div className="space-y-1">
      {label && (
        <label
          htmlFor={inputId}
          className="block text-xs font-medium text-slate-700 dark:text-slate-300"
        >
          {label} {required && <span className="text-rose-500">*</span>}
        </label>
      )}
      <input
        id={inputId}
        className={`${baseInputClass} ${error ? 'border-rose-500 focus:border-rose-500 focus:ring-rose-500/20' : ''} ${className}`}
        {...props}
        value={normalizedValue}
        placeholder={props.placeholder ?? (isNumeric ? '0' : undefined)}
      />
      {hint && !error && <p className="text-xs text-slate-500 dark:text-slate-400">{hint}</p>}
      {error && <p className="text-xs text-rose-600 dark:text-rose-400">{error}</p>}
    </div>
  );
}

export function Select({
  label,
  error,
  hint,
  required,
  className = '',
  id,
  children,
  ...props
}: SelectHTMLAttributes<HTMLSelectElement> & FieldWrapperProps) {
  const selectId = id ?? props.name;
  return (
    <div className="space-y-1">
      {label && (
        <label
          htmlFor={selectId}
          className="block text-xs font-medium text-slate-700 dark:text-slate-300"
        >
          {label} {required && <span className="text-rose-500">*</span>}
        </label>
      )}
      <select
        id={selectId}
        className={`${baseInputClass} ${error ? 'border-rose-500' : ''} ${className}`}
        {...props}
      >
        {children}
      </select>
      {hint && !error && <p className="text-xs text-slate-500 dark:text-slate-400">{hint}</p>}
      {error && <p className="text-xs text-rose-600 dark:text-rose-400">{error}</p>}
    </div>
  );
}

export function Textarea({
  label,
  error,
  hint,
  required,
  className = '',
  id,
  ...props
}: TextareaHTMLAttributes<HTMLTextAreaElement> & FieldWrapperProps) {
  const areaId = id ?? props.name;
  return (
    <div className="space-y-1">
      {label && (
        <label
          htmlFor={areaId}
          className="block text-xs font-medium text-slate-700 dark:text-slate-300"
        >
          {label} {required && <span className="text-rose-500">*</span>}
        </label>
      )}
      <textarea
        id={areaId}
        className={`${baseInputClass} min-h-[84px] ${error ? 'border-rose-500' : ''} ${className}`}
        {...props}
      />
      {hint && !error && <p className="text-xs text-slate-500 dark:text-slate-400">{hint}</p>}
      {error && <p className="text-xs text-rose-600 dark:text-rose-400">{error}</p>}
    </div>
  );
}
