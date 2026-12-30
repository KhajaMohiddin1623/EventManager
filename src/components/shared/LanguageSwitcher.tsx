import { Globe } from 'lucide-react';
import { useLanguage } from '../../contexts/LanguageContext';
import { LANGUAGE_OPTIONS, type AppLanguage } from '../../lib/i18n';

/**
 * Sleek compact language selector shared across Login, Owner/Manager,
 * Staff Portal, and Presentation Lounge.
 */
export function LanguageSwitcher({
  variant = 'surface',
  className = '',
}: {
  variant?: 'surface' | 'dark';
  className?: string;
}) {
  const { lang, setLang, t } = useLanguage();

  const wrapperClass =
    variant === 'dark'
      ? 'border-champagne-400/25 bg-[#111110]/75 text-champagne-100 hover:border-champagne-300/60'
      : 'border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)]';

  const selectClass =
    variant === 'dark'
      ? 'bg-transparent text-champagne-100 focus:outline-none cursor-pointer text-[11px] font-medium'
      : 'bg-transparent text-[var(--text-primary)] focus:outline-none cursor-pointer text-xs font-medium';

  const optionClass =
    variant === 'dark' ? 'bg-[#131315] text-[#f5f3ef]' : 'bg-[var(--bg-surface)] text-[var(--text-primary)]';

  return (
    <label
      className={`inline-flex items-center gap-1.5 rounded-lg border px-2 py-1.5 transition-colors ${wrapperClass} ${className}`}
      title={t('common.language')}
    >
      <Globe className={`h-3.5 w-3.5 shrink-0 ${variant === 'dark' ? 'text-champagne-300' : 'text-[var(--text-muted)]'}`} />
      <select
        aria-label={t('common.language')}
        value={lang}
        onChange={(e) => setLang(e.target.value as AppLanguage)}
        className={selectClass}
      >
        {LANGUAGE_OPTIONS.map((opt) => (
          <option key={opt.code} value={opt.code} className={optionClass}>
            {opt.nativeLabel}
          </option>
        ))}
      </select>
    </label>
  );
}
