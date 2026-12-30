import { useMemo, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import {
  Check,
  ChefHat,
  ClipboardList,
  Copy,
  FileDown,
  Languages,
  Plus,
  Printer,
  RotateCcw,
  Search,
  Trash2,
  Users,
  UtensilsCrossed,
  X,
} from 'lucide-react';
import {
  fetchMenus,
  fetchRecipes,
} from '../../services/cateringInventoryService';
import { fetchCatalogItems } from '../../services/catalogService';
import { useAuth } from '../../contexts/AuthContext';
import { aggregateScaledRecipeIngredients } from '../../lib/calculations';
import {
  formatKitchenSheetText,
  getPreferredKitchenLanguage,
  setPreferredKitchenLanguage,
  translateTermBuiltIn,
  type SupportedKitchenLanguage,
} from '../../lib/cateringTranslations';
import {
  countFilledUtensils,
  getSlipRowLabel,
  SLIP_ROWS,
} from '../../lib/cateringSlipTemplate';
import { downloadIngredientsPdf } from '../../lib/pdfGenerator';
import { formatCurrency, isCountableUnit } from '../../lib/formatters';
import {
  resolveDishImage,
  resolveMenuImage,
  resolveRecipePlatePrice,
} from '../../lib/visualAssets';
import { Card, CardContent, CardHeader } from '../../components/ui/Card';
import { Input } from '../../components/ui/Input';
import { Button } from '../../components/ui/Button';
import { Badge } from '../../components/ui/Badge';
import { useToast } from '../../components/ui/Toast';
import { TranslateKitchenModal } from '../catering/TranslateKitchenModal';
import {
  VantaSamanluGrid,
  VantaSamanluPromptModal,
} from '../catering/VantaSamanluModal';

interface CustomInventoryRow {
  id: string;
  name: string;
  quantity: number;
  unit: string;
}

const PEOPLE_PRESETS = [100, 200, 300, 500, 1000] as const;
const LANGUAGE_OPTIONS: SupportedKitchenLanguage[] = ['Telugu', 'Hindi', 'Urdu', 'English'];
const CUSTOM_UNIT_OPTIONS = ['kg', 'g', 'l', 'ml', 'pcs', 'pkt', 'box', 'tin'] as const;

export function InventoryListMakerPage() {
  const { settings } = useAuth();
  const { pushToast } = useToast();

  const symbol = settings?.currency_symbol ?? '₹';
  const code = settings?.currency_code ?? 'INR';

  const [peopleCount, setPeopleCount] = useState<number>(250);
  const [listTitle, setListTitle] = useState('');
  const [preferredLang, setPreferredLang] = useState<SupportedKitchenLanguage>(() =>
    getPreferredKitchenLanguage()
  );

  const [browseView, setBrowseView] = useState<'menus' | 'dishes'>('menus');
  const [searchQuery, setSearchQuery] = useState('');
  const [dishCategory, setDishCategory] = useState('all');

  const [selectedMenuIds, setSelectedMenuIds] = useState<string[]>([]);
  const [selectedRecipeIds, setSelectedRecipeIds] = useState<string[]>([]);

  const [qtyOverrides, setQtyOverrides] = useState<Record<string, number>>({});
  const [hiddenKeys, setHiddenKeys] = useState<string[]>([]);
  const [customRows, setCustomRows] = useState<CustomInventoryRow[]>([]);
  const [customName, setCustomName] = useState('');
  const [customQty, setCustomQty] = useState<number>(1);
  const [customUnit, setCustomUnit] = useState<string>('pcs');

  const [showUtensils, setShowUtensils] = useState(true);
  const [utensilCounts, setUtensilCounts] = useState<Record<string, string>>({});
  const [utensilPromptOpen, setUtensilPromptOpen] = useState(false);
  const [translateOpen, setTranslateOpen] = useState(false);
  const [copiedWhatsapp, setCopiedWhatsapp] = useState(false);

  const { data: menus = [], isLoading: loadingMenus } = useQuery({
    queryKey: ['menus'],
    queryFn: fetchMenus,
  });
  const { data: recipes = [], isLoading: loadingRecipes } = useQuery({
    queryKey: ['recipes'],
    queryFn: fetchRecipes,
  });
  const { data: catalogItems = [] } = useQuery({
    queryKey: ['catalog_items'],
    queryFn: fetchCatalogItems,
  });

  const safePeople = Math.max(1, Math.round(peopleCount || 1));

  const selectedMenus = useMemo(
    () => menus.filter((m) => selectedMenuIds.includes(m.id)),
    [menus, selectedMenuIds]
  );
  const selectedRecipes = useMemo(
    () => recipes.filter((r) => selectedRecipeIds.includes(r.id)),
    [recipes, selectedRecipeIds]
  );

  const dishCategories = useMemo(
    () => Array.from(new Set(recipes.map((r) => r.category).filter(Boolean))).sort(),
    [recipes]
  );

  const filteredMenus = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return menus;
    return menus.filter((m) => {
      const dishMatch = (m.dishes ?? []).some((d) =>
        (d.recipe?.name ?? '').toLowerCase().includes(q)
      );
      return (
        m.name.toLowerCase().includes(q) ||
        (m.description ?? '').toLowerCase().includes(q) ||
        dishMatch
      );
    });
  }, [menus, searchQuery]);

  const filteredRecipes = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return recipes.filter((r) => {
      if (dishCategory !== 'all' && r.category !== dishCategory) return false;
      if (!q) return true;
      return r.name.toLowerCase().includes(q) || r.category.toLowerCase().includes(q);
    });
  }, [recipes, searchQuery, dishCategory]);

  const computedIngredients = useMemo(() => {
    const dishes: Array<{
      recipe: (typeof recipes)[number];
      portionMultiplier: number;
    }> = [];
    const includedIds = new Set<string>();

    for (const menu of selectedMenus) {
      for (const dish of menu.dishes ?? []) {
        const recipe = dish.recipe ?? recipes.find((r) => r.id === dish.recipe_id);
        if (recipe) {
          includedIds.add(recipe.id);
          dishes.push({ recipe, portionMultiplier: dish.portion_multiplier });
        }
      }
    }

    for (const recipe of selectedRecipes) {
      if (!includedIds.has(recipe.id)) {
        includedIds.add(recipe.id);
        dishes.push({ recipe, portionMultiplier: 1 });
      }
    }

    if (dishes.length === 0) return [];

    return aggregateScaledRecipeIngredients(dishes, safePeople).map((row) => {
      const key = `${row.inventory_item_id}::${row.unit}`;
      return {
        key,
        inventory_item_id: row.inventory_item_id,
        name: row.name,
        unit: row.unit,
        computedQty: row.quantity,
      };
    });
  }, [selectedMenus, selectedRecipes, recipes, safePeople]);

  const visibleRecipeRows = useMemo(
    () =>
      computedIngredients
        .filter((r) => !hiddenKeys.includes(r.key))
        .map((r) => ({
          ...r,
          quantity: qtyOverrides[r.key] ?? r.computedQty,
          isOverridden: qtyOverrides[r.key] !== undefined,
        })),
    [computedIngredients, hiddenKeys, qtyOverrides]
  );

  const finalExportIngredients = useMemo(
    () => [
      ...visibleRecipeRows.map((r) => ({
        name: r.name,
        quantity: r.quantity,
        unit: r.unit,
      })),
      ...customRows.map((c) => ({
        name: c.name,
        quantity: c.quantity,
        unit: c.unit,
      })),
    ],
    [visibleRecipeRows, customRows]
  );

  const effectiveTitle = useMemo(() => {
    if (listTitle.trim()) return listTitle.trim();
    if (selectedMenus.length === 1 && selectedRecipes.length === 0) {
      return selectedMenus[0].name;
    }
    if (selectedMenus.length > 0 || selectedRecipes.length > 0) {
      const names = [
        ...selectedMenus.map((m) => m.name),
        ...selectedRecipes.map((r) => r.name),
      ];
      return names.slice(0, 2).join(' + ') + (names.length > 2 ? ` +${names.length - 2}` : '');
    }
    return 'Kitchen Provision List';
  }, [listTitle, selectedMenus, selectedRecipes]);

  const toggleMenuSelection = (menuId: string) => {
    setSelectedMenuIds((prev) =>
      prev.includes(menuId) ? prev.filter((id) => id !== menuId) : [...prev, menuId]
    );
  };

  const toggleRecipeSelection = (recipeId: string) => {
    setSelectedRecipeIds((prev) =>
      prev.includes(recipeId) ? prev.filter((id) => id !== recipeId) : [...prev, recipeId]
    );
  };

  const handleAddCustomRow = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = customName.trim();
    if (!trimmed) return;
    const rawQty = Math.max(isCountableUnit(customUnit) ? 1 : 0.25, Number(customQty) || 1);
    const finalQty = isCountableUnit(customUnit) ? Math.round(rawQty) : rawQty;
    setCustomRows((prev) => [
      ...prev,
      {
        id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        name: trimmed,
        quantity: finalQty,
        unit: customUnit,
      },
    ]);
    setCustomName('');
    setCustomQty(1);
  };

  const filledUtensilsCount = useMemo(() => countFilledUtensils(utensilCounts), [utensilCounts]);

  const hasAnyItems = finalExportIngredients.length > 0 || filledUtensilsCount > 0;

  const filledSlipRowsList = useMemo(
    () =>
      SLIP_ROWS.filter((r) => {
        const val = (utensilCounts[r.id] ?? '').trim();
        return val !== '' && val !== '0';
      }).map((r) => ({ row: r, value: utensilCounts[r.id].trim() })),
    [utensilCounts]
  );

  const handleUtensilCountChange = (rowId: string, value: string) => {
    setUtensilCounts((prev) => ({ ...prev, [rowId]: value }));
  };

  const handleCopyWhatsApp = async () => {
    if (!hasAnyItems) return;
    let text = formatKitchenSheetText({
      title: effectiveTitle,
      guestCount: safePeople,
      language: preferredLang,
      ingredients: finalExportIngredients,
    });
    if (filledSlipRowsList.length > 0) {
      const manualLines = filledSlipRowsList.map(
        ({ row, value }) => `- ${getSlipRowLabel(row, preferredLang)}: *${value}*`
      );
      text += `\n\n*Fuel, Extras & Vanta Samanlu*\n${manualLines.join('\n')}`;
    }
    try {
      await navigator.clipboard.writeText(text);
      setCopiedWhatsapp(true);
      pushToast({ kind: 'success', title: 'Inventory list copied for WhatsApp' });
      window.setTimeout(() => setCopiedWhatsapp(false), 2000);
    } catch {
      pushToast({ kind: 'error', title: 'Could not copy to clipboard' });
    }
  };

  const executeDownloadPdf = () => {
    if (!hasAnyItems) return;
    const file = downloadIngredientsPdf({
      title: effectiveTitle,
      subtitle: 'MOIN CATERING — Quick Inventory & Provision List',
      guestCount: safePeople,
      language: preferredLang,
      ingredients: finalExportIngredients,
      utensilCounts,
    });
    setUtensilPromptOpen(false);
    pushToast({
      kind: 'success',
      title: `Inventory PDF downloaded (${preferredLang})`,
      description: file,
    });
  };

  const handleDownloadPdf = () => {
    if (!hasAnyItems) return;
    if (filledUtensilsCount === 0) {
      setUtensilPromptOpen(true);
      return;
    }
    executeDownloadPdf();
  };

  const handleClearAll = () => {
    setSelectedMenuIds([]);
    setSelectedRecipeIds([]);
    setQtyOverrides({});
    setHiddenKeys([]);
    setCustomRows([]);
    setUtensilCounts({});
  };

  const selectedCount = selectedMenuIds.length + selectedRecipeIds.length;

  return (
    <div className="space-y-5">
      {/* Step 1: Simple People + Title + Language Bar */}
      <Card className="no-print">
        <CardContent className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="font-editorial text-xl font-bold text-[var(--text-primary)]">
                Quick Inventory List Maker
              </h2>
              <p className="text-xs text-[var(--text-muted)]">
                Enter the number of people and tap menus or dishes — your scaled grocery &amp; provision list updates instantly.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-1.5">
              {LANGUAGE_OPTIONS.map((lang) => (
                <button
                  key={lang}
                  type="button"
                  onClick={() => {
                    setPreferredLang(lang);
                    setPreferredKitchenLanguage(lang);
                  }}
                  className={`rounded-xl px-3 py-1.5 text-xs font-semibold transition-colors cursor-pointer ${
                    preferredLang === lang
                      ? 'bg-[#1c1917] text-[#faf8f4] dark:bg-champagne-400 dark:text-[#111110] shadow-xs'
                      : 'border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                  }`}
                >
                  {lang}
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 md:grid-cols-12 items-end">
            <div className="md:col-span-5 space-y-2">
              <label className="flex items-center gap-1.5 text-xs font-semibold text-slate-700 dark:text-slate-300">
                <Users className="h-3.5 w-3.5 text-champagne-600 dark:text-champagne-400" />
                Number of People (Guests)
              </label>
              <div className="flex flex-wrap items-center gap-2">
                <input
                  type="number"
                  min={1}
                  aria-label="Number of People"
                  value={peopleCount === 0 ? '' : peopleCount}
                  onChange={(e) =>
                    setPeopleCount(e.target.value === '' ? 0 : Math.max(0, Number(e.target.value)))
                  }
                  onBlur={() => {
                    if (peopleCount < 1) setPeopleCount(1);
                  }}
                  className="w-28 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3.5 py-2 font-mono-num text-base font-bold text-[var(--text-primary)] focus:border-champagne-500 focus:outline-none focus:ring-2 focus:ring-champagne-400/20"
                />
                <div className="flex flex-wrap gap-1.5">
                  {PEOPLE_PRESETS.map((preset) => (
                    <button
                      key={preset}
                      type="button"
                      onClick={() => setPeopleCount(preset)}
                      className={`rounded-lg px-2.5 py-1.5 font-mono-num text-xs font-semibold transition-colors cursor-pointer ${
                        safePeople === preset
                          ? 'bg-[#1c1917] text-[#faf8f4] dark:bg-champagne-400 dark:text-[#111110]'
                          : 'bg-[var(--bg-subtle)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                      }`}
                    >
                      {preset}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            <div className="md:col-span-7">
              <Input
                label="List Name (Optional — shown on PDF & WhatsApp slip)"
                placeholder="e.g. Friday Reception, Masjid Function, Engagement Lunch..."
                value={listTitle}
                onChange={(e) => setListTitle(e.target.value)}
              />
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Step 2 & 3: Visual Menu/Dish Picker + Live Generated List */}
      <div className="grid grid-cols-1 gap-6 xl:grid-cols-12 items-start">
        {/* Left: Visual E-Commerce Picker */}
        <div className="no-print xl:col-span-7 space-y-4">
          <Card>
            <CardHeader
              title="1. Pick Menu or Dishes"
              subtitle="Tap any photo card to include or remove it from your inventory list."
              action={
                <div className="inline-flex rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-subtle)] p-1 text-xs">
                  <button
                    type="button"
                    onClick={() => setBrowseView('menus')}
                    className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 font-semibold transition-colors cursor-pointer ${
                      browseView === 'menus'
                        ? 'bg-[#1c1917] text-[#faf8f4] dark:bg-champagne-400 dark:text-[#111110] shadow-xs'
                        : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                    }`}
                  >
                    <UtensilsCrossed className="h-3.5 w-3.5" />
                    Menus ({menus.length})
                  </button>
                  <button
                    type="button"
                    onClick={() => setBrowseView('dishes')}
                    className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 font-semibold transition-colors cursor-pointer ${
                      browseView === 'dishes'
                        ? 'bg-[#1c1917] text-[#faf8f4] dark:bg-champagne-400 dark:text-[#111110] shadow-xs'
                        : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                    }`}
                  >
                    <ChefHat className="h-3.5 w-3.5" />
                    Dishes ({recipes.length})
                  </button>
                </div>
              }
            />
            <CardContent className="space-y-4">
              <div className="relative">
                <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
                <Input
                  placeholder={
                    browseView === 'menus'
                      ? 'Search menus or included dishes...'
                      : 'Search dishes (e.g. Chicken Biryani, Mutton Curry, Bread Halwa)...'
                  }
                  className="pl-9"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                />
              </div>

              {browseView === 'dishes' && dishCategories.length > 0 && (
                <div className="flex flex-wrap gap-1.5">
                  <button
                    type="button"
                    onClick={() => setDishCategory('all')}
                    className={`rounded-full px-3 py-1 text-xs font-medium transition-colors cursor-pointer ${
                      dishCategory === 'all'
                        ? 'bg-amber-700 text-white'
                        : 'bg-[var(--bg-subtle)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                    }`}
                  >
                    All ({recipes.length})
                  </button>
                  {dishCategories.map((cat) => (
                    <button
                      key={cat}
                      type="button"
                      onClick={() => setDishCategory(cat)}
                      className={`rounded-full px-3 py-1 text-xs font-medium transition-colors cursor-pointer ${
                        dishCategory === cat
                          ? 'bg-amber-700 text-white'
                          : 'bg-[var(--bg-subtle)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                      }`}
                    >
                      {cat}
                    </button>
                  ))}
                </div>
              )}

              {browseView === 'menus' ? (
                loadingMenus ? (
                  <p className="py-10 text-center text-xs text-[var(--text-muted)]">Loading menus...</p>
                ) : filteredMenus.length === 0 ? (
                  <p className="py-10 text-center text-xs text-[var(--text-muted)]">
                    No menus match your search. Try switching to Individual Dishes.
                  </p>
                ) : (
                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                    {filteredMenus.map((menu) => {
                      const isSelected = selectedMenuIds.includes(menu.id);
                      const dishes = menu.dishes ?? [];
                      return (
                        <div
                          key={menu.id}
                          onClick={() => toggleMenuSelection(menu.id)}
                          className={`group flex flex-col justify-between overflow-hidden rounded-2xl border bg-[var(--bg-surface)] transition-all hover:shadow-md cursor-pointer ${
                            isSelected
                              ? 'border-emerald-500 ring-2 ring-emerald-500/30'
                              : 'border-[var(--border-subtle)]'
                          }`}
                        >
                          <div>
                            <div className="relative h-36 w-full overflow-hidden bg-stone-900">
                              <img
                                src={resolveMenuImage(menu)}
                                alt={menu.name}
                                className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
                              />
                              <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/25 to-transparent" />
                              <div className="absolute top-2.5 left-2.5">
                                <Badge tone="amber">{dishes.length} dishes</Badge>
                              </div>
                              {isSelected && (
                                <div className="absolute top-2.5 right-2.5">
                                  <Badge tone="emerald">
                                    <Check className="h-3 w-3" /> Selected
                                  </Badge>
                                </div>
                              )}
                              <h4 className="absolute bottom-2.5 left-3 right-3 font-editorial text-base font-bold text-white truncate">
                                {menu.name}
                              </h4>
                            </div>

                            <div className="space-y-2 p-3">
                              {dishes.length > 0 && (
                                <div className="flex flex-wrap gap-1">
                                  {dishes.slice(0, 4).map((d) => (
                                    <span
                                      key={d.id}
                                      className="rounded-md bg-[var(--bg-subtle)] px-2 py-0.5 text-[11px] text-[var(--text-secondary)]"
                                    >
                                      {d.recipe?.name ?? 'Dish'}
                                    </span>
                                  ))}
                                  {dishes.length > 4 && (
                                    <span className="rounded-md bg-[var(--bg-subtle)] px-2 py-0.5 text-[11px] text-[var(--text-muted)]">
                                      +{dishes.length - 4} more
                                    </span>
                                  )}
                                </div>
                              )}
                            </div>
                          </div>

                          <div className="flex items-center justify-between gap-2 border-t border-[var(--border-subtle)] px-3 py-2.5">
                            <span className="font-mono-num text-xs font-semibold text-[var(--text-muted)]">
                              {formatCurrency(menu.per_person_selling_price, symbol, code)} / guest
                            </span>
                            <Button
                              type="button"
                              size="sm"
                              variant={isSelected ? 'outline' : 'primary'}
                              icon={
                                isSelected ? (
                                  <Check className="h-3.5 w-3.5 text-emerald-600" />
                                ) : (
                                  <Plus className="h-3.5 w-3.5" />
                                )
                              }
                            >
                              {isSelected ? 'Selected' : 'Select'}
                            </Button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )
              ) : loadingRecipes ? (
                <p className="py-10 text-center text-xs text-[var(--text-muted)]">Loading dishes...</p>
              ) : filteredRecipes.length === 0 ? (
                <p className="py-10 text-center text-xs text-[var(--text-muted)]">
                  No dishes match your search.
                </p>
              ) : (
                <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 md:grid-cols-3">
                  {filteredRecipes.map((recipe) => {
                    const isSelected = selectedRecipeIds.includes(recipe.id);
                    const platePrice = resolveRecipePlatePrice(recipe, catalogItems);
                    return (
                      <div
                        key={recipe.id}
                        onClick={() => toggleRecipeSelection(recipe.id)}
                        className={`group flex flex-col justify-between overflow-hidden rounded-2xl border bg-[var(--bg-surface)] transition-all hover:shadow-md cursor-pointer ${
                          isSelected
                            ? 'border-emerald-500 ring-2 ring-emerald-500/30'
                            : 'border-[var(--border-subtle)]'
                        }`}
                      >
                        <div className="relative h-32 w-full overflow-hidden bg-stone-900">
                          <img
                            src={resolveDishImage(recipe.name, recipe.image_url)}
                            alt={recipe.name}
                            className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
                          />
                          <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/20 to-transparent" />
                          <div className="absolute top-2 left-2">
                            <Badge tone="amber">{recipe.category}</Badge>
                          </div>
                          {isSelected && (
                            <div className="absolute top-2 right-2">
                              <Badge tone="emerald">
                                <Check className="h-3 w-3" /> Selected
                              </Badge>
                            </div>
                          )}
                          <h4 className="absolute bottom-2 left-2.5 right-2.5 font-editorial text-sm font-bold text-white truncate">
                            {recipe.name}
                          </h4>
                        </div>

                        <div className="flex items-center justify-between gap-2 px-3 py-2">
                          <span className="font-mono-num text-xs font-semibold text-[var(--text-muted)]">
                            {formatCurrency(platePrice, symbol, code)}
                          </span>
                          <Button
                            type="button"
                            size="sm"
                            variant={isSelected ? 'outline' : 'primary'}
                            icon={
                              isSelected ? (
                                <Check className="h-3 w-3 text-emerald-600" />
                              ) : (
                                <Plus className="h-3 w-3" />
                              )
                            }
                          >
                            {isSelected ? 'Added' : 'Add'}
                          </Button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </CardContent>
          </Card>
        </div>

        {/* Right: Live Inventory List */}
        <div className="xl:col-span-5 space-y-4 xl:sticky xl:top-20">
          <Card>
            <CardHeader
              title={`2. Kitchen List (${safePeople} People)`}
              subtitle={`${finalExportIngredients.length + filledUtensilsCount} items · ${preferredLang}`}
              action={
                (selectedCount > 0 || customRows.length > 0 || filledUtensilsCount > 0) && (
                  <Button
                    type="button"
                    size="sm"
                    variant="ghost"
                    className="no-print"
                    onClick={handleClearAll}
                  >
                    Clear
                  </Button>
                )
              }
            />
            <CardContent className="space-y-4">
              {/* Selected Menu & Dish Chips */}
              {selectedCount > 0 && (
                <div className="no-print flex flex-wrap gap-1.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-subtle)]/50 p-2.5">
                  {selectedMenus.map((menu) => (
                    <span
                      key={menu.id}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] py-1 pl-1 pr-2 text-xs font-medium"
                    >
                      <img
                        src={resolveMenuImage(menu)}
                        alt={menu.name}
                        className="h-5 w-5 rounded object-cover"
                      />
                      <span className="truncate max-w-[140px]">{menu.name}</span>
                      <button
                        type="button"
                        onClick={() => toggleMenuSelection(menu.id)}
                        className="text-slate-400 hover:text-rose-600 cursor-pointer"
                        title="Remove menu"
                      >
                        <X className="h-3.5 w-3.5" />
                      </button>
                    </span>
                  ))}
                  {selectedRecipes.map((recipe) => (
                    <span
                      key={recipe.id}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] py-1 pl-1 pr-2 text-xs font-medium"
                    >
                      <img
                        src={resolveDishImage(recipe.name, recipe.image_url)}
                        alt={recipe.name}
                        className="h-5 w-5 rounded object-cover"
                      />
                      <span className="truncate max-w-[140px]">{recipe.name}</span>
                      <button
                        type="button"
                        onClick={() => toggleRecipeSelection(recipe.id)}
                        className="text-slate-400 hover:text-rose-600 cursor-pointer"
                        title="Remove dish"
                      >
                        <X className="h-3.5 w-3.5" />
                      </button>
                    </span>
                  ))}
                </div>
              )}

              {/* Generated Table */}
              {!hasAnyItems ? (
                <div className="rounded-xl border border-dashed border-[var(--border-subtle)] py-10 px-4 text-center space-y-2">
                  <ClipboardList className="mx-auto h-8 w-8 text-amber-700/60 dark:text-amber-400/60" />
                  <p className="text-sm font-medium text-[var(--text-primary)]">
                    No items in your list yet
                  </p>
                  <p className="text-xs text-[var(--text-muted)]">
                    Pick one or more menus or dishes on the left, or add custom items below.
                  </p>
                </div>
              ) : (
                <div className="max-h-[420px] overflow-y-auto rounded-xl border border-[var(--border-subtle)]">
                  <table className="w-full text-left text-xs">
                    <thead className="sticky top-0 border-b border-[var(--border-subtle)] bg-[var(--bg-subtle)] uppercase text-[10px] text-[var(--text-muted)]">
                      <tr>
                        <th className="px-3 py-2">#</th>
                        <th className="px-3 py-2">Item ({preferredLang})</th>
                        <th className="px-3 py-2 text-right">Quantity</th>
                        <th className="no-print px-2 py-2 text-right" />
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[var(--border-subtle)]">
                      {visibleRecipeRows.map((row, idx) => {
                        const tName = translateTermBuiltIn(row.name, preferredLang, 'ingredient');
                        const tUnit = translateTermBuiltIn(row.unit, preferredLang, 'unit');
                        const countable = isCountableUnit(row.unit);
                        return (
                          <tr key={row.key}>
                            <td className="px-3 py-2 font-mono-num text-[var(--text-muted)]">
                              {idx + 1}
                            </td>
                            <td className="px-3 py-2">
                              <p className="font-semibold text-[var(--text-primary)]">{tName}</p>
                              {tName !== row.name && (
                                <p className="text-[10px] text-[var(--text-muted)]">{row.name}</p>
                              )}
                            </td>
                            <td className="px-3 py-2 text-right">
                              <div className="inline-flex items-center justify-end gap-1">
                                <input
                                  type="number"
                                  step={countable ? 1 : 0.25}
                                  min={0}
                                  aria-label={`Quantity for ${row.name}`}
                                  value={row.quantity}
                                  onChange={(e) => {
                                    const raw = Math.max(0, Number(e.target.value));
                                    const val = countable ? Math.round(raw) : raw;
                                    setQtyOverrides((prev) => ({ ...prev, [row.key]: val }));
                                  }}
                                  className="w-16 rounded-md border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-1.5 py-1 text-right font-mono-num text-xs font-bold"
                                />
                                <span className="text-[11px] font-medium text-[var(--text-muted)] min-w-[36px] text-left">
                                  {tUnit}
                                </span>
                                {row.isOverridden && (
                                  <button
                                    type="button"
                                    onClick={() =>
                                      setQtyOverrides((prev) => {
                                        const next = { ...prev };
                                        delete next[row.key];
                                        return next;
                                      })
                                    }
                                    title="Reset to calculated quantity"
                                    className="no-print text-champagne-600 hover:text-champagne-700 dark:text-champagne-400 cursor-pointer"
                                  >
                                    <RotateCcw className="h-3 w-3" />
                                  </button>
                                )}
                              </div>
                            </td>
                            <td className="no-print px-2 py-2 text-right">
                              <button
                                type="button"
                                onClick={() => setHiddenKeys((prev) => [...prev, row.key])}
                                className="text-slate-400 hover:text-rose-600 cursor-pointer"
                                title="Hide item from list"
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                              </button>
                            </td>
                          </tr>
                        );
                      })}

                      {customRows.map((row, idx) => {
                        const tUnit = translateTermBuiltIn(row.unit, preferredLang, 'unit');
                        return (
                          <tr key={row.id} className="bg-amber-50/30 dark:bg-amber-950/10">
                            <td className="px-3 py-2 font-mono-num text-[var(--text-muted)]">
                              {visibleRecipeRows.length + idx + 1}
                            </td>
                            <td className="px-3 py-2">
                              <p className="font-semibold text-[var(--text-primary)]">{row.name}</p>
                              <p className="text-[10px] text-amber-700 dark:text-amber-400">
                                Custom item
                              </p>
                            </td>
                            <td className="px-3 py-2 text-right font-mono-num font-bold">
                              {row.quantity} {tUnit}
                            </td>
                            <td className="no-print px-2 py-2 text-right">
                              <button
                                type="button"
                                onClick={() =>
                                  setCustomRows((prev) => prev.filter((c) => c.id !== row.id))
                                }
                                className="text-slate-400 hover:text-rose-600 cursor-pointer"
                                title="Remove custom item"
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                              </button>
                            </td>
                          </tr>
                        );
                      })}

                      {filledSlipRowsList.map(({ row, value }, idx) => (
                        <tr key={row.id} className="bg-emerald-50/30 dark:bg-emerald-950/10">
                          <td className="px-3 py-2 font-mono-num text-[var(--text-muted)]">
                            {visibleRecipeRows.length + customRows.length + idx + 1}
                          </td>
                          <td className="px-3 py-2">
                            <p className="font-semibold text-[var(--text-primary)]">
                              {getSlipRowLabel(row, preferredLang)}
                            </p>
                            <p className="text-[10px] text-emerald-700 dark:text-emerald-400">
                              {row.english}
                            </p>
                          </td>
                          <td className="px-3 py-2 text-right font-mono-num font-bold">
                            {value}
                          </td>
                          <td className="no-print px-2 py-2 text-right">
                            <button
                              type="button"
                              onClick={() => handleUtensilCountChange(row.id, '')}
                              className="text-slate-400 hover:text-rose-600 cursor-pointer"
                              title="Clear item"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}

              {hiddenKeys.length > 0 && (
                <div className="no-print flex items-center justify-between text-[11px] text-[var(--text-muted)]">
                  <span>{hiddenKeys.length} item(s) removed from list</span>
                  <button
                    type="button"
                    onClick={() => setHiddenKeys([])}
                    className="font-semibold text-amber-700 hover:underline dark:text-amber-400 cursor-pointer"
                  >
                    Restore hidden
                  </button>
                </div>
              )}

              {/* Quick Add Custom Item */}
              <form
                onSubmit={handleAddCustomRow}
                className="no-print space-y-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-subtle)]/40 p-3"
              >
                <p className="text-[11px] font-semibold text-[var(--text-secondary)]">
                  + Add Extra Item (Water cans, Charcoal, Plates, etc.)
                </p>
                <div className="flex flex-wrap gap-2">
                  <input
                    type="text"
                    placeholder="Item name..."
                    value={customName}
                    onChange={(e) => setCustomName(e.target.value)}
                    className="flex-1 min-w-[140px] rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 py-1.5 text-xs focus:border-amber-600 focus:outline-none"
                  />
                  <input
                    type="number"
                    step={isCountableUnit(customUnit) ? 1 : 0.25}
                    min={isCountableUnit(customUnit) ? 1 : 0.25}
                    aria-label="Custom item quantity"
                    value={customQty}
                    onChange={(e) => setCustomQty(Number(e.target.value))}
                    className="w-20 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2.5 py-1.5 font-mono-num text-xs font-semibold"
                  />
                  <Button type="submit" size="sm" icon={<Plus className="h-3.5 w-3.5" />}>
                    Add
                  </Button>
                </div>
                <div className="flex flex-wrap gap-1">
                  {CUSTOM_UNIT_OPTIONS.map((unit) => (
                    <button
                      key={unit}
                      type="button"
                      onClick={() => setCustomUnit(unit)}
                      className={`rounded-md px-2 py-0.5 text-[11px] font-medium cursor-pointer ${
                        customUnit === unit
                          ? 'bg-amber-700 text-white'
                          : 'bg-[var(--bg-surface)] text-[var(--text-muted)] border border-[var(--border-subtle)]'
                      }`}
                    >
                      {unit}
                    </button>
                  ))}
                </div>
              </form>

              {/* Export Actions */}
              <div className="no-print grid grid-cols-2 gap-2 pt-1">
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  disabled={!hasAnyItems}
                  icon={copiedWhatsapp ? <Check className="h-3.5 w-3.5 text-emerald-600" /> : <Copy className="h-3.5 w-3.5" />}
                  onClick={() => void handleCopyWhatsApp()}
                >
                  {copiedWhatsapp ? 'Copied!' : 'Copy WhatsApp'}
                </Button>
                <Button
                  type="button"
                  size="sm"
                  disabled={!hasAnyItems}
                  icon={<FileDown className="h-3.5 w-3.5" />}
                  onClick={handleDownloadPdf}
                >
                  Download PDF
                </Button>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  disabled={finalExportIngredients.length === 0}
                  icon={<Languages className="h-3.5 w-3.5" />}
                  onClick={() => setTranslateOpen(true)}
                >
                  AI Translate
                </Button>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  disabled={!hasAnyItems}
                  icon={<Printer className="h-3.5 w-3.5" />}
                  onClick={() => window.print()}
                >
                  Print Slip
                </Button>
              </div>
            </CardContent>
          </Card>
        </div>
      </div>

      {/* Step 3: Non-Calculated Items — Fuel (Diesel / Pullalu), Disposables & Vanta Samanlu */}
      <Card className="no-print">
        <CardHeader
          title="3. Fuel, Disposables & Vanta Samanlu (వంట సామాన్లు)"
          subtitle="Food & grocery items are calculated automatically above. Fill only items that depend on your kitchen setup: Diesel, Pullalu, Charcoal, Gas, Water, Plates & Utensils."
          action={
            <div className="flex items-center gap-2">
              {filledUtensilsCount > 0 && (
                <Badge tone="emerald">{filledUtensilsCount} filled</Badge>
              )}
              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={() => setShowUtensils((prev) => !prev)}
              >
                {showUtensils ? 'Collapse' : 'Open Manual Items'}
              </Button>
            </div>
          }
        />
        {showUtensils && (
          <CardContent>
            <VantaSamanluGrid
              language={preferredLang}
              utensilCounts={utensilCounts}
              onChangeCount={handleUtensilCountChange}
            />
          </CardContent>
        )}
      </Card>

      <VantaSamanluPromptModal
        open={utensilPromptOpen}
        onClose={() => setUtensilPromptOpen(false)}
        language={preferredLang}
        utensilCounts={utensilCounts}
        onChangeCount={handleUtensilCountChange}
        onConfirmDownload={executeDownloadPdf}
      />

      <TranslateKitchenModal
        open={translateOpen}
        onClose={() => setTranslateOpen(false)}
        title={effectiveTitle}
        guestCount={safePeople}
        defaultLanguage={preferredLang}
        ingredients={finalExportIngredients}
      />
    </div>
  );
}
