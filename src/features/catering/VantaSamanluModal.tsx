import { useMemo, useState } from 'react';
import { FileDown, Minus, Plus, Search } from 'lucide-react';
import {
  countFilledUtensils,
  DISPOSABLE_AND_SUPPLY_SLIP_IDS,
  FUEL_AND_WATER_SLIP_IDS,
  getSlipRowLabel,
  SLIP_ROWS,
} from '../../lib/cateringSlipTemplate';
import type { SupportedKitchenLanguage } from '../../lib/cateringTranslations';
import { Button } from '../../components/ui/Button';
import { Modal } from '../../components/ui/Modal';

type ManualScope = 'all_manual' | 'fuel' | 'utensils' | 'supplies';

const FUEL_SET = new Set<string>(FUEL_AND_WATER_SLIP_IDS);
const SUPPLY_SET = new Set<string>(DISPOSABLE_AND_SUPPLY_SLIP_IDS);

const FUEL_ROWS = SLIP_ROWS.filter((r) => FUEL_SET.has(r.id));
const UTENSIL_ROWS = SLIP_ROWS.filter((r) => r.section === 'utensils');
const SUPPLY_ROWS = SLIP_ROWS.filter((r) => SUPPLY_SET.has(r.id));
const ALL_MANUAL_ROWS = [...FUEL_ROWS, ...UTENSIL_ROWS, ...SUPPLY_ROWS];

function getManualBadge(rowId: string): string {
  if (FUEL_SET.has(rowId)) return 'Fuel & Water';
  if (SUPPLY_SET.has(rowId)) return 'Supplies';
  return 'Vanta Samanlu';
}

function stepUtensilValue(current: string | undefined, delta: number): string {
  const parsed = Number.parseFloat((current ?? '').trim());
  const base = Number.isFinite(parsed) ? parsed : 0;
  const next = Math.max(0, Math.round((base + delta) * 100) / 100);
  return next === 0 ? '' : String(next);
}

