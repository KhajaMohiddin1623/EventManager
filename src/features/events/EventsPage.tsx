import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { BookOpenCheck, Copy, Plus, Search } from 'lucide-react';
import { fetchEvents } from '../../services/api';
import type { BookingStatus, CateringMode, EventRecord } from '../../types/database';
import { useAuth } from '../../contexts/AuthContext';
import { formatCurrency, formatDate, formatTime } from '../../lib/formatters';
import { Card, CardContent } from '../../components/ui/Card';
import { Input, Select } from '../../components/ui/Input';
import { Button } from '../../components/ui/Button';
import { EmptyState } from '../../components/ui/EmptyState';
import {
  BookingStatusBadge,
  CateringModeBadge,
  PaymentStatusBadge,
} from '../../components/shared/StatusBadges';
import { QuickBookingModal } from './QuickBookingModal';
import { DuplicateEventModal } from './DuplicateEventModal';

export function EventsPage() {
  const navigate = useNavigate();
  const { settings, hasPermission } = useAuth();
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState<BookingStatus | 'all'>('all');
  const [cateringMode, setCateringMode] = useState<CateringMode | 'all'>('all');
  const [quickBookOpen, setQuickBookOpen] = useState(false);
  const [duplicateTarget, setDuplicateTarget] = useState<EventRecord | null>(null);

  const symbol = settings?.currency_symbol ?? '₹';
  const code = settings?.currency_code ?? 'INR';

  const { data: events = [], isLoading } = useQuery({
    queryKey: ['events', status, cateringMode, search],
    queryFn: () => fetchEvents({ status, cateringMode, search }),
  });

  return (
    <div className="space-y-5">
      <Card>
        <CardContent className="flex flex-wrap items-end justify-between gap-3">
          <div className="flex flex-wrap flex-1 items-end gap-3">
            <div className="relative flex-1 min-w-[220px]">
              <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
              <Input
                placeholder="Search ref, customer, phone, venue..."
                className="pl-9"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
            </div>
            <Select
              label="Booking Status"
              value={status}
              onChange={(e) => setStatus(e.target.value as BookingStatus | 'all')}
              className="w-40"
            >
              <option value="all">All Statuses</option>
              <option value="draft">Draft</option>
              <option value="confirmed">Confirmed</option>
              <option value="completed">Completed</option>
              <option value="cancelled">Cancelled</option>
            </Select>
            <Select
              label="Catering Requirement"
              value={cateringMode}
              onChange={(e) => setCateringMode(e.target.value as CateringMode | 'all')}
              className="w-44"
            >
              <option value="all">All Types</option>
              <option value="cooking_only">Cooking</option>
              <option value="catering">Catering</option>
              <option value="none">Event</option>
            </Select>
          </div>
          {hasPermission('can_create_bookings') && (
            <Button icon={<Plus className="h-4 w-4" />} onClick={() => setQuickBookOpen(true)}>
              Quick Booking
            </Button>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardContent className="p-0 overflow-x-auto">
          {isLoading ? (
            <div className="p-10 text-center text-sm text-slate-500">Loading bookings...</div>
          ) : events.length === 0 ? (
            <div className="p-6">
              <EmptyState
                icon={<BookOpenCheck className="h-6 w-6" />}
                title="No bookings match your filters"
                description="Create a new Quick Booking to start planning an event under MOIN EVENTS."
                action={
                  hasPermission('can_create_bookings') ? (
                    <Button icon={<Plus className="h-4 w-4" />} onClick={() => setQuickBookOpen(true)}>
                      Quick Booking
                    </Button>
                  ) : undefined
                }
              />
            </div>
          ) : (
            <table className="w-full text-left text-sm">
              <thead className="border-b border-slate-100 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/40 text-xs uppercase text-slate-500">
                <tr>
                  <th className="px-5 py-3">Booking Ref</th>
                  <th className="px-5 py-3">Customer &amp; Event</th>
                  <th className="px-5 py-3">Date &amp; Time</th>
                  <th className="px-5 py-3">Venue</th>
                  <th className="px-5 py-3">Guests</th>
                  <th className="px-5 py-3">Arrangement</th>
                  <th className="px-5 py-3">Status</th>
                  <th className="px-5 py-3 text-right">Selling Total</th>
                  <th className="px-5 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {events.map((ev) => (
                  <tr
                    key={ev.id}
                    onClick={() => navigate(`/events/${ev.id}`)}
                    className="hover:bg-slate-50 dark:hover:bg-slate-800/50 cursor-pointer"
                  >
                    <td className="px-5 py-3 font-mono-num text-xs font-semibold text-amber-700 dark:text-amber-400">
                      {ev.booking_ref}
                    </td>
                    <td className="px-5 py-3">
                      <p className="font-semibold text-slate-900 dark:text-white">
                        {ev.customer?.full_name ?? ev.title}
                      </p>
                      <p className="text-xs text-slate-500">
                        {ev.event_type_name} · {ev.customer?.phone}
                      </p>
                    </td>
                    <td className="px-5 py-3 text-xs">
                      <p className="font-medium">{formatDate(ev.event_date)}</p>
                      <p className="text-slate-500">{formatTime(ev.start_time)}</p>
                    </td>
                    <td className="px-5 py-3 text-xs">{ev.venue_name}</td>
                    <td className="px-5 py-3 font-mono-num text-xs">{ev.guest_count}</td>
                    <td className="px-5 py-3">
                      <CateringModeBadge mode={ev.catering_mode} />
                    </td>
                    <td className="px-5 py-3">
                      <div className="flex flex-wrap gap-1">
                        <BookingStatusBadge status={ev.booking_status} />
                        <PaymentStatusBadge status={ev.payment_status} />
                      </div>
                    </td>
                    <td className="px-5 py-3 text-right font-mono-num text-xs font-semibold">
                      {formatCurrency(ev.net_selling_total, symbol, code)}
                    </td>
                    <td className="px-5 py-3 text-right" onClick={(e) => e.stopPropagation()}>
                      {hasPermission('can_create_bookings') && (
                        <Button
                          variant="ghost"
                          size="sm"
                          icon={<Copy className="h-3.5 w-3.5" />}
                          onClick={() => setDuplicateTarget(ev)}
                        >
                          Duplicate
                        </Button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </CardContent>
      </Card>

      <QuickBookingModal open={quickBookOpen} onClose={() => setQuickBookOpen(false)} />
      <DuplicateEventModal
        sourceEvent={duplicateTarget}
        onClose={() => setDuplicateTarget(null)}
      />
    </div>
  );
}
