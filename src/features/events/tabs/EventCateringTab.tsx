import { useMemo, useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Check, ChefHat, FileDown, Languages, Plus, Printer, Search, Trash2, UtensilsCrossed } from 'lucide-react';
import {
  attachMenuToEvent,
  fetchEventMenus,
  fetchMenus,
  fetchRecipes,
  removeEventMenu,
} from '../../../services/cateringInventoryService';
import {
  addEventService,
  fetchCatalogItems,
  fetchEventServices,
  removeEventService,
} from '../../../services/catalogService';
import type { EventRecord, Menu, Recipe } from '../../../types/database';
import { useAuth } from '../../../contexts/AuthContext';
import { aggregateScaledRecipeIngredients } from '../../../lib/calculations';
import { formatCurrency, formatQuantity, getErrorMessage } from '../../../lib/formatters';
import {
  getPreferredKitchenLanguage,
  setPreferredKitchenLanguage,
  translateTermBuiltIn,
  type SupportedKitchenLanguage,
} from '../../../lib/cateringTranslations';
import { countFilledUtensils } from '../../../lib/cateringSlipTemplate';
import { downloadIngredientsPdf } from '../../../lib/pdfGenerator';
import {
  resolveDishImage,
  resolveMenuImage,
  resolveRecipePlatePrice,
} from '../../../lib/visualAssets';
import { Card, CardContent, CardHeader } from '../../../components/ui/Card';
import { Input } from '../../../components/ui/Input';
import { Button } from '../../../components/ui/Button';
import { Badge } from '../../../components/ui/Badge';
import { getCateringModeLabel } from '../../../components/shared/StatusBadges';
import { useToast } from '../../../components/ui/Toast';
import { TranslateKitchenModal } from '../../catering/TranslateKitchenModal';
import {
  VantaSamanluGrid,
  VantaSamanluPromptModal,
} from '../../catering/VantaSamanluModal';