export function VantaSamanluGrid({
  language,
  utensilCounts,
  onChangeCount,
  compact = false,
}: {
  language: SupportedKitchenLanguage;
  utensilCounts: Record<string, string>;
  onChangeCount: (rowId: string, value: string) => void;
  compact?: boolean;
}) {
  const [scope, setScope] = useState<ManualScope>('all_manual');
  const [search, setSearch] = useState('');

  const rows = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (q) {
      return ALL_MANUAL_ROWS.filter(
        (r) =>
          r.english.toLowerCase().includes(q) ||
          r.telugu.toLowerCase().includes(q) ||
          r.hindi.toLowerCase().includes(q) ||
          r.urdu.toLowerCase().includes(q) ||
          r.aliases.some((a) => a.includes(q))
      );
    }
    if (scope === 'fuel') return FUEL_ROWS;
    if (scope === 'utensils') return UTENSIL_ROWS;
    if (scope === 'supplies') return SUPPLY_ROWS;
    return ALL_MANUAL_ROWS;
  }, [scope, search]);

  const filterPills: Array<{ id: ManualScope; label: string }> = [
    { id: 'all_manual', label: `All (${ALL_MANUAL_ROWS.length})` },
    { id: 'fuel', label: `Fuel & Water (${FUEL_ROWS.length})` },
    { id: 'utensils', label: `Vanta Samanlu (${UTENSIL_ROWS.length})` },
    { id: 'supplies', label: `Disposables & Packing (${SUPPLY_ROWS.length})` },
  ];

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap gap-1.5">
          {filterPills.map((pill) => (
            <button
              key={pill.id}
              type="button"
              onClick={() => setScope(pill.id)}
              className={`rounded-full px-3 py-1 text-xs font-semibold transition-colors cursor-pointer ${
                scope === pill.id
                  ? 'bg-amber-700 text-white'
                  : 'bg-[var(--bg-subtle)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
              }`}
            >
              {pill.label}
            </button>
          ))}
        </div>

        <div className="relative min-w-[200px] flex-1 sm:max-w-[260px]">
          <Search className="pointer-events-none absolute left-2.5 top-2 h-3.5 w-3.5 text-slate-400" />
          <input
            type="text"
            placeholder="Search deasal, pullalu, deksha, plates..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] py-1.5 pl-8 pr-3 text-xs focus:border-amber-600 focus:outline-none"
          />
        </div>
      </div>

      <div
        className={`grid grid-cols-1 gap-2 sm:grid-cols-2 ${
          compact
            ? 'max-h-[360px] overflow-y-auto pr-1'
            : 'lg:grid-cols-3 max-h-[460px] overflow-y-auto pr-1'
        }`}
      >
        {rows.map((row) => {
          const val = utensilCounts[row.id] ?? '';
          const isFilled = val.trim() !== '' && val.trim() !== '0';
          const primaryLabel = getSlipRowLabel(row, language);

          return (
            <div
              key={row.id}
              className={`flex items-center justify-between gap-2 rounded-xl border px-3 py-2 transition-colors ${
                isFilled
                  ? 'border-emerald-500/70 bg-emerald-50/40 dark:bg-emerald-950/20'
                  : 'border-[var(--border-subtle)] bg-[var(--bg-surface)]'
              }`}
            >
              <div className="min-w-0">
                <p className="truncate text-xs font-semibold text-[var(--text-primary)]">
                  {primaryLabel}
                </p>
                <div className="flex items-center gap-1.5 truncate text-[10px] text-[var(--text-muted)]">
                  {primaryLabel !== row.english && <span className="truncate">{row.english}</span>}
                  <span>· {getManualBadge(row.id)}</span>
                </div>
              </div>

              <div className="flex shrink-0 items-center gap-1">
                <button
                  type="button"
                  aria-label={`Decrease ${row.english}`}
                  onClick={() => onChangeCount(row.id, stepUtensilValue(val, -1))}
                  className="flex h-7 w-7 items-center justify-center rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-subtle)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] cursor-pointer"
                >
                  <Minus className="h-3 w-3" />
                </button>
                <input
                  type="text"
                  placeholder="0"
                  aria-label={row.english}
                  value={val}
                  onChange={(e) => onChangeCount(row.id, e.target.value)}
                  className="h-7 w-14 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-1 text-center font-mono-num text-xs font-bold focus:border-amber-600 focus:outline-none"
                />
                <button
                  type="button"
                  aria-label={`Increase ${row.english}`}
                  onClick={() => onChangeCount(row.id, stepUtensilValue(val, 1))}
                  className="flex h-7 w-7 items-center justify-center rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-subtle)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] cursor-pointer"
                >
                  <Plus className="h-3 w-3" />
                </button>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

export function VantaSamanluPromptModal({
  open,
  onClose,
  language,
  utensilCounts,
  onChangeCount,
  onConfirmDownload,
}: {
  open: boolean;
  onClose: () => void;
  language: SupportedKitchenLanguage;
  utensilCounts: Record<string, string>;
  onChangeCount: (rowId: string, value: string) => void;
  onConfirmDownload: () => void;
}) {
  const filledCount = countFilledUtensils(utensilCounts);

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Fuel, Supplies & Vanta Samanlu (వంట సామాన్లు)"
      subtitle="Provisions & vegetables are already calculated from your menu. Enter quantities only for non-calculated items like Diesel, Pullalu, Gas, Plates & Utensils."
      maxWidthClass="max-w-4xl"
    >
      <div className="space-y-4">
        <VantaSamanluGrid
          language={language}
          utensilCounts={utensilCounts}
          onChangeCount={onChangeCount}
          compact
        />

        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[var(--border-subtle)] pt-3">
          <p className="text-xs text-[var(--text-muted)]">
            {filledCount > 0
              ? `${filledCount} item(s) filled`
              : 'Leave blank if you want to fill them by hand on the printed slip.'}
          </p>
          <div className="flex items-center gap-2">
            <Button type="button" variant="outline" onClick={onConfirmDownload}>
              {filledCount > 0 ? 'Download PDF' : 'Skip & Download PDF'}
            </Button>
            {filledCount > 0 && (
              <Button
                type="button"
                icon={<FileDown className="h-4 w-4" />}
                onClick={onConfirmDownload}
              >
                Download PDF ({filledCount} filled)
              </Button>
            )}
          </div>
        </div>
      </div>
    </Modal>
  );
}
