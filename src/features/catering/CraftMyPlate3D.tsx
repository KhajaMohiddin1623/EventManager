import { useMemo, useState } from 'react';
import {
  Box,
  Check,
  Film,
  Plus,
  RotateCcw,
  Search,
  ShoppingBag,
} from 'lucide-react';
import type { CatalogItem, Recipe } from '../../types/database';
import {
  calculateCraftedPlateCost,
  resolveDishImage,
  resolveRecipePlatePrice,
} from '../../lib/visualAssets';
import { formatCurrency } from '../../lib/formatters';
import { Button } from '../../components/ui/Button';
import { Input } from '../../components/ui/Input';
import { BanquetVideoShowcase } from './BanquetVideoShowcase';
import { FeastShowcase3D } from './FeastShowcase3D';

interface PlateSlotItem {
  recipe: Recipe;
  price: number;
}

export function CraftMyPlate3D({
  recipes,
  catalogItems = [],
  guestCount,
  currencySymbol,
  currencyCode,
  eventLabel,
  canAddToEvent = false,
  onAddCraftedPlate,
}: {
  recipes: Recipe[];
  catalogItems?: CatalogItem[];
  guestCount: number;
  currencySymbol: string;
  currencyCode: string;
  eventLabel?: string;
  canAddToEvent?: boolean;
  onAddCraftedPlate?: (payload: {
    plateName: string;
    perPlatePrice: number;
    selectedRecipes: Recipe[];
  }) => Promise<void>;
}) {
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [lastSelectedDishId, setLastSelectedDishId] = useState<string | null>(null);
  const [studioMode, setStudioMode] = useState<'3d' | 'reel'>('3d');
  const [search, setSearch] = useState('');
  const [isDragOver, setIsDragOver] = useState(false);
  const [plateName, setPlateName] = useState('Custom Banquet Plate');
  const [saving, setSaving] = useState(false);

  const filteredRecipes = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return recipes;
    return recipes.filter(
      (r) => r.name.toLowerCase().includes(q) || r.category.toLowerCase().includes(q)
    );
  }, [recipes, search]);

  const selectedItems: PlateSlotItem[] = useMemo(() => {
    return selectedIds
      .map((id) => recipes.find((r) => r.id === id))
      .filter((r): r is Recipe => Boolean(r))
      .map((recipe) => ({
        recipe,
        price: resolveRecipePlatePrice(recipe, catalogItems),
      }));
  }, [selectedIds, recipes, catalogItems]);

  const totals = useMemo(
    () => calculateCraftedPlateCost(selectedItems, guestCount),
    [selectedItems, guestCount]
  );

  const toggleDish = (recipeId: string) => {
    setSelectedIds((prev) => {
      if (prev.includes(recipeId)) {
        return prev.filter((id) => id !== recipeId);
      }
      setLastSelectedDishId(recipeId);
      return [...prev, recipeId];
    });
  };

  const addDishById = (recipeId: string) => {
    setSelectedIds((prev) => (prev.includes(recipeId) ? prev : [...prev, recipeId]));
    setLastSelectedDishId(recipeId);
  };

  const handleSaveToEvent = async () => {
    if (!onAddCraftedPlate || selectedItems.length === 0) return;
    setSaving(true);
    try {
      await onAddCraftedPlate({
        plateName: plateName.trim() || `Custom Plate (${selectedItems.length} Dishes)`,
        perPlatePrice: totals.perPlateCost,
        selectedRecipes: selectedItems.map((i) => i.recipe),
      });
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="grid grid-cols-1 gap-5 xl:grid-cols-12">
      {/* Left: Real-Photo Dish Picker (Drag or Click) */}
      <div className="xl:col-span-4 space-y-3 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4">
        <div className="flex items-center justify-between gap-2">
          <h3 className="font-display text-sm font-bold">Select Dishes</h3>
          <span className="text-[11px] text-[var(--text-muted)]">Drag or tap to add</span>
        </div>

        <div className="relative">
          <Input
            placeholder="Search dishes..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
          <Search className="pointer-events-none absolute right-3 top-2.5 h-4 w-4 text-[var(--text-muted)]" />
        </div>

        <div className="max-h-[280px] xl:max-h-[480px] space-y-2 overflow-y-auto pr-1">
          {filteredRecipes.length === 0 ? (
            <p className="py-8 text-center text-xs text-[var(--text-muted)]">No dishes found.</p>
          ) : (
            filteredRecipes.map((recipe) => {
              const isSelected = selectedIds.includes(recipe.id);
              const price = resolveRecipePlatePrice(recipe, catalogItems);
              return (
                <div
                  key={recipe.id}
                  draggable
                  onDragStart={(e) => {
                    e.dataTransfer.setData('text/plain', recipe.id);
                    e.dataTransfer.effectAllowed = 'copy';
                  }}
                  onClick={() => toggleDish(recipe.id)}
                  className={`flex items-center gap-3 rounded-2xl border p-2.5 transition-all cursor-grab active:cursor-grabbing ${
                    isSelected
                      ? 'border-champagne-600 bg-champagne-50/75 dark:bg-champagne-950/35'
                      : 'border-[var(--border-subtle)] hover:border-champagne-400 hover:bg-[var(--bg-subtle)]/60'
                  }`}
                >
                  <img
                    src={resolveDishImage(recipe.name, recipe.image_url)}
                    alt={recipe.name}
                    className="h-11 w-11 shrink-0 rounded-xl object-cover border border-champagne-400/30"
                    onError={(e) => {
                      e.currentTarget.src = '/images/dishes/chicken-biryani.jpg';
                    }}
                  />
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-semibold">{recipe.name}</p>
                    <p className="font-mono-num text-xs font-bold text-champagne-700 dark:text-champagne-300">
                      {formatCurrency(price, currencySymbol, currencyCode)} / plate
                    </p>
                  </div>
                  <span
                    className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full ${
                      isSelected
                        ? 'bg-emerald-600 text-white'
                        : 'bg-[var(--bg-subtle)] text-[var(--text-secondary)]'
                    }`}
                  >
                    {isSelected ? (
                      <Check className="h-3.5 w-3.5" />
                    ) : (
                      <Plus className="h-3.5 w-3.5" />
                    )}
                  </span>
                </div>
              );
            })
          )}
        </div>
      </div>

      {/* Right: True Interactive 3D Banquet Studio + Cinema Reel + Cost Bar */}
      <div className="xl:col-span-8 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="inline-flex rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-1 text-xs">
            <button
              type="button"
              onClick={() => setStudioMode('3d')}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 font-semibold transition-all cursor-pointer ${
                studioMode === '3d'
                  ? 'bg-[#1c1917] text-[#faf8f4] dark:bg-champagne-400 dark:text-[#111110]'
                  : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
              }`}
            >
              <Box className="h-3.5 w-3.5" />
              3D Feast
            </button>
            <button
              type="button"
              onClick={() => setStudioMode('reel')}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 font-semibold transition-all cursor-pointer ${
                studioMode === 'reel'
                  ? 'bg-[#1c1917] text-[#faf8f4] dark:bg-champagne-400 dark:text-[#111110]'
                  : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
              }`}
            >
              <Film className="h-3.5 w-3.5" />
              Cinema Reel
            </button>
          </div>

          <div className="flex items-center gap-2">
            <p className="text-[11px] text-[var(--text-muted)]">
              {selectedItems.length > 0
                ? `Live menu synced (${selectedItems.length} ${
                    selectedItems.length === 1 ? 'dish' : 'dishes'
                  })`
                : 'Drag to orbit 3D feast — tap dishes to sync menu'}
            </p>
            {selectedItems.length > 0 && (
              <button
                type="button"
                onClick={() => {
                  setSelectedIds([]);
                  setLastSelectedDishId(null);
                }}
                className="inline-flex items-center gap-1 rounded-lg border border-[var(--border-subtle)] px-2.5 py-1 text-[11px] font-medium text-rose-600 hover:bg-rose-50 dark:text-rose-400 dark:hover:bg-rose-950/30 cursor-pointer"
              >
                <RotateCcw className="h-3 w-3" />
                Clear
              </button>
            )}
          </div>
        </div>

        {studioMode === '3d' ? (
          <FeastShowcase3D
            menuItems={selectedItems.map((i) => ({ name: i.recipe.name, price: i.price }))}
            guestCount={guestCount}
            currencySymbol={currencySymbol}
          />
        ) : (
          <BanquetVideoShowcase
            selectedItems={selectedItems}
            activeDishId={lastSelectedDishId}
            guestCount={guestCount}
            currencySymbol={currencySymbol}
            currencyCode={currencyCode}
            isDragOver={isDragOver}
            onDragOver={(e) => {
              e.preventDefault();
              if (!isDragOver) setIsDragOver(true);
            }}
            onDragLeave={() => setIsDragOver(false)}
            onDropRecipeId={(id) => {
              setIsDragOver(false);
              addDishById(id);
            }}
          />
        )}

        {/* Clean Plate Summary & Add Button */}
        <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4 flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
          <div className="w-full lg:w-64">
            <Input
              label={eventLabel ? `Plate Name (${eventLabel})` : 'Plate Name'}
              value={plateName}
              onChange={(e) => setPlateName(e.target.value)}
            />
          </div>

          <div className="flex flex-wrap items-center justify-between sm:justify-start gap-4 sm:gap-5">
            <div>
              <p className="text-[11px] text-[var(--text-muted)]">
                Per Plate ({selectedItems.length} {selectedItems.length === 1 ? 'dish' : 'dishes'})
              </p>
              <p className="font-mono-num text-lg sm:text-xl font-extrabold text-champagne-700 dark:text-champagne-300">
                {formatCurrency(totals.perPlateCost, currencySymbol, currencyCode)}
              </p>
            </div>
            <div>
              <p className="text-[11px] text-[var(--text-muted)]">{guestCount} Guests Total</p>
              <p className="font-mono-num text-lg sm:text-xl font-bold">
                {formatCurrency(totals.eventTotal, currencySymbol, currencyCode)}
              </p>
            </div>

            {canAddToEvent && onAddCraftedPlate && (
              <Button
                className="w-full sm:w-auto"
                loading={saving}
                disabled={selectedItems.length === 0}
                icon={<ShoppingBag className="h-4 w-4" />}
                onClick={() => void handleSaveToEvent()}
              >
                Add Plate to Event
              </Button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
