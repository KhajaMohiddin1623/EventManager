import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { format } from 'date-fns';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Search, UserPlus } from 'lucide-react';
import { Modal } from '../../components/ui/Modal';
import { Input, Select, Textarea } from '../../components/ui/Input';
import { Button } from '../../components/ui/Button';
import { useToast } from '../../components/ui/Toast';
import { useAuth } from '../../contexts/AuthContext';
import { createQuickBooking, fetchCustomers, fetchEventTypes } from '../../services/api';
import type { BookingStatus, CateringMode, Customer } from '../../types/database';

const getTodayLocalStr = () => format(new Date(), 'yyyy-MM-dd');

const quickBookingSchema = z.object({
  customerMode: z.enum(['existing', 'new']),
  customerId: z.string().optional(),
  customerName: z.string().min(2, 'Customer name is required'),
  customerPhone: z.string().min(7, 'Valid phone number is required'),
  eventTypeId: z.string().optional(),
  eventTypeName: z.string().min(1, 'Event type is required'),
  title: z.string().optional(),
  eventDate: z
    .string()
    .min(1, 'Event date is required')
    .refine((d) => d >= getTodayLocalStr(), {
      message: 'Event date cannot be in the past.',
    }),
  startTime: z.string().min(1, 'Start time is required'),
  endTime: z.string().optional(),
  venueName: z.string().min(2, 'Venue or location is required'),
  venueAddress: z.string().optional(),
  guestCount: z.number().int().min(1, 'Guest count must be at least 1'),
  cateringMode: z.enum(['catering', 'cooking_only', 'none']),
  bookingStatus: z.enum(['draft', 'confirmed']),
  internalNotes: z.string().optional(),
});

type QuickBookingFormValues = z.infer<typeof quickBookingSchema>;

const INITIAL_SERVICE_OPTIONS = [
  'Catering',
  'Decoration',
  'Stage',
  'Lighting',
  'Sound System',
  'Furniture',
  'Photography',
  'Video',
  'Transport',
];

