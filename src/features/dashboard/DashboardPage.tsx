import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { format } from 'date-fns';
import { CalendarDays, CreditCard, MapPin, Plus, Users, Wallet } from 'lucide-react';
import { fetchEvents } from '../../services/api';
import { useAuth } from '../../contexts/AuthContext';
import { useLanguage } from '../../contexts/LanguageContext';
import { formatCurrency, formatDate, formatTime } from '../../lib/formatters';
import { Card, CardContent, CardHeader } from '../../components/ui/Card';
import { Button } from '../../components/ui/Button';
import { ListRowsSkeleton } from '../../components/ui/Loading';
import { BookingStatusBadge } from '../../components/shared/StatusBadges';
import { EventCalendar } from '../calendar/EventCalendar';
import { QuickBookingModal } from '../events/QuickBookingModal';

export function DashboardPage() {
  const navigate = useNavigate();
  const { settings, hasPermission, isOwner } = useAuth();
  const { t } = useLanguage();
  const [todayStr] = useState(() => format(new Date(), 'yyyy-MM-dd'));
  const [quickBookOpen, setQuickBookOpen] = useState(false);
  const [quickBookDate, setQuickBookDate] = useState<string | undefined>(undefined);

  const { data: allEvents = [], isLoading } = useQuery({
    queryKey: ['events'],
    queryFn: () => fetchEvents(),
  });

  const symbol = settings?.currency_symbol ?? '₹';
  const code = settings?.currency_code ?? 'INR';

  const upcomingEvents = useMemo(
    () =>
      allEvents.filter(
        (ev) => ev.event_date >= todayStr && ev.booking_status !== 'cancelled'
      ),
    [allEvents, todayStr]
  );

  const stats = useMemo(() => {
    let collected = 0;
    let totalSelling = 0;
    let totalGuests = 0;
    for (const ev of upcomingEvents) {
      collected += Number(ev.amount_collected ?? 0);
      totalSelling += Number(ev.net_selling_total ?? 0);
      totalGuests += Number(ev.guest_count ?? 0);
    }
    return {
      upcomingCount: upcomingEvents.length,
      collected,
      outstanding: Math.max(totalSelling - collected, 0),
      totalGuests,
    };
  }, [upcomingEvents]);

  return (
    <div className="space-y-6">
      {/* Simple Welcome Bar */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="font-editorial text-2xl font-bold text-[var(--text-primary)]">
            {t('dash.title')}
          </h2>
          <p className="text-xs text-[var(--text-muted)]">
            {t('dash.subtitle')}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {hasPermission('can_create_bookings') && (
            <Button
              size="sm"
              icon={<Plus className="h-4 w-4" />}
              onClick={() => {
                setQuickBookDate(undefined);
                setQuickBookOpen(true);
              }}
            >
              {t('dash.bookEvent')}
            </Button>
          )}
        </div>
      </div>

      {/* 3 Clean Key Stats */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <Card>
          <CardContent className="flex items-center justify-between">
            <div>
              <p className="text-xs text-[var(--text-muted)]">{t('dash.upcomingEvents')}</p>
              <p className="mt-1 font-mono-num text-2xl font-bold">{stats.upcomingCount}</p>
            </div>
            <div className="rounded-xl bg-champagne-50 p-2.5 text-champagne-600 dark:bg-champagne-950/50 dark:text-champagne-400">
              <CalendarDays className="h-5 w-5" />
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="flex items-center justify-between">
            <div>
              <p className="text-xs text-[var(--text-muted)]">{t('dash.totalGuests')}</p>
              <p className="mt-1 font-mono-num text-2xl font-bold">
                {stats.totalGuests.toLocaleString('en-IN')}
              </p>
            </div>
            <div className="rounded-xl bg-slate-100 p-2.5 text-slate-600 dark:bg-zinc-800 dark:text-zinc-300">
              <Users className="h-5 w-5" />
            </div>
          </CardContent>
        </Card>

        {isOwner ? (
          <Card>
            <CardContent className="flex items-center justify-between">
              <div>
                <p className="text-xs text-[var(--text-muted)]">{t('dash.balanceDue')}</p>
                <p className="mt-1 font-mono-num text-2xl font-bold text-champagne-700 dark:text-champagne-300">
                  {formatCurrency(stats.outstanding, symbol, code)}
                </p>
              </div>
              <div className="rounded-xl bg-emerald-50 p-2.5 text-emerald-700 dark:bg-emerald-950/50 dark:text-emerald-400">
                <CreditCard className="h-5 w-5" />
              </div>
            </CardContent>
          </Card>
        ) : (
          <button
            type="button"
            onClick={() => navigate('/my-wallet')}
            className="text-left cursor-pointer"
          >
            <Card className="h-full hover:border-champagne-400 transition-colors">
              <CardContent className="flex items-center justify-between">
                <div>
                  <p className="text-xs text-[var(--text-muted)]">{t('dash.myWallet')}</p>
                  <p className="mt-1 text-sm font-bold text-champagne-700 dark:text-champagne-300">
                    {t('dash.salaryCashLog')} &rarr;
                  </p>
                </div>
                <div className="rounded-xl bg-emerald-50 p-2.5 text-emerald-700 dark:bg-emerald-950/50 dark:text-emerald-400">
                  <Wallet className="h-5 w-5" />
                </div>
              </CardContent>
            </Card>
          </button>
        )}
      </div>

      {/* Upcoming List + Calendar */}
      <div className="grid grid-cols-1 gap-6 xl:grid-cols-12">
        <Card className="xl:col-span-5">
          <CardHeader
            title={t('dash.scheduledEvents')}
            action={
              <Button variant="ghost" size="sm" onClick={() => navigate('/events')}>
                {t('dash.allEvents')}
              </Button>
            }
          />
          <CardContent className="space-y-3">
            {isLoading ? (
              <ListRowsSkeleton rows={4} />
            ) : upcomingEvents.length === 0 ? (
              <p className="py-8 text-center text-xs text-[var(--text-muted)]">
                No upcoming events yet. Click <strong>Book Event</strong> to create your first event.
              </p>
            ) : (
              upcomingEvents.slice(0, 6).map((ev) => (
                <button
                  key={ev.id}
                  type="button"
                  onClick={() => navigate(`/events/${ev.id}`)}
                  className="w-full rounded-xl border border-[var(--border-subtle)] p-3.5 text-left transition-colors hover:border-champagne-400 hover:bg-[var(--bg-subtle)]/60 cursor-pointer"
                >
                  <div className="flex items-center justify-between gap-2">
                    <p className="font-semibold text-sm truncate">{ev.title}</p>
                    <BookingStatusBadge status={ev.booking_status} />
                  </div>
                  <div className="mt-1.5 flex flex-wrap items-center gap-3 text-xs text-[var(--text-muted)]">
                    <span>
                      {formatDate(ev.event_date)} · {formatTime(ev.start_time)}
                    </span>
                    <span className="inline-flex items-center gap-1">
                      <MapPin className="h-3 w-3" /> {ev.venue_name}
                    </span>
                    <span className="inline-flex items-center gap-1">
                      <Users className="h-3 w-3" /> {ev.guest_count}
                    </span>
                  </div>
                </button>
              ))
            )}
          </CardContent>
        </Card>

        <Card className="xl:col-span-7">
          <CardHeader
            title={t('dash.eventCalendar')}
            action={
              <Button variant="ghost" size="sm" onClick={() => navigate('/calendar')}>
                {t('dash.fullView')}
              </Button>
            }
          />
          <CardContent>
            <EventCalendar
              events={allEvents}
              compact
              onQuickBookDate={
                hasPermission('can_create_bookings')
                  ? (d) => {
                      setQuickBookDate(d);
                      setQuickBookOpen(true);
                    }
                  : undefined
              }
            />
          </CardContent>
        </Card>
      </div>

      <QuickBookingModal
        open={quickBookOpen}
        onClose={() => setQuickBookOpen(false)}
        defaultDate={quickBookDate}
      />
    </div>
  );
}
