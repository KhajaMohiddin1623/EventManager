import { useEffect, useMemo, useRef, useState } from 'react';
import { Check, Plus, Search, X } from 'lucide-react';
import type { InventoryItem } from '../../types/database';
import { getProperIngredientName, matchesIngredientSearch } from '../../lib/ingredientNames';

/**
 * Mobile-friendly searchable ingredient selector that always displays
 * clean proper English names while matching both English and regional terms.
 */
export function IngredientSearchPicker({
  items,
  value,
  onSelect,
  onCreateNewItem,
}: {
  items: InventoryItem[];
  value: string;
  onSelect: (item: InventoryItem) => void;
  onCreateNewItem?: (rawName: string) => Promise<void>;
}) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [creating, setCreating] = useState(false);
  const wrapperRef = useRef<HTMLDivElement | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);

  const selectedItem = items.find((i) => i.id === value) ?? null;
  const selectedProper = selectedItem ? getProperIngredientName(selectedItem.name) : '';

  useEffect(() => {
    const onOutside = (e: MouseEvent) => {
      if (wrapperRef.current && !wrapperRef.current.contains(e.target as Node)) {
        setOpen(false);
        setQuery('');
      }
    };
    document.addEventListener('mousedown', onOutside);
    return () => document.removeEventListener('mousedown', onOutside);
  }, []);

  const filtered = useMemo(() => {
    const matched = items.filter((item) => matchesIngredientSearch(item.name, query));
    return matched.sort((a, b) =>
      getProperIngredientName(a.name).localeCompare(getProperIngredientName(b.name))
    );
  }, [items, query]);

  const trimmedQuery = query.trim();
  const hasExactMatch =
    trimmedQuery.length > 0 &&
    items.some(
      (i) => getProperIngredientName(i.name).toLowerCase() === trimmedQuery.toLowerCase()
    );

  return (
    <div ref={wrapperRef} className="relative min-w-0">
      <div className="relative flex items-center">
        <Search className="pointer-events-none absolute left-2.5 h-3.5 w-3.5 text-[var(--text-muted)]" />
        <input
          ref={inputRef}
          type="text"
          value={open ? query : selectedProper ? `${selectedProper} (${selectedItem?.default_unit})` : ''}
          placeholder="Search ingredient..."
          onFocus={() => {
            setOpen(true);
            setQuery('');
          }}
          onChange={(e) => {
            setOpen(true);
            setQuery(e.target.value);
          }}
          onKeyDown={(e) => {
            if (e.key === 'Escape') {
              setOpen(false);
              setQuery('');
              inputRef.current?.blur();
            } else if (e.key === 'Enter' && open && filtered.length > 0) {
              e.preventDefault();
              onSelect(filtered[0]);
              setOpen(false);
              setQuery('');
              inputRef.current?.blur();
            }
          }}
          className="w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] py-2 pl-8 pr-7 text-xs text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:border-champagne-500 focus:outline-none focus:ring-2 focus:ring-champagne-400/20"
        />
        {open && query && (
          <button
            type="button"
            onClick={() => setQuery('')}
            className="absolute right-2 text-[var(--text-muted)] hover:text-[var(--text-primary)] cursor-pointer"
            aria-label="Clear search"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        )}
      </div>

      {open && (
        <div className="absolute left-0 right-0 z-50 mt-1 max-h-56 overflow-y-auto rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] shadow-xl">
          {filtered.length === 0 && !onCreateNewItem ? (
            <p className="px-3 py-3 text-center text-[11px] text-[var(--text-muted)]">
              No ingredient matches &ldquo;{query}&rdquo;.
            </p>
          ) : (
            <>
              {filtered.slice(0, 60).map((item) => {
                const proper = getProperIngredientName(item.name);
                const isSelected = item.id === value;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => {
                      onSelect(item);
                      setOpen(false);
                      setQuery('');
                    }}
                    className={`flex w-full items-center justify-between gap-2 px-3 py-2 text-left text-xs transition-colors cursor-pointer ${
                      isSelected
                        ? 'bg-champagne-50 text-champagne-800 dark:bg-champagne-950/60 dark:text-champagne-200 font-semibold'
                        : 'text-[var(--text-primary)] hover:bg-[var(--bg-subtle)]'
                    }`}
                  >
                    <span className="truncate">
                      {proper}{' '}
                      <span className="text-[10px] font-normal text-[var(--text-muted)]">
                        ({item.default_unit})
                      </span>
                    </span>
                    {isSelected && <Check className="h-3.5 w-3.5 shrink-0 text-champagne-600 dark:text-champagne-300" />}
                  </button>
                );
              })}

              {onCreateNewItem && trimmedQuery.length >= 2 && !hasExactMatch && (
                <button
                  type="button"
                  disabled={creating}
                  onClick={async () => {
                    setCreating(true);
                    try {
                      await onCreateNewItem(trimmedQuery);
                      setOpen(false);
                      setQuery('');
                    } finally {
                      setCreating(false);
                    }
                  }}
                  className="flex w-full items-center gap-1.5 border-t border-[var(--border-subtle)] bg-champagne-50/80 dark:bg-champagne-950/40 px-3 py-2.5 text-left text-xs font-semibold text-champagne-800 dark:text-champagne-200 hover:bg-champagne-100 dark:hover:bg-champagne-900/50 cursor-pointer disabled:opacity-50"
                >
                  <Plus className="h-3.5 w-3.5 shrink-0" />
                  <span className="truncate">
                    {creating
                      ? `Saving "${trimmedQuery}"...`
                      : `Add "${trimmedQuery}" to Inventory`}
                  </span>
                </button>
              )}
            </>
          )}
        </div>
      )}
    </div>
  );
}
