import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import {
  Flame,
  FolderPlus,
  Layers,
  Plus,
  RefreshCw,
  Search,
  ShoppingCart,
  Sparkles,
  Tag,
  Trash2,
} from 'lucide-react';
import {
  addEventService,
  applyTemplateToNewDraft,
  createCatalogCategory,
  deleteCatalogItem,
  fetchCatalogCategories,
  fetchCatalogItems,
  fetchEventTemplates,
  fetchVendors,
  upsertCatalogItem,
} from '../../services/catalogService';
import { fetchMenuRecommendations, syncRecipesToCatalog } from '../../services/aiService';
import { evaluateMarginHealth } from '../../lib/recommendations';
import { fetchCustomers, fetchEvents } from '../../services/api';
import { useAuth } from '../../contexts/AuthContext';
import { formatCurrency, formatDate, getErrorMessage, getTodayDateStr } from '../../lib/formatters';
import { calculatePackageTotals } from '../../lib/calculations';
import { resolveCatalogItemImage } from '../../lib/visualAssets';
import type {
  CatalogItem,
  EventTemplate,
  FulfillmentType,
  PricingMethod,
} from '../../types/database';
import { Card, CardContent, CardHeader } from '../../components/ui/Card';
import { Input, Select, Textarea } from '../../components/ui/Input';
import { Button } from '../../components/ui/Button';
import { Badge } from '../../components/ui/Badge';
import { Modal } from '../../components/ui/Modal';
import { useToast } from '../../components/ui/Toast';