export function QuickBookingModal({
  open,
  onClose,
  defaultDate,
}: {
  open: boolean;
  onClose: () => void;
  defaultDate?: string;
}) {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { profile } = useAuth();
  const { pushToast } = useToast();
  const [customerSearch, setCustomerSearch] = useState('');
  const [selectedServices, setSelectedServices] = useState<string[]>(['Catering']);
  const [submittingAction, setSubmittingAction] = useState<'save' | 'builder' | null>(null);

  const { data: eventTypes = [] } = useQuery({
    queryKey: ['event_types'],
    queryFn: fetchEventTypes,
    enabled: open,
  });

  const { data: customers = [] } = useQuery({
    queryKey: ['customers', customerSearch],
    queryFn: () => fetchCustomers(customerSearch),
    enabled: open,
  });

  const todayStr = getTodayLocalStr();
  const safeDefaultDate =
    defaultDate && defaultDate >= todayStr ? defaultDate : todayStr;

  const {
    register,
    handleSubmit,
    watch,
    setValue,
    reset,
    formState: { errors },
  } = useForm<QuickBookingFormValues>({
    resolver: zodResolver(quickBookingSchema),
    defaultValues: {
      customerMode: 'new',
      customerName: '',
      customerPhone: '',
      eventTypeName: 'Wedding',
      eventDate: safeDefaultDate,
      startTime: '11:00',
      venueName: '',
      guestCount: 250,
      cateringMode: 'catering',
      bookingStatus: 'draft',
    },
  });

  useEffect(() => {
    if (open) {
      reset({
        customerMode: 'new',
        customerId: '',
        customerName: '',
        customerPhone: '',
        eventTypeId: eventTypes[0]?.id ?? '',
        eventTypeName: eventTypes[0]?.name ?? 'Wedding',
        title: '',
        eventDate: defaultDate && defaultDate >= todayStr ? defaultDate : todayStr,
        startTime: '11:00',
        endTime: '',
        venueName: '',
        venueAddress: '',
        guestCount: 250,
        cateringMode: 'catering',
        bookingStatus: 'draft',
        internalNotes: '',
      });
      setSelectedServices([]);
      setCustomerSearch('');
    }
  }, [open, defaultDate, reset, eventTypes, todayStr]);

  const customerMode = watch('customerMode');
  const cateringMode = watch('cateringMode');

  const handleSelectExistingCustomer = (c: Customer) => {
    setValue('customerMode', 'existing');
    setValue('customerId', c.id);
    setValue('customerName', c.full_name);
    setValue('customerPhone', c.phone);
  };

  const toggleService = (service: string) => {
    setSelectedServices((prev) =>
      prev.includes(service) ? prev.filter((s) => s !== service) : [...prev, service]
    );
  };

  const onSubmit = (goToBuilder: boolean) =>
    handleSubmit(async (values) => {
      if (!profile) return;
      setSubmittingAction(goToBuilder ? 'builder' : 'save');
      try {
        const created = await createQuickBooking({
          customerId: values.customerMode === 'existing' ? values.customerId : undefined,
          customerName: values.customerName,
          customerPhone: values.customerPhone,
          eventTypeId: values.eventTypeId || null,
          eventTypeName: values.eventTypeName,
          title: values.title,
          eventDate: values.eventDate,
          startTime: values.startTime,
          endTime: values.endTime || null,
          venueName: values.venueName,
          venueAddress: values.venueAddress || null,
          guestCount: values.guestCount,
          cateringMode: values.cateringMode as CateringMode,
          initialServices: values.cateringMode === 'none' ? selectedServices : [],
          bookingStatus: values.bookingStatus as BookingStatus,
          internalNotes: values.internalNotes,
          actorId: profile.id,
        });

        await Promise.all([
          queryClient.invalidateQueries({ queryKey: ['events'] }),
          queryClient.invalidateQueries({ queryKey: ['customers'] }),
        ]);

        pushToast({
          kind: 'success',
          title: `Booking ${created.booking_ref} created`,
          description: `${created.title} on ${created.event_date}`,
        });

        onClose();
        if (goToBuilder) {
          navigate(`/events/${created.id}?tab=services`);
        } else {
          navigate(`/events/${created.id}`);
        }
      } catch (err) {
        pushToast({
          kind: 'error',
          title: 'Could not save booking',
          description: err instanceof Error ? err.message : 'Unexpected database error',
        });
      } finally {
        setSubmittingAction(null);
      }
    });

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Quick Booking"
      subtitle="Record essential booking details, then continue to full event planning or builder."
      maxWidthClass="max-w-2xl"
    >
      <form className="space-y-5" onSubmit={(e) => e.preventDefault()}>
        {/* Customer Mode */}
        <div className="rounded-xl border border-slate-200 dark:border-stone-800 bg-slate-50/70 dark:bg-stone-950/50 p-4 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              Customer Information
            </span>
            <div className="inline-flex rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-stone-900 p-0.5 text-xs">
              <button
                type="button"
                onClick={() => {
                  setValue('customerMode', 'new');
                  setValue('customerId', undefined);
                }}
                className={`flex items-center gap-1 rounded-md px-2.5 py-1 font-medium cursor-pointer ${
                  customerMode === 'new'
                    ? 'bg-amber-700 text-white'
                    : 'text-slate-600 dark:text-slate-300'
                }`}
              >
                <UserPlus className="h-3.5 w-3.5" /> New Customer
              </button>
              <button
                type="button"
                onClick={() => setValue('customerMode', 'existing')}
                className={`flex items-center gap-1 rounded-md px-2.5 py-1 font-medium cursor-pointer ${
                  customerMode === 'existing'
                    ? 'bg-amber-700 text-white'
                    : 'text-slate-600 dark:text-slate-300'
                }`}
              >
                <Search className="h-3.5 w-3.5" /> Existing Customer
              </button>
            </div>
          </div>

          {customerMode === 'existing' && (
            <div className="space-y-2">
              <Input
                placeholder="Search customer by name or phone..."
                value={customerSearch}
                onChange={(e) => setCustomerSearch(e.target.value)}
              />
              {customers.length > 0 && (
                <div className="max-h-32 overflow-y-auto rounded-lg border border-slate-200 dark:border-stone-800 bg-white dark:bg-stone-900 divide-y divide-slate-100 dark:divide-stone-800">
                  {customers.slice(0, 6).map((c) => (
                    <button
                      key={c.id}
                      type="button"
                      onClick={() => handleSelectExistingCustomer(c)}
                      className="flex w-full items-center justify-between px-3 py-2 text-left text-xs hover:bg-amber-50/70 dark:hover:bg-amber-950/30 cursor-pointer"
                    >
                      <span className="font-medium text-stone-900 dark:text-slate-100">
                        {c.full_name}
                      </span>
                      <span className="font-mono-num text-slate-500">{c.phone}</span>
                    </button>
                  ))}
                </div>
              )}
            </div>
          )}

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <Input
              label="Customer Name"
              required
              placeholder="e.g., Syed Imran Ali"
              error={errors.customerName?.message}
              {...register('customerName')}
            />
            <Input
              label="Customer Phone Number"
              required
              placeholder="e.g., +91 98765 43210"
              error={errors.customerPhone?.message}
              {...register('customerPhone')}
            />
          </div>
        </div>

        {/* Event Details */}
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <Select
            label="Event Type"
            required
            error={errors.eventTypeName?.message}
            value={watch('eventTypeName')}
            onChange={(e) => {
              const chosen = eventTypes.find((t) => t.name === e.target.value);
              setValue('eventTypeName', e.target.value);
              setValue('eventTypeId', chosen?.id ?? '');
            }}
          >
            {eventTypes.length === 0 ? (
              <>
                <option value="Wedding">Wedding</option>
                <option value="Reception">Reception</option>
                <option value="Engagement">Engagement</option>
                <option value="Birthday">Birthday</option>
                <option value="Corporate Function">Corporate Function</option>
              </>
            ) : (
              eventTypes
                .filter((t) => t.is_active)
                .map((t) => (
                  <option key={t.id} value={t.name}>
                    {t.name}
                  </option>
                ))
            )}
          </Select>

          <Input
            label="Booking Title (Optional)"
            placeholder="Auto-generated if left blank"
            {...register('title')}
          />

          <Input
            label="Event Date"
            type="date"
            min={todayStr}
            required
            error={errors.eventDate?.message}
            {...register('eventDate')}
          />

          <div className="grid grid-cols-2 gap-2">
            <Input
              label="Start Time"
              type="time"
              required
              error={errors.startTime?.message}
              {...register('startTime')}
            />
            <Input
              label="End Time (Opt.)"
              type="time"
              {...register('endTime')}
            />
          </div>

          <Input
            label="Venue / Location"
            required
            placeholder="e.g., Imperial Gardens, Banjara Hills"
            error={errors.venueName?.message}
            {...register('venueName')}
          />

          <Input
            label="Guest Count"
            type="number"
            min={1}
            required
            error={errors.guestCount?.message}
            {...register('guestCount', { valueAsNumber: true })}
          />

          <Select
            label="Catering Requirement"
            required
            {...register('cateringMode')}
          >
            <option value="cooking_only">Cooking</option>
            <option value="catering">Catering</option>
            <option value="none">Event</option>
          </Select>

          <Select label="Initial Booking Status" required {...register('bookingStatus')}>
            <option value="draft">Draft</option>
            <option value="confirmed">Confirmed</option>
          </Select>
        </div>

        {/* Initial Services — only needed for Event */}
        {cateringMode === 'none' && (
          <div className="space-y-1.5">
            <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
              Initial Service Requirements
            </label>
            <div className="flex flex-wrap gap-2">
              {INITIAL_SERVICE_OPTIONS.map((service) => {
                const active = selectedServices.includes(service);
                return (
                  <button
                    key={service}
                    type="button"
                    onClick={() => toggleService(service)}
                    className={`rounded-full border px-3 py-1 text-xs font-medium transition-colors cursor-pointer ${
                      active
                        ? 'border-champagne-600 bg-champagne-50 text-champagne-700 dark:border-champagne-500 dark:bg-champagne-950/60 dark:text-champagne-300'
                        : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-stone-800'
                    }`}
                  >
                    {service}
                  </button>
                );
              })}
            </div>
          </div>
        )}

        <Textarea
          label="Internal Notes"
          placeholder="Client preferences, stage ideas, dietary notes..."
          {...register('internalNotes')}
        />

        <div className="flex flex-wrap items-center justify-end gap-2 border-t border-slate-100 dark:border-stone-800 pt-4">
          <Button variant="ghost" onClick={onClose}>
            Cancel
          </Button>
          <Button
            variant="outline"
            loading={submittingAction === 'save'}
            disabled={submittingAction !== null}
            onClick={() => void onSubmit(false)()}
          >
            Save Booking
          </Button>
          <Button
            variant="primary"
            loading={submittingAction === 'builder'}
            disabled={submittingAction !== null}
            onClick={() => void onSubmit(true)()}
          >
            Save &amp; Open Event Builder
          </Button>
        </div>
      </form>
    </Modal>
  );
}
