import { useEffect, useMemo, useState } from 'react';
import { useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import {
  ArrowLeft,
  Calendar,
  ChevronDown,
  Copy,
  Layers,
  MapPin,
  MessageCircle,
  Pencil,
  Save,
  UserCheck,
  Users,
  UtensilsCrossed,
  X,
} from 'lucide-react';
import { fetchAllProfiles, fetchEventById, fetchEventTypes, updateEvent } from '../../services/api';
import { fetchEventServices } from '../../services/catalogService';
import { fetchEventMenus, fetchMenus } from '../../services/cateringInventoryService';
import type { BookingStatus, CateringMode } from '../../types/database';
import { useAuth } from '../../contexts/AuthContext';
import { useLanguage } from '../../contexts/LanguageContext';
import { formatCurrency, formatDate, formatTime, getErrorMessage } from '../../lib/formatters';
import { buildPaymentReminderUrl } from '../../lib/whatsapp';
import { resolveCatalogItemImage, resolveMenuImage } from '../../lib/visualAssets';
import { Card, CardContent, CardHeader } from '../../components/ui/Card';
import { Input, Select, Textarea } from '../../components/ui/Input';
import { Button } from '../../components/ui/Button';
import { Badge } from '../../components/ui/Badge';
import { PortalSkeleton } from '../../components/ui/Loading';
import { useToast } from '../../components/ui/Toast';
import {
  BookingStatusBadge,
  getCateringModeLabel,
  PaymentStatusBadge,
} from '../../components/shared/StatusBadges';
import { DuplicateEventModal } from './DuplicateEventModal';
import { EventScheduleTab } from './tabs/EventScheduleTab';
import { EventServicesTab } from './tabs/EventServicesTab';
import { EventCateringTab } from './tabs/EventCateringTab';
import { EventStaffTab } from './tabs/EventStaffTab';
import { EventClosureTab } from './tabs/EventClosureTab';
import { TasksPage } from '../operations/TasksPage';
import { TransportPage } from '../operations/TransportPage';
import { ExpensesPage } from '../finance/ExpensesPage';
import { PaymentsPage } from '../finance/PaymentsPage';

const WORKSPACE_TABS = [
  { id: 'overview', label: 'Overview' },
  { id: 'schedule', label: 'Schedule' },
  { id: 'catering', label: 'Catering & Menu' },
  { id: 'services', label: 'Services' },
  { id: 'staff', label: 'Staff' },
  { id: 'tasks', label: 'Tasks' },
  { id: 'transport', label: 'Transport' },
  { id: 'expenses', label: 'Expenses' },
  { id: 'payments', label: 'Payments' },
  { id: 'closure', label: 'Event Closure' },
] as const;

type WorkspaceTabId = (typeof WORKSPACE_TABS)[number]['id'];

export function EventWorkspacePage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const queryClient = useQueryClient();
  const { profile, settings, hasPermission, isOwner } = useAuth();
  const { t } = useLanguage();
  const { pushToast } = useToast();

  const requestedTab = (searchParams.get('tab') as WorkspaceTabId) || 'overview';
  const [saving, setSaving] = useState(false);
  const [isEditing, setIsEditing] = useState(false);
  const [assigningManager, setAssigningManager] = useState(false);
  const [duplicateOpen, setDuplicateOpen] = useState(false);
  const [showMoreDetails, setShowMoreDetails] = useState(false);

  const { data: event, isLoading, error } = useQuery({
    queryKey: ['event', id],
    queryFn: () => fetchEventById(id!),
    enabled: Boolean(id),
  });

  const { data: eventTypes = [] } = useQuery({
    queryKey: ['event_types'],
    queryFn: fetchEventTypes,
  });

  const { data: profiles = [] } = useQuery({
    queryKey: ['profiles'],
    queryFn: fetchAllProfiles,
  });

  const { data: eventServices = [] } = useQuery({
    queryKey: ['event_services', id],
    queryFn: () => fetchEventServices(id!),
    enabled: Boolean(id),
  });

  const { data: eventMenus = [] } = useQuery({
    queryKey: ['event_menus', id],
    queryFn: () => fetchEventMenus(id!),
    enabled: Boolean(id),
  });

  const { data: menus = [] } = useQuery({
    queryKey: ['menus'],
    queryFn: fetchMenus,
  });

  const managers = useMemo(
    () => profiles.filter((p) => p.is_active && p.role === 'manager'),
    [profiles]
  );

  const activeServices = useMemo(
    () => eventServices.filter((s) => s.fulfillment_status !== 'cancelled'),
    [eventServices]
  );

  const [title, setTitle] = useState('');
  const [eventTypeName, setEventTypeName] = useState('');
  const [eventDate, setEventDate] = useState('');
  const [startTime, setStartTime] = useState('');
  const [endTime, setEndTime] = useState('');
  const [venueName, setVenueName] = useState('');
  const [venueAddress, setVenueAddress] = useState('');
  const [guestCount, setGuestCount] = useState(1);
  const [dekshaCount, setDekshaCount] = useState(0);
  const [cateringMode, setCateringMode] = useState<CateringMode>('catering');
  const [bookingStatus, setBookingStatus] = useState<BookingStatus>('draft');
  const [paymentDueDate, setPaymentDueDate] = useState('');
  const [internalNotes, setInternalNotes] = useState('');
  const [customerNotes, setCustomerNotes] = useState('');

  useEffect(() => {
    if (event) {
      setTitle(event.title);
      setEventTypeName(event.event_type_name);
      setEventDate(event.event_date);
      setStartTime(event.start_time.slice(0, 5));
      setEndTime(event.end_time ? event.end_time.slice(0, 5) : '');
      setVenueName(event.venue_name);
      setVenueAddress(event.venue_address ?? '');
      setGuestCount(event.guest_count);
      setDekshaCount(event.deksha_count);
      setCateringMode(event.catering_mode);
      setBookingStatus(event.booking_status);
      setPaymentDueDate(event.payment_due_date ?? '');
      setInternalNotes(event.internal_notes ?? '');
      setCustomerNotes(event.customer_notes ?? '');
    }
  }, [event]);

  const handleSaveOverview = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!event || !profile) return;
    setSaving(true);
    try {
      const matchedType = eventTypes.find((t) => t.name === eventTypeName);
      await updateEvent(event.id, {
        title,
        event_type_id: matchedType?.id ?? event.event_type_id,
        event_type_name: eventTypeName,
        event_date: eventDate,
        start_time: startTime,
        end_time: endTime || null,
        venue_name: venueName,
        venue_address: venueAddress || null,
        guest_count: guestCount,
        deksha_count: dekshaCount,
        catering_mode: cateringMode,
        booking_status: bookingStatus,
        payment_due_date: paymentDueDate || null,
        internal_notes: internalNotes || null,
        customer_notes: customerNotes || null,
        updated_by: profile.id,
      });
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ['event', event.id] }),
        queryClient.invalidateQueries({ queryKey: ['events'] }),
      ]);
      setIsEditing(false);
      pushToast({ kind: 'success', title: 'Event details saved' });
    } catch (err) {
      pushToast({
        kind: 'error',
        title: 'Save failed',
        description: getErrorMessage(err, 'Database error'),
      });
    } finally {
      setSaving(false);
    }
  };

  if (isLoading) {
    return <PortalSkeleton statCards={4} panels={2} />;
  }

  if (error || !event) {
    return (
      <Card>
        <CardContent className="py-10 text-center space-y-3">
          <p className="text-sm text-rose-600">
            {error instanceof Error ? error.message : 'Event booking not found.'}
          </p>
          <Button variant="outline" onClick={() => navigate('/events')}>
            Back to Events
          </Button>
        </CardContent>
      </Card>
    );
  }

  const symbol = settings?.currency_symbol ?? '₹';
  const code = settings?.currency_code ?? 'INR';
  const isAllocatedManager = Boolean(
    profile && event.allocated_manager_id && event.allocated_manager_id === profile.id
  );
  const hasFullEventAccess = isOwner || isAllocatedManager;
  const canEdit = hasFullEventAccess || hasPermission('can_edit_bookings');
  const allocatedManager = managers.find((m) => m.id === event.allocated_manager_id) ?? null;

  const visibleTabs = hasFullEventAccess
    ? WORKSPACE_TABS
    : WORKSPACE_TABS.filter((tab) =>
        ['overview', 'catering', 'services', 'payments'].includes(tab.id)
      );
  const activeTab = visibleTabs.some((t) => t.id === requestedTab) ? requestedTab : 'overview';

  const balance = Math.max(Number(event.net_selling_total) - Number(event.amount_collected), 0);
  const reminderUrl =
    balance > 0
      ? buildPaymentReminderUrl({
          businessName: settings?.business_name,
          customerName: event.customer?.full_name,
          customerPhone: event.customer?.phone,
          eventTitle: event.title,
          bookingRef: event.booking_ref,
          eventDate: event.event_date,
          totalAmount: Number(event.net_selling_total),
          amountPaid: Number(event.amount_collected),
          paymentDueDate: event.payment_due_date,
          currencySymbol: symbol,
          currencyCode: code,
        })
      : null;

  const handleAssignManager = async (managerId: string) => {
    if (!profile) return;
    setAssigningManager(true);
    try {
      await updateEvent(event.id, {
        allocated_manager_id: managerId || null,
        updated_by: profile.id,
      });
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ['event', event.id] }),
        queryClient.invalidateQueries({ queryKey: ['events'] }),
      ]);
      pushToast({
        kind: 'success',
        title: managerId ? 'Manager allocated to event' : 'Manager allocation cleared',
      });
    } catch (err) {
      pushToast({
        kind: 'error',
        title: 'Could not update allocated manager',
        description: getErrorMessage(
          err,
          'Apply migration 0012_event_allocated_manager.sql in Supabase first.'
        ),
      });
    } finally {
      setAssigningManager(false);
    }
  };

  const handleSendWhatsAppReminder = () => {
    if (!reminderUrl) return;
    window.open(reminderUrl, '_blank', 'noopener,noreferrer');
  };

  const optionalFilledCount = [
    endTime.trim(),
    venueAddress.trim(),
    dekshaCount > 0 ? String(dekshaCount) : '',
    paymentDueDate.trim(),
    internalNotes.trim(),
    customerNotes.trim(),
  ].filter(Boolean).length;

  return (
    <div className="space-y-5">
      {/* Clean Event Header */}
      <Card className="no-print">
        <CardContent className="flex flex-wrap items-start justify-between gap-4">
          <div className="space-y-2">
            <button
              type="button"
              onClick={() => navigate('/events')}
              className="inline-flex items-center gap-1 text-xs font-medium text-[var(--text-muted)] hover:text-champagne-600 dark:hover:text-champagne-400 cursor-pointer"
            >
              <ArrowLeft className="h-3.5 w-3.5" /> {t('event.back')}
            </button>
            <div className="flex flex-wrap items-center gap-2">
              <span className="font-mono-num rounded-md bg-champagne-50 px-2 py-0.5 text-xs font-bold text-champagne-700 dark:bg-champagne-950/60 dark:text-champagne-300">
                {event.booking_ref}
              </span>
              <h2 className="font-editorial text-2xl font-bold">{event.title}</h2>
              <BookingStatusBadge status={event.booking_status} />
              <PaymentStatusBadge status={event.payment_status} />
            </div>
            <div className="flex flex-wrap items-center gap-4 text-xs text-[var(--text-muted)]">
              <span>
                Client: <strong className="text-[var(--text-primary)]">{event.customer?.full_name}</strong>
              </span>
              <span className="inline-flex items-center gap-1">
                <Calendar className="h-3.5 w-3.5" /> {formatDate(event.event_date)} ·{' '}
                {formatTime(event.start_time)}
              </span>
              <span className="inline-flex items-center gap-1">
                <MapPin className="h-3.5 w-3.5" /> {event.venue_name}
              </span>
              <span className="inline-flex items-center gap-1">
                <Users className="h-3.5 w-3.5" /> {event.guest_count} guests
              </span>
              {allocatedManager && (
                <Badge tone="emerald">
                  <UserCheck className="h-3 w-3" /> Manager: {allocatedManager.full_name}
                </Badge>
              )}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {reminderUrl && (
              <Button
                variant="outline"
                size="sm"
                icon={<MessageCircle className="h-3.5 w-3.5 text-emerald-600" />}
                onClick={handleSendWhatsAppReminder}
              >
                {t('event.remindWhatsapp')}
              </Button>
            )}
            {hasPermission('can_create_bookings') && (
              <Button
                variant="outline"
                size="sm"
                icon={<Copy className="h-3.5 w-3.5" />}
                onClick={() => setDuplicateOpen(true)}
              >
                {t('event.duplicate')}
              </Button>
            )}
          </div>
        </CardContent>
      </Card>

      {/* Financial Summary Strip */}
      <div className="no-print grid grid-cols-2 gap-3 sm:grid-cols-4">
        <Card>
          <CardContent className="p-3.5">
            <p className="text-[11px] text-[var(--text-muted)]">Total Package</p>
            <p className="font-mono-num text-base font-bold">
              {formatCurrency(event.net_selling_total, symbol, code)}
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-3.5">
            <p className="text-[11px] text-[var(--text-muted)]">Collected</p>
            <p className="font-mono-num text-base font-bold text-emerald-700 dark:text-emerald-400">
              {formatCurrency(event.amount_collected, symbol, code)}
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-3.5">
            <p className="text-[11px] text-[var(--text-muted)]">Balance Due</p>
            <p className="font-mono-num text-base font-bold text-champagne-700 dark:text-champagne-300">
              {formatCurrency(balance, symbol, code)}
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-3.5">
            <p className="text-[11px] text-[var(--text-muted)]">Guests / Deksha</p>
            <p className="font-mono-num text-base font-bold">
              {event.guest_count} / {event.deksha_count}
            </p>
          </CardContent>
        </Card>
      </div>

      {/* Main Workspace with Left-Side Section Tabs */}
      <div className="grid grid-cols-1 gap-5 md:grid-cols-12 items-start">
        <aside className="no-print md:col-span-3 xl:col-span-2 md:sticky md:top-20 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-2">
          <p className="hidden md:block px-3 pb-1.5 pt-1 text-[10px] font-semibold uppercase tracking-[0.12em] text-[var(--text-muted)]">
            {t('event.sections')}
          </p>
          <div className="flex md:flex-col gap-1 overflow-x-auto pb-1 md:pb-0">
            {visibleTabs.map((tab) => {
              const isActive = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setSearchParams({ tab: tab.id })}
                  className={`relative shrink-0 md:w-full text-left rounded-lg px-3 py-2 text-xs font-medium transition-all cursor-pointer whitespace-nowrap ${
                    isActive
                      ? 'bg-champagne-50 text-champagne-700 font-semibold dark:bg-champagne-950/50 dark:text-champagne-300'
                      : 'text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)] hover:text-[var(--text-primary)]'
                  }`}
                >
                  {isActive && (
                    <span className="hidden md:block absolute left-0 top-1.5 bottom-1.5 w-[3px] rounded-r-full bg-champagne-600 dark:bg-champagne-400" />
                  )}
                  {t(`event.tab.${tab.id}`, tab.label)}
                </button>
              );
            })}
          </div>
        </aside>

        <div key={activeTab} className="md:col-span-9 xl:col-span-10 min-w-0 space-y-5 animate-me-fade-up">
      {activeTab === 'overview' && (
        <div className="space-y-5">
          {/* Customer Selections Summary (Stage, Decor & Menu from Presenter) */}
          <Card>
            <CardHeader
              title="Customer Selections (From Presenter)"
              subtitle="Selected stage, decor, services, and menus for this booking."
              action={
                isOwner && (
                  <div className="flex items-center gap-2">
                    <label htmlFor="allocated-manager-select" className="text-[11px] font-medium text-[var(--text-muted)]">
                      Allocated Manager:
                    </label>
                    <select
                      id="allocated-manager-select"
                      disabled={assigningManager}
                      value={event.allocated_manager_id ?? ''}
                      onChange={(e) => void handleAssignManager(e.target.value)}
                      className="h-8 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2.5 text-xs font-medium"
                    >
                      <option value="">Unassigned</option>
                      {managers.map((m) => (
                        <option key={m.id} value={m.id}>
                          {m.full_name}
                        </option>
                      ))}
                    </select>
                  </div>
                )
              }
            />
            <CardContent className="grid grid-cols-1 gap-4 lg:grid-cols-2">
              {/* Selected Stage & Services */}
              <div className="space-y-2.5">
                <div className="flex items-center justify-between">
                  <p className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                    <Layers className="h-3.5 w-3.5 text-amber-700 dark:text-amber-400" />
                    Stage, Decor &amp; Services ({activeServices.length})
                  </p>
                  {canEdit && (
                    <button
                      type="button"
                      onClick={() => setSearchParams({ tab: 'services' })}
                      className="text-xs font-semibold text-amber-700 hover:underline dark:text-amber-400 cursor-pointer"
                    >
                      Edit / Add
                    </button>
                  )}
                </div>
                {activeServices.length === 0 ? (
                  <p className="rounded-xl border border-dashed border-[var(--border-subtle)] p-4 text-xs text-[var(--text-muted)]">
                    No stage or services selected yet through Presenter.
                  </p>
                ) : (
                  <div className="space-y-2">
                    {activeServices.map((svc) => (
                      <div
                        key={svc.id}
                        className="flex items-center gap-3 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-subtle)]/30 p-2.5"
                      >
                        <img
                          src={resolveCatalogItemImage({
                            name: svc.item_name,
                            category: { name: svc.category_name },
                            image_url: null,
                          })}
                          alt={svc.item_name}
                          className="h-11 w-11 rounded-lg object-cover shrink-0"
                        />
                        <div className="min-w-0 flex-1">
                          <p className="truncate text-sm font-semibold text-[var(--text-primary)]">
                            {svc.item_name}
                          </p>
                          <p className="text-[11px] text-[var(--text-muted)]">
                            {svc.category_name} · Qty: {svc.quantity}
                          </p>
                        </div>
                        <span className="font-mono-num text-xs font-bold shrink-0">
                          {formatCurrency(svc.line_selling_total, symbol, code)}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Selected Menus */}
              <div className="space-y-2.5">
                <div className="flex items-center justify-between">
                  <p className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                    <UtensilsCrossed className="h-3.5 w-3.5 text-amber-700 dark:text-amber-400" />
                    Selected Menu(s) ({eventMenus.length})
                  </p>
                  {canEdit && (
                    <button
                      type="button"
                      onClick={() => setSearchParams({ tab: 'catering' })}
                      className="text-xs font-semibold text-amber-700 hover:underline dark:text-amber-400 cursor-pointer"
                    >
                      Edit / Add
                    </button>
                  )}
                </div>
                {eventMenus.length === 0 ? (
                  <p className="rounded-xl border border-dashed border-[var(--border-subtle)] p-4 text-xs text-[var(--text-muted)]">
                    No menu selected yet through Presenter.
                  </p>
                ) : (
                  <div className="space-y-2">
                    {eventMenus.map((em) => {
                      const menuObj = menus.find((m) => m.id === em.menu_id);
                      const imgSrc = menuObj
                        ? resolveMenuImage(menuObj)
                        : resolveMenuImage({ name: em.menu_name, image_url: null });
                      const dishNames = (menuObj?.dishes ?? [])
                        .map((d) => d.recipe?.name)
                        .filter(Boolean);
                      return (
                        <div
                          key={em.id}
                          className="flex items-start gap-3 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-subtle)]/30 p-2.5"
                        >
                          <img
                            src={imgSrc}
                            alt={em.menu_name}
                            className="h-11 w-11 rounded-lg object-cover shrink-0"
                          />
                          <div className="min-w-0 flex-1">
                            <p className="truncate text-sm font-semibold text-[var(--text-primary)]">
                              {em.menu_name}
                            </p>
                            {dishNames.length > 0 && (
                              <p className="line-clamp-2 text-[11px] text-[var(--text-muted)]">
                                {dishNames.join(', ')}
                              </p>
                            )}
                          </div>
                          <span className="font-mono-num text-xs font-bold shrink-0">
                            {formatCurrency(em.per_person_price, symbol, code)}/guest
                          </span>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader
              title="Booking Overview"
              subtitle={
                isEditing
                  ? 'Editing enabled. Changing guest count automatically scales per-person services and catering.'
                  : 'Read-only view. Click Edit Event only when you need to change booking details.'
              }
              action={
                canEdit &&
                (isEditing ? (
                  <Button
                    variant="ghost"
                    size="sm"
                    icon={<X className="h-3.5 w-3.5" />}
                    onClick={() => setIsEditing(false)}
                  >
                    Cancel Edit
                  </Button>
                ) : (
                  <Button
                    variant="outline"
                    size="sm"
                    icon={<Pencil className="h-3.5 w-3.5" />}
                    onClick={() => setIsEditing(true)}
                  >
                    Edit Event
                  </Button>
                ))
              }
            />
            <CardContent>
              {!isEditing ? (
                <div className="space-y-4">
                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 text-sm">
                    <div className="rounded-xl bg-[var(--bg-subtle)]/40 p-3">
                      <p className="text-[11px] text-[var(--text-muted)]">Event Type</p>
                      <p className="font-semibold">{event.event_type_name}</p>
                    </div>
                    <div className="rounded-xl bg-[var(--bg-subtle)]/40 p-3">
                      <p className="text-[11px] text-[var(--text-muted)]">Date &amp; Time</p>
                      <p className="font-semibold">
                        {formatDate(event.event_date)} · {formatTime(event.start_time)}
                        {event.end_time ? ` – ${formatTime(event.end_time)}` : ''}
                      </p>
                    </div>
                    <div className="rounded-xl bg-[var(--bg-subtle)]/40 p-3">
                      <p className="text-[11px] text-[var(--text-muted)]">Venue</p>
                      <p className="font-semibold">{event.venue_name}</p>
                      {event.venue_address && (
                        <p className="text-xs text-[var(--text-muted)]">{event.venue_address}</p>
                      )}
                    </div>
                    <div className="rounded-xl bg-[var(--bg-subtle)]/40 p-3">
                      <p className="text-[11px] text-[var(--text-muted)]">Catering Requirement</p>
                      <p className="font-semibold">{getCateringModeLabel(event.catering_mode)}</p>
                    </div>
                    <div className="rounded-xl bg-[var(--bg-subtle)]/40 p-3">
                      <p className="text-[11px] text-[var(--text-muted)]">Client Phone</p>
                      <p className="font-mono-num font-semibold">{event.customer?.phone || '—'}</p>
                    </div>
                    <div className="rounded-xl bg-[var(--bg-subtle)]/40 p-3">
                      <p className="text-[11px] text-[var(--text-muted)]">Payment Due Date</p>
                      <p className="font-semibold">
                        {event.payment_due_date ? formatDate(event.payment_due_date) : '—'}
                      </p>
                    </div>
                  </div>
                  {(event.customer_notes || event.internal_notes) && (
                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 text-xs">
                      {event.customer_notes && (
                        <div className="rounded-xl border border-[var(--border-subtle)] p-3">
                          <p className="font-semibold text-[var(--text-muted)]">Customer Notes</p>
                          <p className="mt-1 whitespace-pre-wrap">{event.customer_notes}</p>
                        </div>
                      )}
                      {event.internal_notes && (
                        <div className="rounded-xl border border-[var(--border-subtle)] p-3">
                          <p className="font-semibold text-[var(--text-muted)]">Internal Notes</p>
                          <p className="mt-1 whitespace-pre-wrap">{event.internal_notes}</p>
                        </div>
                      )}
                    </div>
                  )}
                </div>
              ) : (
                <form onSubmit={(e) => void handleSaveOverview(e)} className="space-y-5">
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
                <div className="sm:col-span-2">
                  <Input
                    label="Event Title"
                    required
                    disabled={!canEdit}
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                  />
                </div>
                <Select
                  label="Booking Status"
                  disabled={!canEdit}
                  value={bookingStatus}
                  onChange={(e) => setBookingStatus(e.target.value as BookingStatus)}
                >
                  <option value="draft">Draft</option>
                  <option value="confirmed">Confirmed</option>
                  <option value="completed">Completed</option>
                  <option value="cancelled">Cancelled</option>
                </Select>

                <Select
                  label="Event Type"
                  disabled={!canEdit}
                  value={eventTypeName}
                  onChange={(e) => setEventTypeName(e.target.value)}
                >
                  {eventTypes.map((et) => (
                    <option key={et.id} value={et.name}>
                      {et.name}
                    </option>
                  ))}
                </Select>
                <Input
                  label="Event Date"
                  type="date"
                  required
                  disabled={!canEdit}
                  value={eventDate}
                  onChange={(e) => setEventDate(e.target.value)}
                />
                <Input
                  label="Start Time"
                  type="time"
                  required
                  disabled={!canEdit}
                  value={startTime}
                  onChange={(e) => setStartTime(e.target.value)}
                />

                <Input
                  label="Venue Name"
                  required
                  disabled={!canEdit}
                  value={venueName}
                  onChange={(e) => setVenueName(e.target.value)}
                />
                <Input
                  label="Guest Count"
                  type="number"
                  min={1}
                  required
                  disabled={!canEdit}
                  value={guestCount}
                  onChange={(e) => setGuestCount(Number(e.target.value))}
                />
                <Select
                  label="Catering Requirement"
                  disabled={!canEdit}
                  value={cateringMode}
                  onChange={(e) => setCateringMode(e.target.value as CateringMode)}
                >
                  <option value="cooking_only">Cooking</option>
                  <option value="catering">Catering</option>
                  <option value="none">Event</option>
                </Select>
              </div>

              <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-subtle)]/40">
                <button
                  type="button"
                  aria-expanded={showMoreDetails}
                  onClick={() => setShowMoreDetails((prev) => !prev)}
                  className="flex w-full items-center justify-between gap-3 px-4 py-3 text-left cursor-pointer"
                >
                  <div>
                    <p className="text-sm font-semibold text-[var(--text-primary)]">
                      Optional Details &amp; Notes
                    </p>
                    <p className="text-xs text-[var(--text-muted)]">
                      End time, venue address, deksha count, payment due date, and notes
                    </p>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    {optionalFilledCount > 0 && (
                      <span className="rounded-full bg-[var(--bg-surface)] px-2.5 py-0.5 text-[11px] font-medium text-[var(--text-secondary)] border border-[var(--border-subtle)]">
                        {optionalFilledCount} filled
                      </span>
                    )}
                    <ChevronDown
                      className={`h-4 w-4 text-[var(--text-muted)] transition-transform ${
                        showMoreDetails ? 'rotate-180' : ''
                      }`}
                    />
                  </div>
                </button>

                {showMoreDetails && (
                  <div className="space-y-4 border-t border-[var(--border-subtle)] p-4">
                    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
                      <Input
                        label="End Time (Optional)"
                        type="time"
                        disabled={!canEdit}
                        value={endTime}
                        onChange={(e) => setEndTime(e.target.value)}
                      />
                      <Input
                        label="Venue Address"
                        disabled={!canEdit}
                        value={venueAddress}
                        onChange={(e) => setVenueAddress(e.target.value)}
                      />
                      <Input
                        label="Deksha Count"
                        type="number"
                        min={0}
                        disabled={!canEdit}
                        value={dekshaCount}
                        onChange={(e) => setDekshaCount(Number(e.target.value))}
                      />
                      <Input
                        label="Payment Due Date"
                        type="date"
                        disabled={!canEdit}
                        value={paymentDueDate}
                        onChange={(e) => setPaymentDueDate(e.target.value)}
                      />
                    </div>

                    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                      <Textarea
                        label="Internal Notes (Staff Only)"
                        disabled={!canEdit}
                        value={internalNotes}
                        onChange={(e) => setInternalNotes(e.target.value)}
                      />
                      <Textarea
                        label="Customer Presentation Notes"
                        disabled={!canEdit}
                        value={customerNotes}
                        onChange={(e) => setCustomerNotes(e.target.value)}
                      />
                    </div>
                  </div>
                )}
              </div>

              {canEdit && (
                <div className="flex justify-end gap-2 pt-1">
                  <Button variant="ghost" onClick={() => setIsEditing(false)}>
                    Cancel
                  </Button>
                  <Button type="submit" loading={saving} icon={<Save className="h-4 w-4" />}>
                    Save Event Details
                  </Button>
                </div>
              )}
            </form>
              )}
            </CardContent>
          </Card>
        </div>
      )}

      {activeTab === 'schedule' && <EventScheduleTab event={event} allowEdit={hasFullEventAccess} />}
      {activeTab === 'catering' && <EventCateringTab event={event} allowEdit={hasFullEventAccess} />}
      {activeTab === 'services' && <EventServicesTab event={event} allowEdit={hasFullEventAccess} />}
      {activeTab === 'staff' && <EventStaffTab event={event} allowEdit={hasFullEventAccess} />}
      {activeTab === 'tasks' && <TasksPage fixedEventId={event.id} allowEdit={hasFullEventAccess} />}
      {activeTab === 'transport' && <TransportPage fixedEventId={event.id} allowEdit={hasFullEventAccess} />}
      {activeTab === 'expenses' && <ExpensesPage fixedEventId={event.id} allowEdit={hasFullEventAccess} />}
      {activeTab === 'payments' && (
        <PaymentsPage
          fixedEventId={event.id}
          fixedCustomerId={event.customer_id}
          fixedEvent={event}
          allowRecord={hasFullEventAccess}
        />
      )}
      {activeTab === 'closure' && <EventClosureTab event={event} allowEdit={hasFullEventAccess} />}
        </div>
      </div>

      <DuplicateEventModal
        sourceEvent={duplicateOpen ? event : null}
        onClose={() => setDuplicateOpen(false)}
      />
    </div>
  );
}