export function EventBuilderPage() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { profile, settings, hasPermission } = useAuth();
  const { pushToast } = useToast();

  const canManageCatalog = hasPermission('can_manage_catalog');
  const canViewFinancials = hasPermission('can_view_financials');
  const canEditBookings = hasPermission('can_edit_bookings');
  const canCreateBookings = hasPermission('can_create_bookings');

  const symbol = settings?.currency_symbol ?? '₹';
  const code = settings?.currency_code ?? 'INR';

  const [activeTab, setActiveTab] = useState<'builder' | 'catalog' | 'templates'>('builder');
  const [search, setSearch] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<string>('all');
  const [selectedEventId, setSelectedEventId] = useState<string>('');
  const [cart, setCart] = useState<Array<{ item: CatalogItem; quantity: number; useGuest: boolean }>>([]);
  const [discount, setDiscount] = useState(0);
  const [savingPackage, setSavingPackage] = useState(false);
  const [syncingRecipes, setSyncingRecipes] = useState(false);

  // Modals
  const [categoryModalOpen, setCategoryModalOpen] = useState(false);
  const [newCategoryName, setNewCategoryName] = useState('');
  const [itemModalOpen, setItemModalOpen] = useState(false);
  const [editingItem, setEditingItem] = useState<CatalogItem | null>(null);
  const [applyTemplate, setApplyTemplate] = useState<EventTemplate | null>(null);

  // Item Form state
  const [itemName, setItemName] = useState('');
  const [itemCategoryId, setItemCategoryId] = useState('');
  const [itemCustDesc, setItemCustDesc] = useState('');
  const [itemImageUrl, setItemImageUrl] = useState('');
  const [itemPricingMethod, setItemPricingMethod] = useState<PricingMethod>('fixed');
  const [itemUnitLabel, setItemUnitLabel] = useState('package');
  const [itemSellingPrice, setItemSellingPrice] = useState(0);
  const [itemInternalCost, setItemInternalCost] = useState(0);
  const [itemFulfillment, setItemFulfillment] = useState<FulfillmentType>('in_house');
  const [itemPartnerId, setItemPartnerId] = useState('');
  const [itemNotes, setItemNotes] = useState('');

  // Apply Template state
  const [tplCustomerId, setTplCustomerId] = useState('');
  const [tplTitle, setTplTitle] = useState('');
  const [tplDate, setTplDate] = useState(() => getTodayDateStr());
  const [tplTime, setTplTime] = useState('11:00');
  const [tplVenue, setTplVenue] = useState('');
  const [tplGuests, setTplGuests] = useState(200);

  const { data: categories = [] } = useQuery({
    queryKey: ['catalog_categories'],
    queryFn: fetchCatalogCategories,
  });
  const { data: items = [] } = useQuery({
    queryKey: ['catalog_items'],
    queryFn: fetchCatalogItems,
  });
  const { data: vendors = [] } = useQuery({
    queryKey: ['vendors'],
    queryFn: fetchVendors,
  });
  const { data: events = [] } = useQuery({
    queryKey: ['events'],
    queryFn: () => fetchEvents(),
  });
  const { data: templates = [] } = useQuery({
    queryKey: ['event_templates'],
    queryFn: fetchEventTemplates,
  });
  const { data: customers = [] } = useQuery({
    queryKey: ['customers', ''],
    queryFn: () => fetchCustomers(''),
  });

  const activeEvents = useMemo(
    () => events.filter((e) => e.booking_status === 'draft' || e.booking_status === 'confirmed'),
    [events]
  );

  const targetEvent = useMemo(
    () => activeEvents.find((e) => e.id === selectedEventId) ?? null,
    [activeEvents, selectedEventId]
  );

  const cartItemNames = useMemo(() => cart.map((c) => c.item.name), [cart]);

  const { data: aiRecs } = useQuery({
    queryKey: ['menu_recommendations', cartItemNames, targetEvent?.event_type_name ?? null],
    queryFn: () =>
      fetchMenuRecommendations({
        selectedItems: cartItemNames,
        eventType: targetEvent?.event_type_name ?? null,
      }),
  });

  const trendingNameSet = useMemo(
    () => new Set((aiRecs?.trending_items ?? []).slice(0, 5).map((t) => t.item_name.toLowerCase())),
    [aiRecs]
  );

  const handleSyncRecipes = async () => {
    setSyncingRecipes(true);
    try {
      const added = await syncRecipesToCatalog();
      await queryClient.invalidateQueries({ queryKey: ['catalog_items'] });
      pushToast({
        kind: 'success',
        title: added > 0 ? `Synced ${added} dish(es) to Catalog` : 'All recipes are already in Catalog',
      });
    } catch (err) {
      pushToast({
        kind: 'error',
        title: 'Sync failed',
        description: err instanceof Error ? err.message : 'Run migration 0009 first.',
      });
    } finally {
      setSyncingRecipes(false);
    }
  };

  const filteredItems = useMemo(() => {
    const q = search.trim().toLowerCase();
    return items.filter((item) => {
      if (!item.is_active) return false;
      if (selectedCategory !== 'all' && item.category_id !== selectedCategory) return false;
      if (q) {
        const hay = `${item.name} ${item.customer_description ?? ''} ${item.category?.name ?? ''}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [items, search, selectedCategory]);

  const addToCart = (item: CatalogItem) => {
    const useGuest = item.pricing_method === 'per_person';
    const qty = useGuest ? (targetEvent?.guest_count ?? 100) : 1;
    setCart((prev) => {
      const existing = prev.find((c) => c.item.id === item.id);
      if (existing) {
        return prev.map((c) => (c.item.id === item.id ? { ...c, quantity: c.quantity + 1 } : c));
      }
      return [...prev, { item, quantity: qty, useGuest }];
    });
  };

  const cartSummary = useMemo(
    () =>
      calculatePackageTotals(
        cart.map((c) => ({
          quantity: c.quantity,
          unitSellingPrice: Number(c.item.selling_price),
          unitInternalCost: Number(c.item.internal_cost),
        })),
        discount
      ),
    [cart, discount]
  );

  const handleSaveCartToEvent = async () => {
    if (!targetEvent || cart.length === 0) return;
    setSavingPackage(true);
    try {
      for (const entry of cart) {
        await addEventService({
          event_id: targetEvent.id,
          catalog_item_id: entry.item.id,
          category_name: entry.item.category?.name ?? 'General',
          item_name: entry.item.name,
          customer_description: entry.item.customer_description,
          pricing_method: entry.item.pricing_method,
          unit_label: entry.item.unit_label,
          quantity: entry.quantity,
          use_guest_count: entry.useGuest,
          unit_selling_price: entry.item.selling_price,
          unit_internal_cost: entry.item.internal_cost,
          fulfillment_type: entry.item.fulfillment_type,
          partner_id: entry.item.default_partner_id,
        });
      }
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ['event_services', targetEvent.id] }),
        queryClient.invalidateQueries({ queryKey: ['event', targetEvent.id] }),
        queryClient.invalidateQueries({ queryKey: ['events'] }),
      ]);
      setCart([]);
      pushToast({
        kind: 'success',
        title: `Package added to ${targetEvent.booking_ref}`,
        description: 'Event selling total and internal cost estimates updated on server.',
      });
      navigate(`/events/${targetEvent.id}?tab=services`);
    } catch (err) {
      pushToast({
        kind: 'error',
        title: 'Failed to save package',
        description: getErrorMessage(err, 'Database error'),
      });
    } finally {
      setSavingPackage(false);
    }
  };

  const openItemModal = (item?: CatalogItem) => {
    setEditingItem(item ?? null);
    setItemName(item?.name ?? '');
    setItemCategoryId(item?.category_id ?? categories[0]?.id ?? '');
    setItemCustDesc(item?.customer_description ?? '');
    setItemImageUrl(item?.image_url ?? '');
    setItemPricingMethod(item?.pricing_method ?? 'fixed');
    setItemUnitLabel(item?.unit_label ?? 'package');
    setItemSellingPrice(item?.selling_price ?? 0);
    setItemInternalCost(item?.internal_cost ?? 0);
    setItemFulfillment(item?.fulfillment_type ?? 'in_house');
    setItemPartnerId(item?.default_partner_id ?? '');
    setItemNotes(item?.notes ?? '');
    setItemModalOpen(true);
  };

  const handleSaveCatalogItem = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await upsertCatalogItem({
        id: editingItem?.id,
        category_id: itemCategoryId,
        name: itemName,
        customer_description: itemCustDesc,
        image_url: itemImageUrl,
        pricing_method: itemPricingMethod,
        unit_label: itemUnitLabel,
        selling_price: itemSellingPrice,
        internal_cost: itemInternalCost,
        fulfillment_type: itemFulfillment,
        default_partner_id: itemFulfillment === 'partner' ? itemPartnerId || null : null,
        notes: itemNotes,
      });
      await queryClient.invalidateQueries({ queryKey: ['catalog_items'] });
      setItemModalOpen(false);
      pushToast({ kind: 'success', title: editingItem ? 'Catalog item updated' : 'Catalog item added' });
    } catch (err) {
      pushToast({
        kind: 'error',
        title: 'Failed to save catalog item',
        description: getErrorMessage(err),
      });
    }
  };

  const handleCreateCategory = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newCategoryName.trim()) return;
    try {
      await createCatalogCategory(newCategoryName);
      setNewCategoryName('');
      setCategoryModalOpen(false);
      await queryClient.invalidateQueries({ queryKey: ['catalog_categories'] });
      pushToast({ kind: 'success', title: 'Category created' });
    } catch (err) {
      pushToast({
        kind: 'error',
        title: 'Could not create category',
        description: getErrorMessage(err),
      });
    }
  };

  const handleApplyTemplate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!applyTemplate || !profile || !tplCustomerId) return;
    try {
      const created = await applyTemplateToNewDraft({
        template: applyTemplate,
        customerId: tplCustomerId,
        title: tplTitle,
        eventDate: tplDate,
        startTime: tplTime,
        venueName: tplVenue,
        guestCount: tplGuests,
        actorId: profile.id,
      });
      await queryClient.invalidateQueries({ queryKey: ['events'] });
      setApplyTemplate(null);
      pushToast({
        kind: 'success',
        title: `Draft ${created.booking_ref} created from template`,
      });
      navigate(`/events/${created.id}`);
    } catch (err) {
      pushToast({
        kind: 'error',
        title: 'Template apply failed',
        description: getErrorMessage(err),
      });
    }
  };

  return (
    <div className="space-y-5">
      {/* Sub-navigation */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="inline-flex rounded-xl border border-slate-200 dark:border-stone-800 bg-white dark:bg-stone-900 p-1 text-xs">
          {(
            [
              { id: 'builder', label: 'Visual Event Builder', icon: ShoppingCart },
              { id: 'catalog', label: 'MOIN EVENTS Catalog', icon: Tag },
              { id: 'templates', label: 'Reusable Templates', icon: Layers },
            ] as const
          ).map((t) => {
            const Icon = t.icon;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => setActiveTab(t.id)}
                className={`flex items-center gap-1.5 rounded-lg px-3 py-1.5 font-medium cursor-pointer ${
                  activeTab === t.id
                    ? 'bg-amber-700 text-white'
                    : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-stone-800'
                }`}
              >
                <Icon className="h-3.5 w-3.5" />
                {t.label}
              </button>
            );
          })}
        </div>

        {canManageCatalog && (
          <div className="flex flex-wrap gap-2">
            <Button
              variant="outline"
              size="sm"
              loading={syncingRecipes}
              icon={<RefreshCw className="h-3.5 w-3.5" />}
              onClick={() => void handleSyncRecipes()}
            >
              Sync Recipes to Catalog
            </Button>
            <Button
              variant="outline"
              size="sm"
              icon={<FolderPlus className="h-3.5 w-3.5" />}
              onClick={() => setCategoryModalOpen(true)}
            >
              Add Category
            </Button>
            <Button size="sm" icon={<Plus className="h-3.5 w-3.5" />} onClick={() => openItemModal()}>
              Add Catalog Item
            </Button>
          </div>
        )}
      </div>

      {/* Builder Tab */}
      {activeTab === 'builder' && (
        <div className="grid grid-cols-1 gap-6 xl:grid-cols-12">
          <div className="space-y-4 xl:col-span-8">
            <Card>
              <CardContent className="flex flex-wrap items-center gap-3">
                <div className="relative flex-1 min-w-[200px]">
                  <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
                  <Input
                    placeholder="Search MOIN EVENTS catalog..."
                    className="pl-9"
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                  />
                </div>
                <Select
                  value={selectedCategory}
                  onChange={(e) => setSelectedCategory(e.target.value)}
                  className="w-52"
                >
                  <option value="all">All Categories</option>
                  {categories.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </Select>
              </CardContent>
            </Card>

            {/* AI Trending Strip */}
            {(aiRecs?.trending_items?.length ?? 0) > 0 && (
              <Card>
                <CardContent className="py-3.5 space-y-2">
                  <div className="flex items-center justify-between text-xs">
                    <span className="inline-flex items-center gap-1.5 font-semibold text-amber-700 dark:text-amber-400">
                      <Flame className="h-4 w-4" /> Trending in MOIN EVENTS ({aiRecs?.total_bookings_analyzed} bookings analyzed)
                    </span>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {(aiRecs?.trending_items ?? []).slice(0, 6).map((tr) => {
                      const matched = items.find(
                        (ci) => ci.name.toLowerCase() === tr.item_name.toLowerCase()
                      );
                      return (
                        <button
                          key={tr.item_name}
                          type="button"
                          disabled={!matched}
                          onClick={() => matched && addToCart(matched)}
                          className="inline-flex items-center gap-1.5 rounded-full border border-champagne-200 dark:border-champagne-800/60 bg-champagne-50/70 dark:bg-champagne-950/40 px-3 py-1 text-xs font-medium hover:brightness-95 disabled:opacity-60 cursor-pointer"
                        >
                          <span>{tr.item_name}</span>
                          <span className="font-mono-num text-[10px] text-champagne-700 dark:text-champagne-300">
                            ({tr.booking_count}x)
                          </span>
                          {matched && <Plus className="h-3 w-3 text-champagne-700 dark:text-champagne-300" />}
                        </button>
                      );
                    })}
                  </div>
                </CardContent>
              </Card>
            )}

            {filteredItems.length === 0 ? (
              <Card>
                <CardContent className="py-12 text-center text-sm text-slate-500">
                  No catalog items yet. Click &ldquo;Sync Recipes to Catalog&rdquo; or &ldquo;Add Catalog Item&rdquo; to assemble packages.
                </CardContent>
              </Card>
            ) : (
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                {filteredItems.map((item) => (
                  <Card key={item.id} className="overflow-hidden flex flex-col justify-between">
                    <div className="relative h-32 w-full overflow-hidden bg-stone-900">
                      <img
                        src={resolveCatalogItemImage(item)}
                        alt={item.name}
                        className="h-full w-full object-cover"
                      />
                      <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-black/20 to-transparent" />
                      <div className="absolute top-2.5 left-2.5 flex flex-wrap gap-1">
                        <Badge tone="blue">{item.category?.name ?? 'Service'}</Badge>
                        {trendingNameSet.has(item.name.toLowerCase()) && (
                          <Badge tone="rose">
                            <Flame className="h-3 w-3" /> Trending
                          </Badge>
                        )}
                      </div>
                      <div className="absolute top-2.5 right-2.5">
                        <Badge tone={item.fulfillment_type === 'in_house' ? 'emerald' : 'purple'}>
                          {item.fulfillment_type === 'in_house' ? 'In-House' : 'Partner'}
                        </Badge>
                      </div>
                      <h4 className="absolute bottom-2.5 left-3 right-3 font-editorial text-base font-bold text-white truncate">
                        {item.name}
                      </h4>
                    </div>
                    <CardContent className="space-y-3">
                      {item.customer_description && (
                        <p className="text-xs text-[var(--text-muted)]">
                          {item.customer_description}
                        </p>
                      )}
                      <div className="flex items-end justify-between border-t border-[var(--border-subtle)] pt-3">
                        <div>
                          <p className="font-mono-num text-base font-bold text-[var(--text-primary)]">
                            {formatCurrency(item.selling_price, symbol, code)}
                          </p>
                          <p className="text-[11px] text-[var(--text-muted)]">
                            {item.pricing_method.replace('_', ' ')} / {item.unit_label}
                          </p>
                          {canViewFinancials && (
                            <p className="text-[11px] text-[var(--text-muted)]">
                              Internal cost: {formatCurrency(item.internal_cost, symbol, code)}
                            </p>
                          )}
                        </div>
                        <Button
                          size="sm"
                          icon={<Plus className="h-3.5 w-3.5" />}
                          disabled={!item.is_available}
                          onClick={() => addToCart(item)}
                        >
                          Add
                        </Button>
                      </div>
                    </CardContent>
                  </Card>
                ))}
              </div>
            )}
          </div>

          {/* Package Summary Cart */}
          <Card className="xl:col-span-4 h-fit sticky top-20">
            <CardHeader
              title="Package Builder Cart"
              subtitle="MOIN EVENTS customer package & AI recommendations"
            />
            <CardContent className="space-y-4">
              <Select
                label="Target Event Booking"
                value={selectedEventId}
                onChange={(e) => setSelectedEventId(e.target.value)}
              >
                <option value="">Select an event...</option>
                {activeEvents.map((ev) => (
                  <option key={ev.id} value={ev.id}>
                    {ev.booking_ref} · {ev.customer?.full_name ?? ev.title} ({ev.guest_count} guests)
                  </option>
                ))}
              </Select>

              {cart.length === 0 ? (
                <div className="rounded-xl border border-dashed border-slate-300 dark:border-slate-700 p-6 text-center text-xs text-slate-500">
                  Add catalog services from the left to build a package.
                </div>
              ) : (
                <div className="space-y-2.5 max-h-64 overflow-y-auto pr-1">
                  {cart.map((entry) => (
                    <div
                      key={entry.item.id}
                      className="rounded-lg border border-slate-200 dark:border-stone-800 p-2.5 text-xs space-y-1.5"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-semibold">{entry.item.name}</span>
                        <button
                          type="button"
                          onClick={() =>
                            setCart((prev) => prev.filter((c) => c.item.id !== entry.item.id))
                          }
                          className="text-slate-400 hover:text-rose-600 cursor-pointer"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                      <div className="flex items-center justify-between gap-2">
                        <input
                          type="number"
                          min={1}
                          value={entry.quantity}
                          onChange={(e) => {
                            const val = Math.max(1, Number(e.target.value));
                            setCart((prev) =>
                              prev.map((c) =>
                                c.item.id === entry.item.id ? { ...c, quantity: val } : c
                              )
                            );
                          }}
                          className="w-20 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-stone-950 px-2 py-1 font-mono-num"
                        />
                        <span className="font-mono-num font-semibold">
                          {formatCurrency(entry.quantity * entry.item.selling_price, symbol, code)}
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              )}

              {/* AI Co-Selection & Event Upsell Recommendations */}
              {((aiRecs?.co_selections?.length ?? 0) > 0 ||
                (aiRecs?.event_type_pairings?.length ?? 0) > 0) && (
                <div className="rounded-xl border border-amber-200 dark:border-amber-900/60 bg-amber-50/50 dark:bg-amber-950/30 p-3 space-y-2">
                  <p className="flex items-center gap-1.5 text-xs font-semibold text-amber-800 dark:text-amber-300">
                    <Sparkles className="h-3.5 w-3.5" /> AI Recommended Pairings
                  </p>
                  <div className="space-y-1.5">
                    {(aiRecs?.co_selections ?? []).slice(0, 4).map((rec) => {
                      const matched = items.find(
                        (ci) => ci.name.toLowerCase() === rec.item_name.toLowerCase()
                      );
                      const inCart = cart.some(
                        (c) => c.item.name.toLowerCase() === rec.item_name.toLowerCase()
                      );
                      if (inCart) return null;
                      return (
                        <div
                          key={`co-${rec.item_name}`}
                          className="flex items-center justify-between gap-2 text-[11px]"
                        >
                          <div className="min-w-0">
                            <p className="font-semibold truncate">{rec.item_name}</p>
                            <p className="text-slate-500">
                              Selected together in {rec.confidence_pct}% ({rec.co_count}/{rec.base_count}) bookings
                            </p>
                          </div>
                          {matched && (
                            <Button
                              size="sm"
                              variant="outline"
                              onClick={() => addToCart(matched)}
                            >
                              + Add
                            </Button>
                          )}
                        </div>
                      );
                    })}
                    {(aiRecs?.event_type_pairings ?? [])
                      .filter(
                        (ep) =>
                          !cart.some((c) => c.item.name.toLowerCase() === ep.item_name.toLowerCase())
                      )
                      .slice(0, 3)
                      .map((ep) => {
                        const matched = items.find(
                          (ci) => ci.name.toLowerCase() === ep.item_name.toLowerCase()
                        );
                        return (
                          <div
                            key={`ep-${ep.item_name}`}
                            className="flex items-center justify-between gap-2 text-[11px]"
                          >
                            <div className="min-w-0">
                              <p className="font-semibold truncate">{ep.item_name}</p>
                              <p className="text-slate-500">
                                {ep.adoption_pct}% of {targetEvent?.event_type_name} bookings
                              </p>
                            </div>
                            {matched && (
                              <Button
                                size="sm"
                                variant="outline"
                                onClick={() => addToCart(matched)}
                              >
                                + Add
                              </Button>
                            )}
                          </div>
                        );
                      })}
                  </div>
                </div>
              )}

              <Input
                label="Package Discount Preview"
                type="number"
                min={0}
                value={discount}
                onChange={(e) => setDiscount(Math.max(0, Number(e.target.value)))}
              />

              <div className="space-y-1.5 rounded-xl bg-slate-50 dark:bg-stone-950/60 p-3 text-xs">
                <div className="flex justify-between">
                  <span>Selling Total</span>
                  <span className="font-mono-num font-bold">
                    {formatCurrency(cartSummary.netSelling, symbol, code)}
                  </span>
                </div>
                {canViewFinancials && (
                  <>
                    <div className="flex justify-between text-slate-500">
                      <span>Est. Internal Cost</span>
                      <span className="font-mono-num">
                        {formatCurrency(cartSummary.internalCost, symbol, code)}
                      </span>
                    </div>
                    <div className="flex justify-between font-semibold text-emerald-700 dark:text-emerald-400">
                      <span>Est. Gross Profit</span>
                      <span className="font-mono-num">
                        {formatCurrency(cartSummary.estimatedGrossProfit, symbol, code)}
                      </span>
                    </div>
                    {cart.length > 0 && (() => {
                      const advisor = evaluateMarginHealth({
                        netSelling: cartSummary.netSelling,
                        internalCost: cartSummary.internalCost,
                        guestCount: targetEvent?.guest_count ?? 100,
                      });
                      return (
                        <p
                          className={`pt-1 text-[11px] ${
                            advisor.status === 'low'
                              ? 'text-rose-600'
                              : advisor.status === 'tight'
                                ? 'text-amber-600'
                                : 'text-emerald-700 dark:text-emerald-400'
                          }`}
                        >
                          AI Margin Advisor: {advisor.advice}
                        </p>
                      );
                    })()}
                  </>
                )}
              </div>

              <Button
                className="w-full"
                disabled={!targetEvent || cart.length === 0 || !canEditBookings}
                loading={savingPackage}
                icon={<Sparkles className="h-4 w-4" />}
                onClick={() => void handleSaveCartToEvent()}
              >
                Add Package to Event
              </Button>
            </CardContent>
          </Card>
        </div>
      )}

      {/* Catalog Management Tab */}
      {activeTab === 'catalog' && (
        <Card>
          <CardHeader
            title="Stages, Decor & Services Catalog"
            subtitle="Add, edit, or delete any stage, decor, lighting, sound, or service directly here — no coding needed."
            action={
              canManageCatalog && (
                <div className="flex flex-wrap items-center gap-2">
                  <Button
                    variant="outline"
                    size="sm"
                    icon={<FolderPlus className="h-3.5 w-3.5" />}
                    onClick={() => setCategoryModalOpen(true)}
                  >
                    New Category
                  </Button>
                  <Button
                    size="sm"
                    icon={<Plus className="h-3.5 w-3.5" />}
                    onClick={() => openItemModal()}
                  >
                    Add Stage / Service
                  </Button>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => navigate('/catering')}
                  >
                    Manage Menus
                  </Button>
                </div>
              )
            }
          />
          <CardContent className="p-0 overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-slate-100 dark:border-stone-800 bg-slate-50/70 dark:bg-stone-950/40 text-xs uppercase text-slate-500">
                <tr>
                  <th className="px-5 py-3">Item</th>
                  <th className="px-5 py-3">Category</th>
                  <th className="px-5 py-3">Pricing</th>
                  <th className="px-5 py-3">Fulfillment</th>
                  <th className="px-5 py-3 text-right">Selling Price</th>
                  {canViewFinancials && <th className="px-5 py-3 text-right">Internal Cost</th>}
                  <th className="px-5 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-stone-800">
                {items.map((item) => (
                  <tr key={item.id}>
                    <td className="px-5 py-3">
                      <p className="font-semibold">{item.name}</p>
                      <p className="text-xs text-slate-500">{item.customer_description}</p>
                    </td>
                    <td className="px-5 py-3 text-xs">{item.category?.name}</td>
                    <td className="px-5 py-3 text-xs capitalize">
                      {item.pricing_method.replace('_', ' ')} ({item.unit_label})
                    </td>
                    <td className="px-5 py-3 text-xs">
                      {item.fulfillment_type === 'in_house'
                        ? 'MOIN EVENTS In-House'
                        : `Partner: ${item.partner?.company_name ?? 'Unassigned'}`}
                    </td>
                    <td className="px-5 py-3 text-right font-mono-num text-xs font-semibold">
                      {formatCurrency(item.selling_price, symbol, code)}
                    </td>
                    {canViewFinancials && (
                      <td className="px-5 py-3 text-right font-mono-num text-xs text-slate-500">
                        {formatCurrency(item.internal_cost, symbol, code)}
                      </td>
                    )}
                    <td className="px-5 py-3 text-right">
                      {canManageCatalog && (
                        <div className="inline-flex items-center gap-1">
                          <Button variant="ghost" size="sm" onClick={() => openItemModal(item)}>
                            Edit
                          </Button>
                          <button
                            type="button"
                            title="Delete item"
                            onClick={async () => {
                              try {
                                await deleteCatalogItem(item.id);
                                await queryClient.invalidateQueries({ queryKey: ['catalog_items'] });
                                pushToast({ kind: 'success', title: `"${item.name}" removed` });
                              } catch (err) {
                                pushToast({
                                  kind: 'error',
                                  title: 'Could not delete item',
                                  description: getErrorMessage(err),
                                });
                              }
                            }}
                            className="rounded-lg p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600 dark:hover:bg-rose-950/40 cursor-pointer"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </CardContent>
        </Card>
      )}

      {/* Templates Tab */}
      {activeTab === 'templates' && (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
          {templates.length === 0 ? (
            <Card className="col-span-full">
              <CardContent className="py-10 text-center text-sm text-slate-500">
                No reusable templates yet. Open any Event Workspace &rarr; Services tab and click
                &ldquo;Save as Reusable Template&rdquo;.
              </CardContent>
            </Card>
          ) : (
            templates.map((tpl) => (
              <Card key={tpl.id}>
                <CardContent className="space-y-3">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <Badge tone="amber">{tpl.default_event_type_name}</Badge>
                      <h4 className="mt-1.5 font-semibold">{tpl.name}</h4>
                    </div>
                    <span className="text-xs text-slate-400">{formatDate(tpl.created_at)}</span>
                  </div>
                  <p className="text-xs text-slate-500">
                    Suggested Guests: <strong>{tpl.suggested_guest_count}</strong> ·{' '}
                    {tpl.services_snapshot.length} services · {tpl.schedule_snapshot.length}{' '}
                    schedule items
                  </p>
                  {canCreateBookings && (
                    <Button
                      size="sm"
                      className="w-full"
                      onClick={() => {
                        setApplyTemplate(tpl);
                        setTplCustomerId(customers[0]?.id ?? '');
                        setTplTitle(tpl.name);
                        setTplGuests(tpl.suggested_guest_count);
                        setTplVenue('');
                      }}
                    >
                      Apply as New Draft Event
                    </Button>
                  )}
                </CardContent>
              </Card>
            ))
          )}
        </div>
      )}

      {/* Add Category Modal */}
      <Modal
        open={categoryModalOpen}
        onClose={() => setCategoryModalOpen(false)}
        title="Add Catalog Category"
      >
        <form onSubmit={(e) => void handleCreateCategory(e)} className="space-y-4">
          <Input
            label="Category Name"
            required
            value={newCategoryName}
            onChange={(e) => setNewCategoryName(e.target.value)}
          />
          <div className="flex justify-end gap-2">
            <Button variant="ghost" onClick={() => setCategoryModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit">Create Category</Button>
          </div>
        </form>
      </Modal>

      {/* Catalog Item Modal */}
      <Modal
        open={itemModalOpen}
        onClose={() => setItemModalOpen(false)}
        title={editingItem ? 'Edit Catalog Item' : 'New Catalog Item'}
        maxWidthClass="max-w-2xl"
      >
        <form onSubmit={(e) => void handleSaveCatalogItem(e)} className="space-y-4">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <Input
              label="Item Name"
              required
              value={itemName}
              onChange={(e) => setItemName(e.target.value)}
            />
            <Select
              label="Category"
              value={itemCategoryId}
              onChange={(e) => setItemCategoryId(e.target.value)}
            >
              {categories.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </Select>
            <Select
              label="Pricing Method"
              value={itemPricingMethod}
              onChange={(e) => setItemPricingMethod(e.target.value as PricingMethod)}
            >
              <option value="fixed">Fixed Package</option>
              <option value="per_person">Per Person (Guest Scaled)</option>
              <option value="per_unit">Quantity / Per Unit</option>
              <option value="custom">Custom</option>
            </Select>
            <Input
              label="Unit Label"
              value={itemUnitLabel}
              onChange={(e) => setItemUnitLabel(e.target.value)}
            />
            <Input
              label="Customer Selling Price"
              type="number"
              min={0}
              step="0.01"
              value={itemSellingPrice}
              onChange={(e) => setItemSellingPrice(Number(e.target.value))}
            />
            <Input
              label="Internal Cost (Hidden from Customers)"
              type="number"
              min={0}
              step="0.01"
              value={itemInternalCost}
              onChange={(e) => setItemInternalCost(Number(e.target.value))}
            />
            <Select
              label="Fulfillment Type"
              value={itemFulfillment}
              onChange={(e) => setItemFulfillment(e.target.value as FulfillmentType)}
            >
              <option value="in_house">MOIN EVENTS In-House</option>
              <option value="partner">External Partner</option>
            </Select>
            {itemFulfillment === 'partner' && (
              <Select
                label="Default Internal Partner"
                value={itemPartnerId}
                onChange={(e) => setItemPartnerId(e.target.value)}
              >
                <option value="">Unassigned</option>
                {vendors.map((v) => (
                  <option key={v.id} value={v.id}>
                    {v.company_name} ({v.phone})
                  </option>
                ))}
              </Select>
            )}
          </div>
          <div className="space-y-2">
            <Input
              label="Stage / Service Image URL or Uploaded Photo (Optional)"
              placeholder="/images/stages/royal-wedding-stage.jpg"
              value={itemImageUrl}
              onChange={(e) => setItemImageUrl(e.target.value)}
            />
            <div className="flex flex-wrap items-center gap-1.5">
              {[
                { label: 'Royal Stage', url: '/images/stages/royal-wedding-stage.jpg' },
                { label: 'Reception Decor', url: '/images/stages/reception-decor.jpg' },
                { label: 'Banquet Buffet', url: '/images/stages/banquet-buffet.jpg' },
              ].map((preset) => (
                <button
                  key={preset.url}
                  type="button"
                  onClick={() => setItemImageUrl(preset.url)}
                  className={`rounded-lg border px-2.5 py-1 text-[11px] font-medium cursor-pointer ${
                    itemImageUrl === preset.url
                      ? 'border-champagne-600 bg-champagne-50 text-champagne-700 dark:bg-champagne-950/50 dark:text-champagne-300'
                      : 'border-[var(--border-subtle)] text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)]'
                  }`}
                >
                  {preset.label}
                </button>
              ))}
              <label className="rounded-lg border border-dashed border-[var(--border-subtle)] px-2.5 py-1 text-[11px] font-medium text-champagne-600 dark:text-champagne-400 hover:bg-[var(--bg-subtle)] cursor-pointer">
                Upload Photo
                <input
                  type="file"
                  accept="image/*"
                  className="hidden"
                  onChange={(e) => {
                    const file = e.target.files?.[0];
                    if (!file) return;
                    const reader = new FileReader();
                    reader.onload = () => {
                      if (typeof reader.result !== 'string') return;
                      const img = new Image();
                      img.onload = () => {
                        const maxW = 1024;
                        const scale = img.width > maxW ? maxW / img.width : 1;
                        const canvas = document.createElement('canvas');
                        canvas.width = Math.round(img.width * scale);
                        canvas.height = Math.round(img.height * scale);
                        const ctx = canvas.getContext('2d');
                        if (ctx) {
                          ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
                          setItemImageUrl(canvas.toDataURL('image/jpeg', 0.8));
                        } else if (typeof reader.result === 'string') {
                          setItemImageUrl(reader.result);
                        }
                      };
                      img.onerror = () => {
                        if (typeof reader.result === 'string') {
                          setItemImageUrl(reader.result);
                        }
                      };
                      img.src = reader.result;
                    };
                    reader.readAsDataURL(file);
                  }}
                />
              </label>
            </div>
            {itemImageUrl && (
              <img
                src={itemImageUrl}
                alt="Preview"
                className="h-28 w-full rounded-xl object-cover border border-[var(--border-subtle)]"
              />
            )}
          </div>
          <Textarea
            label="Customer-Facing Description (MOIN EVENTS branded)"
            value={itemCustDesc}
            onChange={(e) => setItemCustDesc(e.target.value)}
          />
          <Textarea
            label="Internal Notes"
            value={itemNotes}
            onChange={(e) => setItemNotes(e.target.value)}
          />
          <div className="flex justify-end gap-2">
            <Button variant="ghost" onClick={() => setItemModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit">Save Catalog Item</Button>
          </div>
        </form>
      </Modal>

      {/* Apply Template Modal */}
      <Modal
        open={Boolean(applyTemplate)}
        onClose={() => setApplyTemplate(null)}
        title={`Apply Template: ${applyTemplate?.name ?? ''}`}
        subtitle="Creates a new Draft booking without modifying the template."
      >
        <form onSubmit={(e) => void handleApplyTemplate(e)} className="space-y-4">
          <Select
            label="Customer"
            required
            value={tplCustomerId}
            onChange={(e) => setTplCustomerId(e.target.value)}
          >
            <option value="">Select customer...</option>
            {customers.map((c) => (
              <option key={c.id} value={c.id}>
                {c.full_name} ({c.phone})
              </option>
            ))}
          </Select>
          <Input
            label="New Event Title"
            required
            value={tplTitle}
            onChange={(e) => setTplTitle(e.target.value)}
          />
          <div className="grid grid-cols-2 gap-3">
            <Input
              label="Event Date"
              type="date"
              min={getTodayDateStr()}
              required
              value={tplDate}
              onChange={(e) => setTplDate(e.target.value)}
            />
            <Input
              label="Start Time"
              type="time"
              required
              value={tplTime}
              onChange={(e) => setTplTime(e.target.value)}
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <Input
              label="Venue"
              required
              value={tplVenue}
              onChange={(e) => setTplVenue(e.target.value)}
            />
            <Input
              label="Guest Count"
              type="number"
              min={1}
              required
              value={tplGuests}
              onChange={(e) => setTplGuests(Number(e.target.value))}
            />
          </div>
          <div className="flex justify-end gap-2">
            <Button variant="ghost" onClick={() => setApplyTemplate(null)}>
              Cancel
            </Button>
            <Button type="submit">Create Draft Event</Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
