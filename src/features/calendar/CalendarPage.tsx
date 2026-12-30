import { useMemo, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Plus, Search } from 'lucide-react';
import { fetchEvents, fetchEventTypes } from '../../services/api';
import type { BookingStatus, CateringMode, PaymentStatus } from '../../types/database';
import { useAuth } from '../../contexts/AuthContext';
import { Card, CardContent } from '../../components/ui/Card';
import { Input, Select } from '../../components/ui/Input';
import { Button } from '../../components/ui/Button';
import { EventCalendar } from './EventCalendar';
import { QuickBookingModal } from '../events/QuickBookingModal';

export function CalendarPage() {
  const { hasPermission } = useAuth();
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<BookingStatus | 'all'>('all');
  const [eventTypeFilter, setEventTypeFilter] = useState<string>('all');
  const [cateringFilter, setCateringFilter] = useState<CateringMode | 'all'>('all');
  const [paymentFilter, setPaymentFilter] = useState<PaymentStatus | 'all'>('all');
  const [venueFilter, setVenueFilter] = useState('');
  const [quickBookDate, setQuickBookDate] = useState<string | undefined>(undefined);
  const [quickBookOpen, setQuickBookOpen] = useState(false);

  const { data: events = [], isLoading } = useQuery({
    queryKey: ['events'],
    queryFn: () => fetchEvents(),
  });

  const { data: eventTypes = [] } = useQuery({
    queryKey: ['event_types'],
    queryFn: fetchEventTypes,
  });

  const filteredEvents = useMemo(() => {
    const q = search.trim().toLowerCase();
    const vq = venueFilter.trim().toLowerCase();
    return events.filter((ev) => {
      if (statusFilter !== 'all' && ev.booking_status !== statusFilter) return false;
      if (eventTypeFilter !== 'all' && ev.event_type_name !== eventTypeFilter) return false;
      if (cateringFilter !== 'all' && ev.catering_mode !== cateringFilter) return false;
      if (paymentFilter !== 'all' && ev.payment_status !== paymentFilter) return false;
      if (vq && !ev.venue_name.toLowerCase().includes(vq)) return false;
      if (q) {
        const hay = [
          ev.title,
          ev.booking_ref,
          ev.venue_name,
          ev.event_type_name,
          ev.customer?.full_name ?? '',
          ev.customer?.phone ?? '',
        ]
          .join(' ')
          .toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [events, search, statusFilter, eventTypeFilter, cateringFilter, paymentFilter, venueFilter]);

  const handleQuickBookDate = (dateStr: string) => {
    if (!hasPermission('can_create_bookings')) return;
    setQuickBookDate(dateStr);
    setQuickBookOpen(true);
  };

  return (
    <div className="space-y-5">
      {/* Filter Bar */}
      <Card>
        <CardContent className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="relative flex-1 min-w-[240px]">
              <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
              <Input
                placeholder="Search customer, phone, booking ref, or title..."
                className="pl-9"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
            </div>
            {hasPermission('can_create_bookings') && (
              <Button
                icon={<Plus className="h-4 w-4" />}
                onClick={() => {
                  setQuickBookDate(undefined);
                  setQuickBookOpen(true);
                }}
              >
                New Booking
              </Button>
            )}
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-5">
            <Select
              label="Booking Status"
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value as BookingStatus | 'all')}
            >
              <option value="all">All Statuses</option>
              <option value="draft">Draft</option>
              <option value="confirmed">Confirmed</option>
              <option value="completed">Completed</option>
              <option value="cancelled">Cancelled</option>
            </Select>

            <Select
              label="Event Type"
              value={eventTypeFilter}
              onChange={(e) => setEventTypeFilter(e.target.value)}
            >
              <option value="all">All Event Types</option>
              {eventTypes.map((et) => (
                <option key={et.id} value={et.name}>
                  {et.name}
                </option>
              ))}
            </Select>

            <Select
              label="Catering Requirement"
              value={cateringFilter}
              onChange={(e) => setCateringFilter(e.target.value as CateringMode | 'all')}
            >
              <option value="all">All Types</option>
              <option value="cooking_only">Cooking</option>
              <option value="catering">Catering</option>
              <option value="none">Event</option>
            </Select>

            <Select
              label="Payment Status"
              value={paymentFilter}
              onChange={(e) => setPaymentFilter(e.target.value as PaymentStatus | 'all')}
            >
              <option value="all">All Payment Statuses</option>
              <option value="unpaid">Unpaid</option>
              <option value="partial">Partial</option>
              <option value="paid">Paid</option>
              <option value="overdue">Overdue</option>
            </Select>

            <Input
              label="Venue Filter"
              placeholder="Filter venue..."
              value={venueFilter}
              onChange={(e) => setVenueFilter(e.target.value)}
            />
          </div>
        </CardContent>
      </Card>

      {isLoading ? (
        <Card>
          <CardContent className="py-12 text-center text-sm text-slate-500">
            Loading MOIN EVENTS calendar...
          </CardContent>
        </Card>
      ) : (
        <EventCalendar
          events={filteredEvents}
          onQuickBookDate={hasPermission('can_create_bookings') ? handleQuickBookDate : undefined}
        />
      )}

      <QuickBookingModal
        open={quickBookOpen}
        onClose={() => setQuickBookOpen(false)}
        defaultDate={quickBookDate}
      />
    </div>
  );
}
