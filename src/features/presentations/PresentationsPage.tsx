import { useMemo, useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import {
  Calendar,
  Check,
  Copy,
  FileText,
  Layers,
  MapPin,
  Plus,
  Printer,
  ShoppingBag,
  Sparkles,
  Trash2,
  Upload,
  Users,
  UtensilsCrossed,
} from 'lucide-react';
import {
  createQuickBooking,
  fetchEventTypes,
  fetchEvents,
  updateEvent,
} from '../../services/api';
import { getSupabaseClient } from '../../lib/supabase';
import {
  addEventService,
  fetchCatalogCategories,
  fetchCatalogItems,
  fetchEventSchedule,
  fetchEventServices,
  removeEventService,
} from '../../services/catalogService';
import {
  attachMenuToEvent,
  createMenuWithDishes,
  fetchEventMenus,
  fetchMenus,
  fetchRecipes,
  removeEventMenu,
} from '../../services/cateringInventoryService';
import {
  fetchEventDocuments,
  uploadEventDocument,
} from '../../services/operationsFinanceService';
import { invokeAiAssistant } from '../../services/aiService';
import { useAuth } from '../../contexts/AuthContext';
import { formatCurrency, formatDate, formatTime, getErrorMessage, getTodayDateStr } from '../../lib/formatters';
import {
  resolveCatalogItemImage,
  resolveDishImage,
  resolveMenuImage,
  STAGE_IMAGES,
} from '../../lib/visualAssets';
import type { CatalogItem, Menu, Recipe } from '../../types/database';
import { Card, CardContent, CardHeader } from '../../components/ui/Card';
import { Input, Select } from '../../components/ui/Input';
import { Button } from '../../components/ui/Button';
import { Badge } from '../../components/ui/Badge';
import { Modal } from '../../components/ui/Modal';
import { useToast } from '../../components/ui/Toast';
import { CraftMyPlate3D } from '../catering/CraftMyPlate3D';

type ShowcaseTab = 'plate3d' | 'menus' | 'stages' | 'proposal';
type PriceVisibility = 'itemized' | 'total_only' | 'hidden';

export function PresentationsPage({ fixedEventId }: { fixedEventId?: string }) {
  const queryClient = useQueryClient();
  const { profile, settings, hasPermission, isPresenter } = useAuth();
  const { pushToast } = useToast();

  const canModifyEvent = hasPermission('can_edit_bookings') || isPresenter;
  const canCreateProposal = hasPermission('can_create_bookings') || isPresenter;
  const symbol = settings?.currency_symbol ?? '₹';
  const code = settings?.currency_code ?? 'INR';

  const [showcaseTab, setShowcaseTab] = useState<ShowcaseTab>('plate3d');
  const [priceVisibility, setPriceVisibility] = useState<PriceVisibility>('itemized');
  const [stageCategoryFilter, setStageCategoryFilter] = useState<string>('all');
  const [selectedEventId, setSelectedEventId] = useState(fixedEventId ?? '');
  const [addingId, setAddingId] = useState<string | null>(null);

  // Quick New Client Proposal Modal
  const [newProposalOpen, setNewProposalOpen] = useState(false);
  const [newClientName, setNewClientName] = useState('');
  const [newClientPhone, setNewClientPhone] = useState('');
  const [newEventTitle, setNewEventTitle] = useState('');
  const [newEventType, setNewEventType] = useState('Wedding');
  const [newEventDate, setNewEventDate] = useState(() => getTodayDateStr());
  const [newEventVenue, setNewEventVenue] = useState('');
  const [newGuestCount, setNewGuestCount] = useState('300');
  const [guestDraft, setGuestDraft] = useState<string | null>(null);
  const [creatingProposal, setCreatingProposal] = useState(false);

  // Documents & AI quote modal
  const [docTitle, setDocTitle] = useState('');
  const [docType, setDocType] = useState('quotation');
  const [docFile, setDocFile] = useState<File | undefined>(undefined);
  const [uploading, setUploading] = useState(false);
  const [aiDraftOpen, setAiDraftOpen] = useState(false);
  const [aiDraftText, setAiDraftText] = useState('');
  const [draftingAi, setDraftingAi] = useState(false);

  const { data: events = [] } = useQuery({
    queryKey: ['events'],
    queryFn: () => fetchEvents(),
    enabled: !fixedEventId,
  });
  const activeEvents = useMemo(
    () => events.filter((e) => e.booking_status !== 'cancelled'),
    [events]
  );

  const activeEventId = fixedEventId || selectedEventId || activeEvents[0]?.id || '';
  const activeEvent = activeEvents.find((e) => e.id === activeEventId);

  const { data: eventTypes = [] } = useQuery({
    queryKey: ['event_types'],
    queryFn: fetchEventTypes,
  });
  const { data: categories = [] } = useQuery({
    queryKey: ['catalog_categories'],
    queryFn: fetchCatalogCategories,
  });
  const { data: catalogItems = [] } = useQuery({
    queryKey: ['catalog_items'],
    queryFn: fetchCatalogItems,
  });
  const { data: recipes = [] } = useQuery({
    queryKey: ['recipes'],
    queryFn: fetchRecipes,
  });
  const { data: menus = [] } = useQuery({
    queryKey: ['menus'],
    queryFn: fetchMenus,
  });

  const { data: services = [] } = useQuery({
    queryKey: ['event_services', activeEventId],
    queryFn: () => fetchEventServices(activeEventId),
    enabled: Boolean(activeEventId),
  });
  const { data: eventMenus = [] } = useQuery({
    queryKey: ['event_menus', activeEventId],
    queryFn: () => fetchEventMenus(activeEventId),
    enabled: Boolean(activeEventId),
  });
  const { data: schedule = [] } = useQuery({
    queryKey: ['event_schedule', activeEventId],
    queryFn: () => fetchEventSchedule(activeEventId),
    enabled: Boolean(activeEventId),
  });
  const { data: docs = [] } = useQuery({
    queryKey: ['event_documents', activeEventId],
    queryFn: () => fetchEventDocuments(activeEventId),
    enabled: Boolean(activeEventId),
  });

  const activeServices = useMemo(
    () => services.filter((s) => s.fulfillment_status !== 'cancelled'),
    [services]
  );

  // Stage, Decor, Lighting, Photography & Event Production items (non-menu visual showcase)
  const stageAndDecorItems = useMemo(() => {
    return catalogItems.filter((item) => {
      if (!item.is_active || !item.is_available) return false;
      const catName = (item.category?.name ?? '').toLowerCase();
      if (catName === 'menus') return false;
      if (stageCategoryFilter !== 'all' && item.category_id !== stageCategoryFilter) return false;
      return true;
    });
  }, [catalogItems, stageCategoryFilter]);

  const stageCategories = useMemo(
    () =>
      categories.filter(
        (c) => c.is_active && c.name.toLowerCase() !== 'menus'
      ),
    [categories]
  );

  const guestCount = activeEvent?.guest_count ?? 300;
  const cartCount = eventMenus.length + activeServices.length;

  const invalidateEventCart = async () => {
    await Promise.all([
      queryClient.invalidateQueries({ queryKey: ['event_services', activeEventId] }),
      queryClient.invalidateQueries({ queryKey: ['event_menus', activeEventId] }),
      queryClient.invalidateQueries({ queryKey: ['event', activeEventId] }),
      queryClient.invalidateQueries({ queryKey: ['events'] }),
    ]);
  };

  const handleCreateClientProposal = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newClientName.trim() || !newEventTitle.trim() || !profile) return;
    setCreatingProposal(true);
    try {
      const matchedType = eventTypes.find((t) => t.name === newEventType);
      const ev = await createQuickBooking({
        customerName: newClientName.trim(),
        customerPhone: newClientPhone.trim() || 'Not provided',
        eventTypeId: matchedType?.id ?? null,
        eventTypeName: newEventType,
        title: newEventTitle.trim(),
        eventDate: newEventDate,
        startTime: '19:00',
        venueName: newEventVenue.trim() || 'Client Venue TBD',
        guestCount: Math.max(1, parseInt(newGuestCount, 10) || 1),
        cateringMode: 'catering',
        initialServices: [],
        bookingStatus: 'draft',
        actorId: profile.id,
      });
      await queryClient.invalidateQueries({ queryKey: ['events'] });
      setSelectedEventId(ev.id);
      setNewProposalOpen(false);
      setNewClientName('');
      setNewClientPhone('');
      setNewEventTitle('');
      setNewEventVenue('');
      pushToast({
        kind: 'success',
        title: `Proposal "${ev.booking_ref}" ready`,
        description: 'You can now craft plates, select menus, and add stage decor live.',
      });
    } catch (err) {
      pushToast({
        kind: 'error',
        title: 'Could not create client proposal',
        description: getErrorMessage(err),
      });
    } finally {
      setCreatingProposal(false);
    }
  };

  const handleAddMenuToCart = async (menu: Menu) => {
    if (!activeEvent) {
      pushToast({ kind: 'info', title: 'Select or create a Client Event first' });
      return;
    }
    setAddingId(menu.id);
    try {
      await attachMenuToEvent({
        event_id: activeEvent.id,
        menu_id: menu.id,
        menu_name: menu.name,
        per_person_price: menu.per_person_selling_price,
      });
      if (menu.per_person_selling_price > 0) {
        await addEventService({
          event_id: activeEvent.id,
          category_name: 'Menus',
          item_name: `Menu: ${menu.name}`,
          customer_description:
            menu.description ??
            `${(menu.dishes ?? []).map((d) => d.recipe?.name).filter(Boolean).join(', ')}`,
          pricing_method: 'per_person',
          unit_label: 'plate',
          quantity: activeEvent.guest_count,
          use_guest_count: true,
          unit_selling_price: menu.per_person_selling_price,
          unit_internal_cost: 0,
          fulfillment_type: 'in_house',
          fulfillment_status: 'confirmed',
        });
      }
      await invalidateEventCart();
      pushToast({
        kind: 'success',
        title: `Added "${menu.name}" to ${activeEvent.booking_ref}`,
      });
    } catch (err) {
      pushToast({
        kind: 'error',
        title: 'Could not add menu',
        description: getErrorMessage(err),
      });
    } finally {
      setAddingId(null);
    }
  };

  const handleAddCatalogItemToCart = async (item: CatalogItem) => {
    if (!activeEvent) {
      pushToast({ kind: 'info', title: 'Select or create a Client Event first' });
      return;
    }
    setAddingId(item.id);
    try {
      const useGuests = item.pricing_method === 'per_person';
      await addEventService({
        event_id: activeEvent.id,
        catalog_item_id: item.id,
        category_name: item.category?.name ?? 'Event Services',
        item_name: item.name,
        customer_description: item.customer_description ?? item.description,
        pricing_method: item.pricing_method,
        unit_label: item.unit_label,
        quantity: useGuests ? activeEvent.guest_count : 1,
        use_guest_count: useGuests,
        unit_selling_price: item.selling_price,
        unit_internal_cost: item.internal_cost ?? 0,
        fulfillment_type: item.fulfillment_type,
        partner_id: item.default_partner_id,
        fulfillment_status: 'confirmed',
      });
      await invalidateEventCart();
      pushToast({
        kind: 'success',
        title: `Added "${item.name}" to Event Cart`,
      });
    } catch (err) {
      pushToast({
        kind: 'error',
        title: 'Could not add item to cart',
        description: getErrorMessage(err),
      });
    } finally {
      setAddingId(null);
    }
  };

  const handleAddCraftedPlate = async (payload: {
    plateName: string;
    perPlatePrice: number;
    selectedRecipes: Recipe[];
  }) => {
    if (!activeEvent) {
      pushToast({ kind: 'info', title: 'Select or create a Client Event first' });
      return;
    }
    try {
      const createdMenu = await createMenuWithDishes({
        name: payload.plateName,
        description: `Custom 3D Plate: ${payload.selectedRecipes.map((r) => r.name).join(', ')}`,
        image_url: STAGE_IMAGES.banquetBuffet,
        per_person_selling_price: payload.perPlatePrice,
        fixed_menu_price: 0,
        is_custom: true,
        recipeIds: payload.selectedRecipes.map((r) => r.id),
      });
      await attachMenuToEvent({
        event_id: activeEvent.id,
        menu_id: createdMenu.id,
        menu_name: payload.plateName,
        per_person_price: payload.perPlatePrice,
        notes: 'Crafted via 3D Craft My Plate Studio',
      });
      await addEventService({
        event_id: activeEvent.id,
        category_name: 'Menus',
        item_name: `Crafted Plate: ${payload.plateName}`,
        customer_description: payload.selectedRecipes.map((r) => r.name).join(' · '),
        pricing_method: 'per_person',
        unit_label: 'plate',
        quantity: activeEvent.guest_count,
        use_guest_count: true,
        unit_selling_price: payload.perPlatePrice,
        unit_internal_cost: 0,
        fulfillment_type: 'in_house',
        fulfillment_status: 'confirmed',
      });
      await Promise.all([
        invalidateEventCart(),
        queryClient.invalidateQueries({ queryKey: ['menus'] }),
      ]);
      pushToast({
        kind: 'success',
        title: `"${payload.plateName}" added to ${activeEvent.booking_ref}`,
        description: `${payload.selectedRecipes.length} dishes synced to event menu & kitchen.`,
      });
    } catch (err) {
      const msg =
        err instanceof Error
          ? err.message
          : typeof err === 'object' && err !== null && 'message' in err
            ? String((err as { message: unknown }).message)
            : 'Database error — run migration 0021_presenter_save_rls.sql in Supabase.';
      pushToast({
        kind: 'error',
        title: 'Could not save crafted plate',
        description: msg,
      });
    }
  };

  const handleRemoveService = async (serviceId: string) => {
    await removeEventService(serviceId);
    await invalidateEventCart();
    pushToast({ kind: 'info', title: 'Removed item from Event Cart' });
  };

  const handleRemoveMenu = async (eventMenuId: string) => {
    await removeEventMenu(eventMenuId);
    await invalidateEventCart();
    pushToast({ kind: 'info', title: 'Removed menu from event' });
  };

  const handleGuestCountChange = async (nextGuests: number) => {
    if (!activeEvent || nextGuests < 1 || !canModifyEvent) return;
    try {
      await updateEvent(activeEvent.id, { guest_count: nextGuests });
      await invalidateEventCart();
      pushToast({ kind: 'success', title: `Guest count updated to ${nextGuests}` });
    } catch {
      // Ignore transient errors
    }
  };

  const handleDraftQuote = async () => {
    if (!activeEvent) return;
    setAiDraftOpen(true);
    setDraftingAi(true);
    const fallbackDraft = [
      `*${settings?.business_name || 'MOIN EVENTS'} — Event Quotation Summary*`,
      `Booking Ref: ${activeEvent.booking_ref}`,
      `Dear ${activeEvent.customer?.full_name ?? 'Valued Guest'},`,
      `Thank you for choosing ${settings?.business_name || 'MOIN EVENTS'} for your ${activeEvent.event_type_name} on ${formatDate(activeEvent.event_date)} at ${activeEvent.venue_name} (${activeEvent.guest_count} guests).`,
      '',
      activeServices.length > 0
        ? `Included Services & Stages: ${activeServices.map((s) => s.item_name).join(', ')}`
        : '',
      eventMenus.length > 0 ? `Banquet Menus: ${eventMenus.map((m) => m.menu_name).join(', ')}` : '',
      priceVisibility !== 'hidden'
        ? `Package Total: ${formatCurrency(activeEvent.net_selling_total, symbol, code)}`
        : '',
    ]
      .filter(Boolean)
      .join('\n');

    setAiDraftText(fallbackDraft);
    try {
      const text = await invokeAiAssistant({
        action: 'draft_presentation_copy',
        eventContext: {
          businessName: settings?.business_name || 'MOIN EVENTS',
          bookingRef: activeEvent.booking_ref,
          customerName: activeEvent.customer?.full_name ?? activeEvent.title,
          eventType: activeEvent.event_type_name,
          eventDate: activeEvent.event_date,
          venueName: activeEvent.venue_name,
          guestCount: activeEvent.guest_count,
          services: activeServices.map((s) => ({
            name: s.item_name,
            category: s.category_name,
          })),
          menus: eventMenus.map((m) => m.menu_name),
        },
      });
      if (text) setAiDraftText(text);
    } catch {
      // Fallback already populated
    } finally {
      setDraftingAi(false);
    }
  };

  const handleUploadDoc = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeEventId || !profile || !docTitle.trim()) return;
    setUploading(true);
    try {
      await uploadEventDocument({
        eventId: activeEventId,
        title: docTitle,
        documentType: docType,
        file: docFile,
        uploadedBy: profile.id,
      });
      setDocTitle('');
      setDocFile(undefined);
      await queryClient.invalidateQueries({ queryKey: ['event_documents', activeEventId] });
      pushToast({ kind: 'success', title: 'Document saved' });
    } catch (err) {
      pushToast({
        kind: 'error',
        title: 'Upload failed',
        description: getErrorMessage(err),
      });
    } finally {
      setUploading(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Event Selector & Navigation */}
      <div className="no-print rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4 shadow-sm space-y-3">
        <div className="flex flex-wrap items-end justify-between gap-3">
          {!fixedEventId ? (
            <div className="flex flex-wrap items-end gap-2.5 flex-1 min-w-[240px]">
              <div className="w-full max-w-md">
                <Select
                  label="Client Event"
                  value={activeEventId}
                  onChange={(e) => setSelectedEventId(e.target.value)}
                >
                  {activeEvents.map((ev) => (
                    <option key={ev.id} value={ev.id}>
                      {ev.booking_ref} · {ev.title} ({formatDate(ev.event_date)} · {ev.guest_count} guests)
                    </option>
                  ))}
                </Select>
              </div>
              {canCreateProposal && (
                <Button
                  variant="outline"
                  size="sm"
                  icon={<Plus className="h-4 w-4" />}
                  onClick={() => setNewProposalOpen(true)}
                >
                  New Event
                </Button>
              )}
            </div>
          ) : (
            <div>
              <p className="text-[11px] uppercase tracking-wider text-amber-700 dark:text-amber-400 font-semibold">
                Client Presentation
              </p>
              <h2 className="font-editorial text-lg font-bold">{activeEvent?.title}</h2>
            </div>
          )}

          <div className="flex flex-wrap items-center gap-2">
            {activeEvent && (
              <div className="flex items-center gap-1.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-subtle)] px-2.5 py-1.5 text-xs">
                <Users className="h-3.5 w-3.5 text-amber-700 dark:text-amber-400" />
                <input
                  type="number"
                  min={1}
                  aria-label="Guest count"
                  value={guestDraft ?? String(activeEvent.guest_count)}
                  onFocus={() => setGuestDraft(String(activeEvent.guest_count))}
                  onChange={(e) => setGuestDraft(e.target.value)}
                  onBlur={() => {
                    const parsed = parseInt(guestDraft ?? '', 10);
                    setGuestDraft(null);
                    if (Number.isFinite(parsed) && parsed >= 1 && parsed !== activeEvent.guest_count) {
                      void handleGuestCountChange(parsed);
                    }
                  }}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      (e.target as HTMLInputElement).blur();
                    }
                  }}
                  disabled={!canModifyEvent}
                  className="w-20 rounded-md border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-1.5 py-0.5 font-mono-num font-bold text-center"
                />
                <span className="text-[var(--text-muted)]">guests</span>
              </div>
            )}

            <Select
              aria-label="Pricing Visibility"
              value={priceVisibility}
              onChange={(e) => setPriceVisibility(e.target.value as PriceVisibility)}
              className="w-auto text-xs"
            >
              <option value="itemized">Show Prices</option>
              <option value="total_only">Total Only</option>
              <option value="hidden">Hide Prices</option>
            </Select>

            <Button
              size="sm"
              icon={<Printer className="h-4 w-4" />}
              onClick={() => {
                setShowcaseTab('proposal');
                setTimeout(() => window.print(), 120);
              }}
            >
              Print
            </Button>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[var(--border-subtle)] pt-3">
          <div className="flex w-full sm:w-auto overflow-x-auto flex-nowrap sm:flex-wrap gap-1.5 pb-1 sm:pb-0">
            {(
              [
                { id: 'plate3d', label: '3D Plate', icon: UtensilsCrossed },
                { id: 'menus', label: 'Menus', icon: Sparkles },
                { id: 'stages', label: 'Stages & Decor', icon: Layers },
                { id: 'proposal', label: `Cart & Quote (${cartCount})`, icon: FileText },
              ] as const
            ).map((tab) => {
              const Icon = tab.icon;
              const active = showcaseTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setShowcaseTab(tab.id)}
                  className={`flex items-center gap-1.5 rounded-xl px-3.5 py-1.5 text-xs font-semibold transition-all cursor-pointer ${
                    active
                      ? 'bg-gradient-to-r from-amber-700 to-rose-900 text-white shadow-sm'
                      : 'bg-[var(--bg-subtle)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                  }`}
                >
                  <Icon className="h-3.5 w-3.5" />
                  {tab.label}
                </button>
              );
            })}
          </div>

          {priceVisibility !== 'hidden' && activeEvent && (
            <button
              type="button"
              onClick={() => setShowcaseTab('proposal')}
              className="text-xs font-semibold text-amber-800 dark:text-amber-300 hover:underline cursor-pointer"
            >
              Total:{' '}
              <span className="font-mono-num font-bold">
                {formatCurrency(activeEvent.net_selling_total, symbol, code)}
              </span>
            </button>
          )}
        </div>
      </div>

      {/* TAB 1: Interactive 3D Craft My Plate */}
      {showcaseTab === 'plate3d' && (
        <CraftMyPlate3D
          recipes={recipes}
          catalogItems={catalogItems}
          guestCount={guestCount}
          currencySymbol={symbol}
          currencyCode={code}
          eventLabel={activeEvent ? `${activeEvent.booking_ref} (${activeEvent.title})` : undefined}
          canAddToEvent={Boolean(activeEvent && canModifyEvent)}
          onAddCraftedPlate={handleAddCraftedPlate}
        />
      )}

      {/* TAB 2: Image-Rich Banquet Menus Showcase */}
      {showcaseTab === 'menus' && (
        <div className="grid grid-cols-1 gap-5 md:grid-cols-2 lg:grid-cols-3">
          {menus.map((menu) => {
            const attached = eventMenus.find((em) => em.menu_id === menu.id);
            const menuTotal =
              menu.per_person_selling_price * guestCount + Number(menu.fixed_menu_price ?? 0);
            return (
              <Card key={menu.id} className="overflow-hidden flex flex-col">
                <div className="relative h-48 w-full overflow-hidden bg-stone-900">
                  <img
                    src={resolveMenuImage(menu)}
                    alt={menu.name}
                    className="h-full w-full object-cover transition-transform duration-500 hover:scale-105"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/25 to-transparent" />
                  <div className="absolute bottom-3 left-4 right-4 flex items-end justify-between text-white">
                    <div>
                      <p className="font-editorial text-lg font-bold leading-snug">{menu.name}</p>
                      <p className="text-[11px] text-amber-200">
                        {menu.dishes?.length ?? 0} Signature Dishes
                      </p>
                    </div>
                    {priceVisibility === 'itemized' && (
                      <div className="rounded-xl bg-black/60 px-2.5 py-1 text-right backdrop-blur-sm">
                        <p className="font-mono-num text-sm font-extrabold text-amber-300">
                          {formatCurrency(menu.per_person_selling_price, symbol, code)}
                        </p>
                        <p className="text-[10px] text-stone-300">per plate</p>
                      </div>
                    )}
                  </div>
                </div>

                <CardContent className="flex-1 flex flex-col justify-between space-y-4">
                  <div className="space-y-3">
                    {menu.description && (
                      <p className="text-xs text-[var(--text-secondary)]">{menu.description}</p>
                    )}
                    <div className="grid grid-cols-2 gap-2">
                      {(menu.dishes ?? []).map((d) => {
                        const dishName = d.recipe?.name ?? 'Dish';
                        return (
                          <div
                            key={d.id}
                            className="flex items-center gap-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-subtle)]/60 p-1.5"
                          >
                            <img
                              src={resolveDishImage(dishName, d.recipe?.image_url)}
                              alt={dishName}
                              className="h-8 w-8 rounded-lg object-cover shrink-0"
                            />
                            <span className="truncate text-[11px] font-medium">{dishName}</span>
                          </div>
                        );
                      })}
                    </div>
                  </div>

                  <div className="border-t border-[var(--border-subtle)] pt-3 flex items-center justify-between gap-2">
                    {priceVisibility === 'itemized' ? (
                      <div className="text-xs">
                        <span className="text-[var(--text-muted)]">Est. ({guestCount} guests): </span>
                        <span className="font-mono-num font-bold">
                          {formatCurrency(menuTotal, symbol, code)}
                        </span>
                      </div>
                    ) : (
                      <span className="text-xs text-[var(--text-muted)]">
                        {menu.dishes?.length ?? 0} curated courses
                      </span>
                    )}

                    {canModifyEvent && activeEvent && (
                      attached ? (
                        <Button
                          variant="outline"
                          size="sm"
                          icon={<Check className="h-3.5 w-3.5 text-emerald-600" />}
                          onClick={() => void handleRemoveMenu(attached.id)}
                        >
                          Selected (Remove)
                        </Button>
                      ) : (
                        <Button
                          size="sm"
                          loading={addingId === menu.id}
                          icon={<ShoppingBag className="h-3.5 w-3.5" />}
                          onClick={() => void handleAddMenuToCart(menu)}
                        >
                          Add Menu
                        </Button>
                      )
                    )}
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}

      {/* TAB 3: Image-Rich Stages, Decor & Event Production Gallery */}
      {showcaseTab === 'stages' && (
        <div className="space-y-4">
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => setStageCategoryFilter('all')}
              className={`rounded-full px-3.5 py-1.5 text-xs font-semibold cursor-pointer ${
                stageCategoryFilter === 'all'
                  ? 'bg-gradient-to-r from-amber-700 to-rose-900 text-white'
                  : 'bg-[var(--bg-surface)] border border-[var(--border-subtle)] text-[var(--text-secondary)]'
              }`}
            >
              All Stages &amp; Services
            </button>
            {stageCategories.map((cat) => (
              <button
                key={cat.id}
                type="button"
                onClick={() => setStageCategoryFilter(cat.id)}
                className={`rounded-full px-3.5 py-1.5 text-xs font-semibold cursor-pointer ${
                  stageCategoryFilter === cat.id
                    ? 'bg-gradient-to-r from-amber-700 to-rose-900 text-white'
                    : 'bg-[var(--bg-surface)] border border-[var(--border-subtle)] text-[var(--text-secondary)]'
                }`}
              >
                {cat.name}
              </button>
            ))}
          </div>

          <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {stageAndDecorItems.map((item) => {
              const matchingServices = activeServices.filter(
                (s) => s.catalog_item_id === item.id || s.item_name === item.name
              );
              return (
                <Card key={item.id} className="overflow-hidden flex flex-col">
                  <div className="relative h-44 w-full overflow-hidden bg-stone-900">
                    <img
                      src={resolveCatalogItemImage(item)}
                      alt={item.name}
                      className="h-full w-full object-cover transition-transform duration-500 hover:scale-105"
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/20 to-transparent" />
                    <div className="absolute top-3 left-3">
                      <Badge tone="amber">{item.category?.name ?? 'Event Setup'}</Badge>
                    </div>
                    {matchingServices.length > 0 && (
                      <div className="absolute top-3 right-3">
                        <Badge tone="emerald">In Cart ({matchingServices.length})</Badge>
                      </div>
                    )}
                    <div className="absolute bottom-3 left-4 right-4 text-white">
                      <h4 className="font-editorial text-lg font-bold leading-snug">{item.name}</h4>
                    </div>
                  </div>
                  <CardContent className="flex-1 flex flex-col justify-between space-y-4">
                    <p className="text-xs text-[var(--text-secondary)]">
                      {item.customer_description ||
                        item.description ||
                        'Tailored celebration styling & production by MOIN EVENTS.'}
                    </p>
                    <div className="flex items-center justify-between gap-2 border-t border-[var(--border-subtle)] pt-3">
                      {priceVisibility === 'itemized' ? (
                        <div>
                          <p className="font-mono-num text-base font-extrabold text-amber-800 dark:text-amber-300">
                            {formatCurrency(item.selling_price, symbol, code)}
                          </p>
                          <p className="text-[11px] text-[var(--text-muted)]">
                            {item.pricing_method === 'per_person'
                              ? `per guest (${guestCount} guests)`
                              : `per ${item.unit_label}`}
                          </p>
                        </div>
                      ) : (
                        <span className="text-xs text-[var(--text-muted)] capitalize">
                          {item.unit_label} package
                        </span>
                      )}

                      {canModifyEvent && activeEvent && (
                        <Button
                          size="sm"
                          loading={addingId === item.id}
                          icon={<Plus className="h-3.5 w-3.5" />}
                          onClick={() => void handleAddCatalogItemToCart(item)}
                        >
                          Add to Event
                        </Button>
                      )}
                    </div>
                  </CardContent>
                </Card>
              );
            })}
          </div>
        </div>
      )}

      {/* TAB 4: Printable Customer Proposal Sheet + Event Cart & Schedule */}
      {showcaseTab === 'proposal' && (
        <>
          {!activeEvent ? (
            <Card>
              <CardContent className="py-12 text-center text-sm text-[var(--text-muted)]">
                Select or create a Client Event Proposal above to view and print the presentation sheet.
              </CardContent>
            </Card>
          ) : (
            <div className="overflow-hidden rounded-3xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] shadow-md">
              {/* Luxury Printed Hero Banner */}
              <div className="relative overflow-hidden bg-stone-950 p-8 text-white">
                <img
                  src={STAGE_IMAGES.royalStage}
                  alt="Celebration Banner"
                  className="absolute inset-0 h-full w-full object-cover opacity-30"
                />
                <div className="absolute inset-0 bg-gradient-to-r from-stone-950/95 via-stone-900/85 to-rose-950/80" />
                <div className="relative z-10 flex flex-wrap items-start justify-between gap-6">
                  <div className="space-y-2">
                    <p className="text-xs font-semibold uppercase tracking-[0.22em] text-amber-300">
                      {settings?.business_name || 'MOIN EVENTS'} · Bespoke Celebration Proposal
                    </p>
                    <h2 className="font-editorial text-3xl sm:text-4xl font-bold text-white">
                      {activeEvent.title}
                    </h2>
                    <div className="flex flex-wrap gap-4 pt-1 text-xs text-stone-200">
                      <span className="inline-flex items-center gap-1.5">
                        <Sparkles className="h-3.5 w-3.5 text-amber-300" />
                        {activeEvent.event_type_name}
                      </span>
                      <span className="inline-flex items-center gap-1.5">
                        <Calendar className="h-3.5 w-3.5 text-amber-300" />
                        {formatDate(activeEvent.event_date)} · {formatTime(activeEvent.start_time)}
                      </span>
                      <span className="inline-flex items-center gap-1.5">
                        <MapPin className="h-3.5 w-3.5 text-amber-300" />
                        {activeEvent.venue_name}
                      </span>
                      <span className="inline-flex items-center gap-1.5">
                        <Users className="h-3.5 w-3.5 text-amber-300" />
                        {activeEvent.guest_count} Guests
                      </span>
                    </div>
                  </div>
                  <div className="rounded-2xl border border-amber-400/30 bg-black/50 px-5 py-3 text-right backdrop-blur-md">
                    <p className="text-[11px] uppercase tracking-wider text-amber-200">
                      Proposal Reference
                    </p>
                    <p className="font-mono-num text-lg font-bold">{activeEvent.booking_ref}</p>
                    {activeEvent.customer?.full_name && (
                      <p className="text-xs text-stone-300">
                        Prepared for {activeEvent.customer.full_name}
                      </p>
                    )}
                  </div>
                </div>
              </div>

              <div className="p-6 sm:p-8 space-y-8">
                {/* Selected Catering Menus & Crafted Plates */}
                <section className="space-y-3">
                  <div className="flex items-center justify-between">
                    <h3 className="font-editorial text-lg font-bold">
                      Curated Banquet Menus &amp; Custom Plates
                    </h3>
                    <button
                      type="button"
                      onClick={() => setShowcaseTab('plate3d')}
                      className="no-print text-xs font-semibold text-amber-700 dark:text-amber-400 hover:underline cursor-pointer"
                    >
                      + Craft a Custom 3D Plate
                    </button>
                  </div>
                  {eventMenus.length === 0 ? (
                    <p className="rounded-2xl border border-dashed border-[var(--border-subtle)] p-5 text-center text-xs text-[var(--text-muted)]">
                      No banquet menus added yet. Use <strong>Banquet Menus</strong> or <strong>Craft My Plate (3D)</strong> to add selections.
                    </p>
                  ) : (
                    <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
                      {eventMenus.map((em) => {
                        const menuObj = menus.find((m) => m.id === em.menu_id);
                        return (
                          <div
                            key={em.id}
                            className="flex items-center justify-between gap-3 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-subtle)]/50 p-3.5"
                          >
                            <div className="flex items-center gap-3 min-w-0">
                              <img
                                src={
                                  menuObj
                                    ? resolveMenuImage(menuObj)
                                    : STAGE_IMAGES.banquetBuffet
                                }
                                alt={em.menu_name}
                                className="h-14 w-14 rounded-xl object-cover shrink-0"
                              />
                              <div className="min-w-0">
                                <p className="truncate font-bold text-sm">{em.menu_name}</p>
                                <p className="text-xs text-[var(--text-muted)] truncate">
                                  {menuObj?.dishes
                                    ?.map((d) => d.recipe?.name)
                                    .filter(Boolean)
                                    .join(', ') || em.notes || 'Curated Catering Selection'}
                                </p>
                                {priceVisibility === 'itemized' && (
                                  <p className="mt-0.5 font-mono-num text-xs font-semibold text-amber-800 dark:text-amber-300">
                                    {formatCurrency(em.per_person_price, symbol, code)} / plate
                                  </p>
                                )}
                              </div>
                            </div>
                            {canModifyEvent && (
                              <button
                                type="button"
                                onClick={() => void handleRemoveMenu(em.id)}
                                className="no-print rounded-lg p-1.5 text-[var(--text-muted)] hover:bg-rose-50 hover:text-rose-600 cursor-pointer"
                                title="Remove menu"
                              >
                                <Trash2 className="h-4 w-4" />
                              </button>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  )}
                </section>

                {/* Event Services, Stages & Decor Cart */}
                <section className="space-y-3">
                  <div className="flex items-center justify-between">
                    <h3 className="font-editorial text-lg font-bold">
                      Stages, Decor &amp; Event Services Selected
                    </h3>
                    <button
                      type="button"
                      onClick={() => setShowcaseTab('stages')}
                      className="no-print text-xs font-semibold text-amber-700 dark:text-amber-400 hover:underline cursor-pointer"
                    >
                      + Add Stages or Services
                    </button>
                  </div>
                  <div className="overflow-x-auto rounded-2xl border border-[var(--border-subtle)]">
                    <table className="w-full text-left text-xs">
                      <thead className="border-b border-[var(--border-subtle)] bg-[var(--bg-subtle)] uppercase text-[var(--text-muted)]">
                        <tr>
                          <th className="px-4 py-3">Category</th>
                          <th className="px-4 py-3">Package / Setup</th>
                          <th className="px-4 py-3 text-right">Qty</th>
                          {priceVisibility === 'itemized' && (
                            <th className="px-4 py-3 text-right">Amount</th>
                          )}
                          {canModifyEvent && <th className="no-print px-4 py-3 text-right">Action</th>}
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[var(--border-subtle)]">
                        {activeServices.length === 0 ? (
                          <tr>
                            <td
                              colSpan={5}
                              className="px-4 py-6 text-center text-[var(--text-muted)]"
                            >
                              No stage or service items in this event cart yet.
                            </td>
                          </tr>
                        ) : (
                          activeServices.map((s) => (
                            <tr key={s.id}>
                              <td className="px-4 py-3 font-semibold text-amber-800 dark:text-amber-300">
                                {s.category_name}
                              </td>
                              <td className="px-4 py-3">
                                <p className="font-semibold text-sm">{s.item_name}</p>
                                {s.customer_description && (
                                  <p className="text-[11px] text-[var(--text-muted)]">
                                    {s.customer_description}
                                  </p>
                                )}
                              </td>
                              <td className="px-4 py-3 text-right font-mono-num">
                                {s.quantity} {s.unit_label}
                              </td>
                              {priceVisibility === 'itemized' && (
                                <td className="px-4 py-3 text-right font-mono-num font-bold">
                                  {formatCurrency(s.line_selling_total, symbol, code)}
                                </td>
                              )}
                              {canModifyEvent && (
                                <td className="no-print px-4 py-3 text-right">
                                  <button
                                    type="button"
                                    onClick={() => void handleRemoveService(s.id)}
                                    className="rounded-lg p-1.5 text-[var(--text-muted)] hover:bg-rose-50 hover:text-rose-600 cursor-pointer"
                                    title="Remove item"
                                  >
                                    <Trash2 className="h-3.5 w-3.5" />
                                  </button>
                                </td>
                              )}
                            </tr>
                          ))
                        )}
                      </tbody>
                    </table>
                  </div>
                </section>

                {/* Celebration Timeline */}
                {schedule.length > 0 && (
                  <section className="space-y-3">
                    <h3 className="font-editorial text-lg font-bold">Event Day Runsheet</h3>
                    <div className="space-y-2 border-l-2 border-amber-500/40 pl-4">
                      {schedule.map((slot) => (
                        <div
                          key={slot.id}
                          className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-subtle)]/40 px-4 py-2.5"
                        >
                          <p className="font-mono-num text-xs font-bold text-amber-700 dark:text-amber-300">
                            {formatTime(slot.time_slot)}
                          </p>
                          <p className="font-semibold text-sm">{slot.title}</p>
                          {slot.description && (
                            <p className="text-xs text-[var(--text-muted)]">{slot.description}</p>
                          )}
                        </div>
                      ))}
                    </div>
                  </section>
                )}

                {/* Customer Investment Summary */}
                {priceVisibility !== 'hidden' && (
                  <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-amber-500/30 bg-gradient-to-r from-amber-50/80 to-rose-50/70 dark:from-amber-950/35 dark:to-rose-950/25 p-5">
                    <div>
                      <p className="text-xs font-semibold uppercase tracking-wider text-amber-800 dark:text-amber-300">
                        Total Celebration Package Investment
                      </p>
                      <p className="text-xs text-[var(--text-muted)]">
                        Includes selected menus, crafted plates, stages &amp; event services for{' '}
                        {activeEvent.guest_count} guests
                      </p>
                    </div>
                    <div className="text-right">
                      <p className="font-mono-num text-3xl font-extrabold text-amber-900 dark:text-amber-200">
                        {formatCurrency(activeEvent.net_selling_total, symbol, code)}
                      </p>
                      {activeEvent.discount_amount > 0 && (
                        <p className="text-xs text-emerald-700 dark:text-emerald-400">
                          Includes privilege savings of{' '}
                          {formatCurrency(activeEvent.discount_amount, symbol, code)}
                        </p>
                      )}
                    </div>
                  </div>
                )}

                {/* Presenter Action Bar */}
                <div className="no-print flex flex-wrap items-center justify-between gap-3 border-t border-[var(--border-subtle)] pt-4">
                  <p className="text-xs text-[var(--text-muted)]">
                    {settings?.business_name || 'MOIN EVENTS'} · {settings?.phone || ''}
                  </p>
                  <div className="flex flex-wrap gap-2">
                    <Button
                      variant="outline"
                      icon={<Sparkles className="h-4 w-4 text-amber-600" />}
                      onClick={() => void handleDraftQuote()}
                    >
                      Generate Welcome Quote Copy
                    </Button>
                    <Button icon={<Printer className="h-4 w-4" />} onClick={() => window.print()}>
                      Print / Save Proposal PDF
                    </Button>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* Event Documents Vault (hidden from Presenter role; visible to Operations Staff) */}
          {!isPresenter && (
            <Card className="no-print">
              <CardHeader
                title="Event Documents & Client Files Vault"
                subtitle="Store quotations, layouts, contracts, and signed approvals per event."
              />
              <CardContent className="space-y-4">
                {hasPermission('can_edit_bookings') && activeEvent && (
                  <form
                    onSubmit={(e) => void handleUploadDoc(e)}
                    className="grid grid-cols-1 gap-3 sm:grid-cols-4 items-end"
                  >
                    <Input
                      label="Document Title"
                      required
                      placeholder="Final Quotation v2"
                      value={docTitle}
                      onChange={(e) => setDocTitle(e.target.value)}
                    />
                    <Select
                      label="Type"
                      value={docType}
                      onChange={(e) => setDocType(e.target.value)}
                    >
                      <option value="quotation">Quotation</option>
                      <option value="contract">Agreement</option>
                      <option value="floor_plan">Stage / Floor Plan</option>
                      <option value="other">Other</option>
                    </Select>
                    <div>
                      <label className="block text-xs font-medium mb-1">Attachment</label>
                      <input
                        type="file"
                        onChange={(e) => setDocFile(e.target.files?.[0])}
                        className="block w-full text-xs"
                      />
                    </div>
                    <Button
                      type="submit"
                      loading={uploading}
                      icon={<Upload className="h-4 w-4" />}
                    >
                      Save Document
                    </Button>
                  </form>
                )}
                {docs.length > 0 && (
                  <div className="divide-y divide-[var(--border-subtle)] text-xs">
                    {docs.map((d) => (
                      <div key={d.id} className="flex items-center justify-between py-2">
                        <div>
                          <p className="font-semibold">{d.title}</p>
                          <p className="text-[var(--text-muted)] uppercase">{d.document_type}</p>
                        </div>
                        {d.storage_path && (
                          <button
                            type="button"
                            onClick={async () => {
                              const { data, error } = await getSupabaseClient()
                                .storage.from('event-documents')
                                .createSignedUrl(d.storage_path!, 300);
                              if (error || !data?.signedUrl) {
                                pushToast({
                                  kind: 'error',
                                  title: 'Could not open document',
                                  description: error?.message ?? 'Signed URL failed',
                                });
                                return;
                              }
                              window.open(data.signedUrl, '_blank', 'noopener,noreferrer');
                            }}
                            className="text-amber-700 hover:underline font-medium cursor-pointer"
                          >
                            Open File
                          </button>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </CardContent>
            </Card>
          )}
        </>
      )}

      {/* New Client Proposal Event Modal */}
      <Modal
        open={newProposalOpen}
        onClose={() => setNewProposalOpen(false)}
        title="Start New Client Event Proposal"
        subtitle="Create a client proposal workspace live while presenting menus, stages & 3D plates."
        maxWidthClass="max-w-lg"
      >
        <form onSubmit={(e) => void handleCreateClientProposal(e)} className="space-y-4">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <Input
              label="Client / Family Name"
              required
              placeholder="e.g. Ayesha & Zaid"
              value={newClientName}
              onChange={(e) => setNewClientName(e.target.value)}
            />
            <Input
              label="Phone Number"
              placeholder="+91 98765 43210"
              value={newClientPhone}
              onChange={(e) => setNewClientPhone(e.target.value)}
            />
          </div>
          <Input
            label="Celebration Title"
            required
            placeholder="e.g. Royal Walima Reception"
            value={newEventTitle}
            onChange={(e) => setNewEventTitle(e.target.value)}
          />
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <Select
              label="Event Type"
              value={newEventType}
              onChange={(e) => setNewEventType(e.target.value)}
            >
              {eventTypes.length > 0 ? (
                eventTypes.map((et) => (
                  <option key={et.id} value={et.name}>
                    {et.name}
                  </option>
                ))
              ) : (
                <>
                  <option value="Wedding">Wedding</option>
                  <option value="Reception">Reception</option>
                  <option value="Engagement">Engagement</option>
                </>
              )}
            </Select>
            <Input
              label="Event Date"
              type="date"
              min={getTodayDateStr()}
              required
              value={newEventDate}
              onChange={(e) => setNewEventDate(e.target.value)}
            />
            <Input
              label="Guest Count"
              type="number"
              min={1}
              required
              value={newGuestCount}
              onChange={(e) => setNewGuestCount(e.target.value)}
            />
          </div>
          <Input
            label="Venue / Convention Hall"
            placeholder="e.g. Imperial Palace Gardens"
            value={newEventVenue}
            onChange={(e) => setNewEventVenue(e.target.value)}
          />
          <div className="flex justify-end gap-2 pt-2">
            <Button variant="ghost" onClick={() => setNewProposalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" loading={creatingProposal}>
              Create &amp; Start Presenting
            </Button>
          </div>
        </form>
      </Modal>

      {/* AI Proposal Draft Modal */}
      <Modal
        open={aiDraftOpen}
        onClose={() => setAiDraftOpen(false)}
        title="Customer Welcome & Quotation Copy"
        subtitle="Ready to send via WhatsApp or Email."
        maxWidthClass="max-w-xl"
      >
        <div className="space-y-4">
          {draftingAi && (
            <p className="text-xs text-amber-700 dark:text-amber-300 animate-pulse">
              Polishing bespoke hospitality copy...
            </p>
          )}
          <textarea
            value={aiDraftText}
            onChange={(e) => setAiDraftText(e.target.value)}
            className="w-full min-h-[240px] rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-subtle)]/50 p-4 text-xs leading-relaxed"
          />
          <div className="flex justify-end gap-2">
            <Button variant="ghost" onClick={() => setAiDraftOpen(false)}>
              Close
            </Button>
            <Button
              icon={<Copy className="h-4 w-4" />}
              onClick={async () => {
                await navigator.clipboard.writeText(aiDraftText);
                pushToast({ kind: 'success', title: 'Copied quote copy to clipboard' });
              }}
            >
              Copy Message
            </Button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