export function EventCateringTab({
  event,
  allowEdit = false,
}: {
  event: EventRecord;
  allowEdit?: boolean;
}) {
  const queryClient = useQueryClient();
  const { settings, hasPermission } = useAuth();
  const { pushToast } = useToast();

  const canEdit = allowEdit || hasPermission('can_edit_bookings');
  const symbol = settings?.currency_symbol ?? '₹';
  const code = settings?.currency_code ?? 'INR';

  const [browseView, setBrowseView] = useState<'menus' | 'dishes'>('menus');
  const [searchQuery, setSearchQuery] = useState('');
  const [dishCategory, setDishCategory] = useState('all');
  const [showExtraCharges, setShowExtraCharges] = useState(event.catering_mode === 'cooking_only');
  const [cookingCharge, setCookingCharge] = useState(0);
  const [consumablesCost, setConsumablesCost] = useState(0);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [translateOpen, setTranslateOpen] = useState(false);
  const [showUtensils, setShowUtensils] = useState(false);
  const [utensilPromptOpen, setUtensilPromptOpen] = useState(false);
  const [utensilCounts, setUtensilCounts] = useState<Record<string, string>>({});
  const [preferredLang, setPreferredLang] = useState<SupportedKitchenLanguage>(() =>
    getPreferredKitchenLanguage()
  );

  const { data: menus = [] } = useQuery({ queryKey: ['menus'], queryFn: fetchMenus });
  const { data: recipes = [] } = useQuery({ queryKey: ['recipes'], queryFn: fetchRecipes });
  const { data: catalogItems = [] } = useQuery({
    queryKey: ['catalog_items'],
    queryFn: fetchCatalogItems,
  });
  const { data: eventMenus = [] } = useQuery({
    queryKey: ['event_menus', event.id],
    queryFn: () => fetchEventMenus(event.id),
  });
  const { data: eventServices = [] } = useQuery({
    queryKey: ['event_services', event.id],
    queryFn: () => fetchEventServices(event.id),
  });

  // Match Event Builder / individual dish services against known catering recipes
  const matchedServiceDishes = useMemo(() => {
    const out: Array<{
      serviceId: string;
      recipe: (typeof recipes)[number];
      portionMultiplier: number;
    }> = [];
    for (const svc of eventServices) {
      if (svc.fulfillment_status === 'cancelled') continue;
      const recipe = recipes.find(
        (r) => r.name.toLowerCase() === svc.item_name.trim().toLowerCase()
      );
      if (recipe) {
        const mult =
          !svc.use_guest_count && svc.pricing_method === 'fixed'
            ? 1
            : svc.quantity > 0 && event.guest_count > 0
              ? svc.quantity / event.guest_count
              : 1;
        out.push({ serviceId: svc.id, recipe, portionMultiplier: mult > 0 ? mult : 1 });
      }
    }
    return out;
  }, [eventServices, recipes, event.guest_count]);

  const computedRequirements = useMemo(() => {
    const dishes: Array<{
      recipe: (typeof recipes)[number];
      portionMultiplier: number;
    }> = [];
    const includedRecipeIds = new Set<string>();

    for (const em of eventMenus) {
      const menu = menus.find((m) => m.id === em.menu_id);
      if (!menu) continue;
      for (const dish of menu.dishes ?? []) {
        const recipe = dish.recipe ?? recipes.find((r) => r.id === dish.recipe_id);
        if (recipe) {
          includedRecipeIds.add(recipe.id);
          dishes.push({ recipe, portionMultiplier: dish.portion_multiplier });
        }
      }
    }

    for (const sd of matchedServiceDishes) {
      if (!includedRecipeIds.has(sd.recipe.id)) {
        dishes.push({ recipe: sd.recipe, portionMultiplier: sd.portionMultiplier });
      }
    }

    return aggregateScaledRecipeIngredients(dishes, event.guest_count).map((row) => ({
      key: `${row.inventory_item_id}::${row.unit}`,
      inventory_item_id: row.inventory_item_id,
      name: row.name,
      unit: row.unit,
      required_qty: row.quantity,
    }));
  }, [eventMenus, menus, recipes, matchedServiceDishes, event.guest_count]);

  const exportRows = useMemo(
    () =>
      computedRequirements.map((r) => ({
        name: r.name,
        quantity: r.required_qty,
        unit: r.unit,
      })),
    [computedRequirements]
  );

  const attachedMenuByMenuId = useMemo(() => {
    const map = new Map<string, string>();
    for (const em of eventMenus) {
      if (em.menu_id) map.set(em.menu_id, em.id);
    }
    return map;
  }, [eventMenus]);

  const attachedDishByRecipeId = useMemo(() => {
    const map = new Map<string, string>();
    for (const sd of matchedServiceDishes) {
      map.set(sd.recipe.id, sd.serviceId);
    }
    return map;
  }, [matchedServiceDishes]);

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

  const handleToggleMenu = async (menu: Menu) => {
    const existingId = attachedMenuByMenuId.get(menu.id);
    setBusyId(menu.id);
    try {
      if (existingId) {
        await removeEventMenu(existingId);
        await queryClient.invalidateQueries({ queryKey: ['event_menus', event.id] });
        pushToast({ kind: 'info', title: `Menu "${menu.name}" removed` });
      } else {
        await attachMenuToEvent({
          event_id: event.id,
          menu_id: menu.id,
          menu_name: menu.name,
          per_person_price: menu.per_person_selling_price,
          cooking_only_charge: cookingCharge,
          consumables_cost: consumablesCost,
        });
        await queryClient.invalidateQueries({ queryKey: ['event_menus', event.id] });
        pushToast({ kind: 'success', title: `Menu "${menu.name}" added to ${event.booking_ref}` });
      }
    } catch (err) {
      pushToast({
        kind: 'error',
        title: existingId ? 'Could not remove menu' : 'Could not assign menu',
        description: getErrorMessage(err),
      });
    } finally {
      setBusyId(null);
    }
  };

  const handleToggleDish = async (recipe: Recipe) => {
    const existingServiceId = attachedDishByRecipeId.get(recipe.id);
    setBusyId(recipe.id);
    try {
      if (existingServiceId) {
        await removeEventService(existingServiceId);
        await Promise.all([
          queryClient.invalidateQueries({ queryKey: ['event_services', event.id] }),
          queryClient.invalidateQueries({ queryKey: ['event', event.id] }),
          queryClient.invalidateQueries({ queryKey: ['events'] }),
        ]);
        pushToast({ kind: 'info', title: `Dish "${recipe.name}" removed` });
      } else {
        const dishPrice = resolveRecipePlatePrice(recipe, catalogItems);
        await addEventService({
          event_id: event.id,
          category_name: 'Menus',
          item_name: recipe.name,
          customer_description: `${recipe.category} — Prepared fresh by MOIN EVENTS`,
          pricing_method: 'per_person',
          unit_label: 'plate',
          quantity: event.guest_count,
          use_guest_count: true,
          unit_selling_price: dishPrice,
          unit_internal_cost: 0,
          fulfillment_type: 'in_house',
          fulfillment_status: 'confirmed',
        });
        await Promise.all([
          queryClient.invalidateQueries({ queryKey: ['event_services', event.id] }),
          queryClient.invalidateQueries({ queryKey: ['event', event.id] }),
          queryClient.invalidateQueries({ queryKey: ['events'] }),
        ]);
        pushToast({ kind: 'success', title: `Dish "${recipe.name}" added to event` });
      }
    } catch (err) {
      pushToast({
        kind: 'error',
        title: existingServiceId ? 'Could not remove dish' : 'Could not add dish',
        description: getErrorMessage(err),
      });
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="space-y-5">
      <Card className="no-print">
        <CardHeader
          title="Select Catering Menus & Dishes"
          subtitle={`Mode: ${getCateringModeLabel(event.catering_mode)} · Guest Count: ${event.guest_count}`}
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
                Individual Dishes ({recipes.length})
              </button>
            </div>
          }
        />
        <CardContent className="space-y-4">
          {(eventMenus.length > 0 || matchedServiceDishes.length > 0) && (
            <div className="space-y-2 rounded-xl border border-amber-200/70 dark:border-amber-900/40 bg-amber-50/50 dark:bg-amber-950/20 p-3">
              <p className="text-[11px] font-semibold uppercase tracking-wider text-amber-800 dark:text-amber-300">
                Selected for This Event ({eventMenus.length + matchedServiceDishes.length})
              </p>
              <div className="flex flex-wrap gap-2">
                {eventMenus.map((em) => {
                  const menuObj = menus.find((m) => m.id === em.menu_id);
                  const imgSrc = menuObj
                    ? resolveMenuImage(menuObj)
                    : resolveMenuImage({ name: em.menu_name, image_url: null });
                  return (
                    <div
                      key={em.id}
                      className="inline-flex items-center gap-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-1.5 pr-2.5 shadow-2xs"
                    >
                      <img
                        src={imgSrc}
                        alt={em.menu_name}
                        className="h-8 w-8 rounded-lg object-cover shrink-0"
                      />
                      <div className="text-xs leading-tight">
                        <p className="font-semibold text-[var(--text-primary)]">{em.menu_name}</p>
                        <p className="text-[10px] text-[var(--text-muted)]">
                          Menu · {formatCurrency(em.per_person_price, symbol, code)}/guest
                        </p>
                      </div>
                      {canEdit && (
                        <button
                          type="button"
                          onClick={() =>
                            void removeEventMenu(em.id).then(() =>
                              queryClient.invalidateQueries({ queryKey: ['event_menus', event.id] })
                            )
                          }
                          className="ml-1 rounded-md p-1 text-slate-400 hover:bg-rose-50 hover:text-rose-600 dark:hover:bg-rose-950/40 cursor-pointer"
                          title="Remove menu"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      )}
                    </div>
                  );
                })}
                {matchedServiceDishes.map((sd) => (
                  <div
                    key={sd.serviceId}
                    className="inline-flex items-center gap-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-1.5 pr-2.5 shadow-2xs"
                  >
                    <img
                      src={resolveDishImage(sd.recipe.name, sd.recipe.image_url)}
                      alt={sd.recipe.name}
                      className="h-8 w-8 rounded-lg object-cover shrink-0"
                    />
                    <div className="text-xs leading-tight">
                      <p className="font-semibold text-[var(--text-primary)]">{sd.recipe.name}</p>
                      <p className="text-[10px] text-[var(--text-muted)]">
                        {sd.recipe.category}
                      </p>
                    </div>
                    {canEdit && (
                      <button
                        type="button"
                        onClick={() =>
                          void removeEventService(sd.serviceId).then(() => {
                            void queryClient.invalidateQueries({ queryKey: ['event_services', event.id] });
                            void queryClient.invalidateQueries({ queryKey: ['event', event.id] });
                            void queryClient.invalidateQueries({ queryKey: ['events'] });
                          })
                        }
                        className="ml-1 rounded-md p-1 text-slate-400 hover:bg-rose-50 hover:text-rose-600 dark:hover:bg-rose-950/40 cursor-pointer"
                        title="Remove dish"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}

          {canEdit && (
            <div className="space-y-4">
              {/* Search & Filter Toolbar */}
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="relative flex-1 min-w-[220px]">
                  <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
                  <Input
                    placeholder={
                      browseView === 'menus'
                        ? 'Search catering menus or included dishes...'
                        : 'Search dishes (e.g. Biryani, Butter Chicken, Halwa)...'
                    }
                    className="pl-9"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                  />
                </div>
                {browseView === 'menus' && (
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    onClick={() => setShowExtraCharges((prev) => !prev)}
                  >
                    {showExtraCharges ? 'Hide Extra Charges' : 'Cooking / Consumables Charges'}
                  </Button>
                )}
              </div>

              {browseView === 'menus' && showExtraCharges && (
                <div className="grid grid-cols-1 gap-3 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-subtle)]/40 p-3.5 sm:grid-cols-2">
                  <Input
                    label="Cooking-Only Charge (applied when adding menu)"
                    type="number"
                    min={0}
                    value={cookingCharge}
                    onChange={(e) => setCookingCharge(Number(e.target.value))}
                  />
                  <Input
                    label="Kitchen Consumables Est. (applied when adding menu)"
                    type="number"
                    min={0}
                    value={consumablesCost}
                    onChange={(e) => setConsumablesCost(Number(e.target.value))}
                  />
                </div>
              )}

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

              {/* E-commerce Visual Grid */}
              {browseView === 'menus' ? (
                filteredMenus.length === 0 ? (
                  <p className="py-8 text-center text-xs text-[var(--text-muted)]">
                    No catering menus match your search.
                  </p>
                ) : (
                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
                    {filteredMenus.map((menu) => {
                      const isAdded = attachedMenuByMenuId.has(menu.id);
                      const isBusy = busyId === menu.id;
                      const dishes = menu.dishes ?? [];
                      const estTotal =
                        Number(menu.per_person_selling_price) * event.guest_count +
                        Number(menu.fixed_menu_price ?? 0);

                      return (
                        <div
                          key={menu.id}
                          className={`group flex flex-col justify-between overflow-hidden rounded-2xl border bg-[var(--bg-surface)] transition-all hover:shadow-md ${
                            isAdded
                              ? 'border-emerald-500/70 ring-1 ring-emerald-500/30'
                              : 'border-[var(--border-subtle)]'
                          }`}
                        >
                          <div>
                            <div className="relative h-40 w-full overflow-hidden bg-stone-900">
                              <img
                                src={resolveMenuImage(menu)}
                                alt={menu.name}
                                className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
                              />
                              <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/25 to-transparent" />
                              <div className="absolute top-2.5 left-2.5 flex flex-wrap gap-1">
                                <Badge tone="amber">{dishes.length} dishes</Badge>
                              </div>
                              {isAdded && (
                                <div className="absolute top-2.5 right-2.5">
                                  <Badge tone="emerald">
                                    <Check className="h-3 w-3" /> Selected
                                  </Badge>
                                </div>
                              )}
                              <div className="absolute bottom-2.5 left-3 right-3 text-white">
                                <h4 className="font-editorial text-base font-bold leading-snug truncate">
                                  {menu.name}
                                </h4>
                              </div>
                            </div>

                            <div className="space-y-2.5 p-3.5">
                              {menu.description && (
                                <p className="line-clamp-2 text-xs text-[var(--text-muted)]">
                                  {menu.description}
                                </p>
                              )}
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

                          <div className="flex items-center justify-between gap-2 border-t border-[var(--border-subtle)] px-3.5 py-3">
                            <div>
                              <p className="font-mono-num text-sm font-bold text-[var(--text-primary)]">
                                {formatCurrency(menu.per_person_selling_price, symbol, code)}
                                <span className="text-[11px] font-normal text-[var(--text-muted)]">
                                  {' '}/ guest
                                </span>
                              </p>
                              <p className="font-mono-num text-[10px] text-[var(--text-muted)]">
                                Est. {formatCurrency(estTotal, symbol, code)} for {event.guest_count} guests
                              </p>
                            </div>
                            <Button
                              size="sm"
                              variant={isAdded ? 'outline' : 'primary'}
                              loading={isBusy}
                              icon={
                                isAdded ? (
                                  <Check className="h-3.5 w-3.5 text-emerald-600" />
                                ) : (
                                  <Plus className="h-3.5 w-3.5" />
                                )
                              }
                              onClick={() => void handleToggleMenu(menu)}
                            >
                              {isAdded ? 'Added' : 'Add Menu'}
                            </Button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )
              ) : filteredRecipes.length === 0 ? (
                <p className="py-8 text-center text-xs text-[var(--text-muted)]">
                  No dishes match your search.
                </p>
              ) : (
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
                  {filteredRecipes.map((recipe) => {
                    const isAdded = attachedDishByRecipeId.has(recipe.id);
                    const isBusy = busyId === recipe.id;
                    const platePrice = resolveRecipePlatePrice(recipe, catalogItems);

                    return (
                      <div
                        key={recipe.id}
                        className={`group flex flex-col justify-between overflow-hidden rounded-2xl border bg-[var(--bg-surface)] transition-all hover:shadow-md ${
                          isAdded
                            ? 'border-emerald-500/70 ring-1 ring-emerald-500/30'
                            : 'border-[var(--border-subtle)]'
                        }`}
                      >
                        <div>
                          <div className="relative h-36 w-full overflow-hidden bg-stone-900">
                            <img
                              src={resolveDishImage(recipe.name, recipe.image_url)}
                              alt={recipe.name}
                              className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
                            />
                            <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/20 to-transparent" />
                            <div className="absolute top-2.5 left-2.5">
                              <Badge tone="amber">{recipe.category}</Badge>
                            </div>
                            {isAdded && (
                              <div className="absolute top-2.5 right-2.5">
                                <Badge tone="emerald">
                                  <Check className="h-3 w-3" /> Added
                                </Badge>
                              </div>
                            )}
                            <h4 className="absolute bottom-2.5 left-3 right-3 font-editorial text-base font-bold text-white truncate">
                              {recipe.name}
                            </h4>
                          </div>

                          <div className="p-3">
                            <p className="text-[11px] text-[var(--text-muted)]">
                              Scales automatically to {event.guest_count} guests
                            </p>
                          </div>
                        </div>

                        <div className="flex items-center justify-between gap-2 border-t border-[var(--border-subtle)] px-3 py-2.5">
                          <div>
                            <p className="font-mono-num text-sm font-bold text-[var(--text-primary)]">
                              {formatCurrency(platePrice, symbol, code)}
                              <span className="text-[10px] font-normal text-[var(--text-muted)]">
                                {' '}/ plate
                              </span>
                            </p>
                          </div>
                          <Button
                            size="sm"
                            variant={isAdded ? 'outline' : 'primary'}
                            loading={isBusy}
                            icon={
                              isAdded ? (
                                <Check className="h-3.5 w-3.5 text-emerald-600" />
                              ) : (
                                <Plus className="h-3.5 w-3.5" />
                              )
                            }
                            onClick={() => void handleToggleDish(recipe)}
                          >
                            {isAdded ? 'Added' : 'Add'}
                          </Button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader
          title="Guest-Scaled Ingredient List"
          subtitle={`Automatically scaled kitchen ingredient quantities for ${event.guest_count} guests.`}
          action={
            computedRequirements.length > 0 && (
              <div className="no-print flex flex-wrap items-center gap-2">
                <select
                  value={preferredLang}
                  onChange={(e) => {
                    const next = e.target.value as SupportedKitchenLanguage;
                    setPreferredLang(next);
                    setPreferredKitchenLanguage(next);
                  }}
                  aria-label="Preferred ingredient sheet language"
                  className="h-8 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-stone-950 px-2.5 text-xs font-medium"
                >
                  <option value="Telugu">Telugu (తెలుగు)</option>
                  <option value="Hindi">Hindi (हिन्दी)</option>
                  <option value="Urdu">Urdu (اردو)</option>
                  <option value="English">English</option>
                </select>
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => setShowUtensils((prev) => !prev)}
                >
                  {showUtensils ? 'Hide Fuel & Utensils' : '+ Fuel & Utensils (వంట సామాన్లు)'}
                </Button>
                <Button
                  size="sm"
                  icon={<FileDown className="h-3.5 w-3.5" />}
                  onClick={() => {
                    if (countFilledUtensils(utensilCounts) === 0) {
                      setUtensilPromptOpen(true);
                      return;
                    }
                    const file = downloadIngredientsPdf({
                      title: `${event.booking_ref} — ${event.title}`,
                      subtitle: 'MOIN CATERING — Guest-Scaled Kitchen Provision Slip',
                      guestCount: event.guest_count,
                      eventDate: event.event_date,
                      venueName: event.venue_name,
                      language: preferredLang,
                      ingredients: exportRows,
                      utensilCounts,
                    });
                    pushToast({
                      kind: 'success',
                      title: `Moin Slip PDF downloaded (${preferredLang})`,
                      description: file,
                    });
                  }}
                >
                  Download {preferredLang} PDF
                </Button>
                <Button
                  size="sm"
                  variant="outline"
                  icon={<Languages className="h-3.5 w-3.5" />}
                  onClick={() => setTranslateOpen(true)}
                >
                  WhatsApp / AI Translate
                </Button>
                <Button
                  size="sm"
                  variant="outline"
                  icon={<Printer className="h-3.5 w-3.5" />}
                  onClick={() => window.print()}
                >
                  Print
                </Button>
              </div>
            )
          }
        />
        {showUtensils && (
          <div className="no-print border-b border-[var(--border-subtle)] bg-[var(--bg-subtle)]/50 px-5 py-4">
            <p className="mb-3 text-xs font-semibold text-[var(--text-secondary)]">
              Fuel (Diesel / Pullalu), Disposables &amp; Utensils (వంట సామాన్లు) — included directly on your PDF slip
            </p>
            <VantaSamanluGrid
              language={preferredLang}
              utensilCounts={utensilCounts}
              onChangeCount={(rowId, value) =>
                setUtensilCounts((prev) => ({ ...prev, [rowId]: value }))
              }
            />
          </div>
        )}
        <CardContent className="p-0 overflow-x-auto">
          {computedRequirements.length === 0 ? (
            <p className="p-8 text-center text-xs text-slate-500">
              Assign a menu or add individual dishes above (or via Event Builder) to generate the guest-scaled ingredient sheet.
            </p>
          ) : (
            <table className="w-full text-left text-xs">
              <thead className="border-b border-slate-100 dark:border-stone-800 bg-slate-50/70 dark:bg-stone-950/40 uppercase text-slate-500">
                <tr>
                  <th className="px-5 py-2.5">#</th>
                  <th className="px-5 py-2.5">Ingredient ({preferredLang})</th>
                  <th className="px-5 py-2.5 text-right">
                    Quantity Needed ({event.guest_count} guests)
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-stone-800">
                {computedRequirements.map((req, idx) => {
                  const tName = translateTermBuiltIn(req.name, preferredLang, 'ingredient');
                  const tUnit = translateTermBuiltIn(req.unit, preferredLang, 'unit');
                  return (
                    <tr key={req.key}>
                      <td className="px-5 py-2.5 font-mono-num text-slate-400">{idx + 1}</td>
                      <td className="px-5 py-2.5">
                        <span className="font-semibold text-sm">{tName}</span>
                        {tName !== req.name && (
                          <span className="ml-1.5 text-xs text-slate-400">({req.name})</span>
                        )}
                      </td>
                      <td className="px-5 py-2.5 text-right font-mono-num text-sm font-bold">
                        {formatQuantity(req.required_qty, req.unit)} {tUnit}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          )}
        </CardContent>
      </Card>

      <VantaSamanluPromptModal
        open={utensilPromptOpen}
        onClose={() => setUtensilPromptOpen(false)}
        language={preferredLang}
        utensilCounts={utensilCounts}
        onChangeCount={(rowId, value) =>
          setUtensilCounts((prev) => ({ ...prev, [rowId]: value }))
        }
        onConfirmDownload={() => {
          const file = downloadIngredientsPdf({
            title: `${event.booking_ref} — ${event.title}`,
            subtitle: 'MOIN CATERING — Guest-Scaled Kitchen Provision Slip',
            guestCount: event.guest_count,
            eventDate: event.event_date,
            venueName: event.venue_name,
            language: preferredLang,
            ingredients: exportRows,
            utensilCounts,
          });
          setUtensilPromptOpen(false);
          pushToast({
            kind: 'success',
            title: `Moin Slip PDF downloaded (${preferredLang})`,
            description: file,
          });
        }}
      />

      <TranslateKitchenModal
        open={translateOpen}
        onClose={() => setTranslateOpen(false)}
        title={`${event.booking_ref} Kitchen Sheet`}
        guestCount={event.guest_count}
        eventDate={event.event_date}
        venueName={event.venue_name}
        defaultLanguage={preferredLang}
        ingredients={exportRows}
      />
    </div>
  );
}
