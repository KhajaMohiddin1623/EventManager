import { useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  addDays,
  addMonths,
  addWeeks,
  endOfMonth,
  endOfWeek,
  format,
  isSameDay,
  isSameMonth,
  parseISO,
  startOfMonth,
  startOfWeek,
  subDays,
  subMonths,
  subWeeks,
} from 'date-fns';
import {
  Calendar as CalendarIcon,
  ChevronLeft,
  ChevronRight,
  Clock,
  MapPin,
  Plus,
  Users,
  Utensils,
} from 'lucide-react';
import type { EventRecord } from '../../types/database';
import { formatTime } from '../../lib/formatters';
import { BookingStatusBadge, CateringModeBadge, PaymentStatusBadge } from '../../components/shared/StatusBadges';
import { Button } from '../../components/ui/Button';

export type CalendarViewMode = 'month' | 'week' | 'day' | 'list';

interface EventCalendarProps {
  events: EventRecord[];
  onQuickBookDate?: (dateStr: string) => void;
  defaultView?: CalendarViewMode;
  compact?: boolean;
}

const statusAccent: Record<EventRecord['booking_status'], string> = {
  draft: 'border-l-slate-400 bg-slate-50 dark:bg-stone-800/70 text-stone-800 dark:text-slate-200',
  confirmed:
    'border-l-emerald-600 bg-emerald-50/80 dark:bg-emerald-950/40 text-emerald-900 dark:text-emerald-200',
  completed: 'border-l-sky-600 bg-sky-50/80 dark:bg-sky-950/40 text-sky-900 dark:text-sky-200',
  cancelled: 'border-l-rose-500 bg-rose-50/70 dark:bg-rose-950/40 text-rose-800 dark:text-rose-200 line-through opacity-75',
};

const CALENDAR_CURSOR_KEY = 'moin-events-calendar-cursor';
const CALENDAR_VIEW_KEY = 'moin-events-calendar-view';

function readSavedCalendarDate(): Date {
  try {
    const saved = sessionStorage.getItem(CALENDAR_CURSOR_KEY);
    if (saved) {
      const parsed = parseISO(saved);
      if (!Number.isNaN(parsed.getTime())) return parsed;
    }
  } catch {
    // Ignore storage errors
  }
  return new Date();
}

function readSavedCalendarView(fallback: CalendarViewMode): CalendarViewMode {
  try {
    const saved = sessionStorage.getItem(CALENDAR_VIEW_KEY);
    if (saved === 'month' || saved === 'week' || saved === 'day' || saved === 'list') {
      return saved;
    }
  } catch {
    // Ignore storage errors
  }
  return fallback;
}

export function EventCalendar({
  events,
  onQuickBookDate,
  defaultView = 'month',
  compact = false,
}: EventCalendarProps) {
  const navigate = useNavigate();
  const [view, setViewState] = useState<CalendarViewMode>(() =>
    readSavedCalendarView(defaultView)
  );
  const [cursorDate, setCursorDateState] = useState<Date>(() => readSavedCalendarDate());
  const touchStartRef = useRef<{ x: number; y: number } | null>(null);

  const setView = (next: CalendarViewMode) => {
    setViewState(next);
    try {
      sessionStorage.setItem(CALENDAR_VIEW_KEY, next);
    } catch {
      // Ignore storage errors
    }
  };

  const setCursorDate = (updater: Date | ((prev: Date) => Date)) => {
    setCursorDateState((prev) => {
      const next = typeof updater === 'function' ? updater(prev) : updater;
      try {
        sessionStorage.setItem(CALENDAR_CURSOR_KEY, format(next, 'yyyy-MM-dd'));
      } catch {
        // Ignore storage errors
      }
      return next;
    });
  };

  const eventsByDate = useMemo(() => {
    const map = new Map<string, EventRecord[]>();
    for (const ev of events) {
      const list = map.get(ev.event_date) ?? [];
      list.push(ev);
      map.set(ev.event_date, list);
    }
    return map;
  }, [events]);

  const handlePrev = () => {
    if (view === 'month') setCursorDate((d) => subMonths(d, 1));
    else if (view === 'week') setCursorDate((d) => subWeeks(d, 1));
    else if (view === 'day') setCursorDate((d) => subDays(d, 1));
    else setCursorDate((d) => subMonths(d, 1));
  };

  const handleNext = () => {
    if (view === 'month') setCursorDate((d) => addMonths(d, 1));
    else if (view === 'week') setCursorDate((d) => addWeeks(d, 1));
    else if (view === 'day') setCursorDate((d) => addDays(d, 1));
    else setCursorDate((d) => addMonths(d, 1));
  };

  const headerLabel = useMemo(() => {
    if (view === 'month') return format(cursorDate, 'MMMM yyyy');
    if (view === 'week') {
      const ws = startOfWeek(cursorDate, { weekStartsOn: 1 });
      const we = endOfWeek(cursorDate, { weekStartsOn: 1 });
      return `${format(ws, 'dd MMM')} – ${format(we, 'dd MMM yyyy')}`;
    }
    if (view === 'day') return format(cursorDate, 'EEEE, dd MMM yyyy');
    return 'Upcoming Events Schedule';
  }, [view, cursorDate]);

  const monthDays = useMemo(() => {
    const monthStart = startOfMonth(cursorDate);
    const monthEnd = endOfMonth(cursorDate);
    const gridStart = startOfWeek(monthStart, { weekStartsOn: 1 });
    const gridEnd = endOfWeek(monthEnd, { weekStartsOn: 1 });
    const days: Date[] = [];
    let d = gridStart;
    while (d <= gridEnd) {
      days.push(d);
      d = addDays(d, 1);
    }
    return days;
  }, [cursorDate]);

  const weekDays = useMemo(() => {
    const ws = startOfWeek(cursorDate, { weekStartsOn: 1 });
    return Array.from({ length: 7 }, (_, idx) => addDays(ws, idx));
  }, [cursorDate]);

  const today = new Date();
  const todayStr = format(today, 'yyyy-MM-dd');

  const upcomingEvents = useMemo(
    () =>
      events
        .filter((ev) => ev.event_date >= todayStr && ev.booking_status !== 'cancelled')
        .sort((a, b) => a.event_date.localeCompare(b.event_date) || a.start_time.localeCompare(b.start_time)),
    [events, todayStr]
  );

  const handleTouchStart = (e: React.TouchEvent) => {
    const t = e.touches[0];
    if (!t) return;
    touchStartRef.current = { x: t.clientX, y: t.clientY };
  };

  const handleTouchEnd = (e: React.TouchEvent) => {
    const start = touchStartRef.current;
    touchStartRef.current = null;
    if (!start) return;
    const t = e.changedTouches[0];
    if (!t) return;
    const dx = t.clientX - start.x;
    const dy = t.clientY - start.y;
    // Trigger month/week/day swipe only on clear horizontal gesture
    if (Math.abs(dx) >= 48 && Math.abs(dx) > Math.abs(dy) * 1.25) {
      if (dx < 0) handleNext();
      else handlePrev();
    }
  };

  return (
    <div
      className="space-y-4 touch-pan-y"
      onTouchStart={handleTouchStart}
      onTouchEnd={handleTouchEnd}
    >
      {/* Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <Button variant="outline" size="sm" onClick={() => setCursorDate(new Date())}>
            Today
          </Button>
          <div className="flex items-center rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-stone-900">
            <button
              type="button"
              onClick={handlePrev}
              className="p-1.5 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-stone-800 rounded-l-lg cursor-pointer"
              aria-label="Previous period"
            >
              <ChevronLeft className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={handleNext}
              className="p-1.5 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-stone-800 rounded-r-lg cursor-pointer"
              aria-label="Next period"
            >
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>
          <h3 className="font-display text-sm sm:text-base font-bold text-stone-900 dark:text-white ml-1">
            {headerLabel}
          </h3>
        </div>

        <div className="flex items-center gap-1 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-100/70 dark:bg-stone-800/70 p-1 text-xs">
          {(['month', 'week', 'day', 'list'] as const).map((mode) => (
            <button
              key={mode}
              type="button"
              onClick={() => setView(mode)}
              className={`rounded-md px-2.5 py-1 font-medium capitalize transition-colors cursor-pointer ${
                view === mode
                  ? 'bg-white dark:bg-stone-900 text-champagne-700 dark:text-champagne-300 shadow-xs'
                  : 'text-slate-600 dark:text-slate-300 hover:text-stone-900 dark:hover:text-white'
              }`}
            >
              {mode === 'list' ? 'Upcoming' : mode}
            </button>
          ))}
        </div>
      </div>

      {/* Month View */}
      {view === 'month' && (
        <div className="overflow-hidden rounded-xl border border-slate-200 dark:border-stone-800 bg-white dark:bg-stone-900">
          <div className="grid grid-cols-7 border-b border-slate-200 dark:border-stone-800 bg-slate-50 dark:bg-stone-900/60 text-center text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
            {['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].map((d) => (
              <div key={d} className="py-2">
                {d}
              </div>
            ))}
          </div>
          <div className="grid grid-cols-7 divide-x divide-y divide-slate-100 dark:divide-stone-800">
            {monthDays.map((day) => {
              const dateKey = format(day, 'yyyy-MM-dd');
              const dayEvents = eventsByDate.get(dateKey) ?? [];
              const inMonth = isSameMonth(day, cursorDate);
              const isToday = isSameDay(day, today);

              return (
                <div
                  key={dateKey}
                  className={`group relative flex flex-col p-1.5 ${
                    compact ? 'min-h-[84px]' : 'min-h-[112px]'
                  } ${
                    inMonth
                      ? 'bg-white dark:bg-stone-900'
                      : 'bg-slate-50/60 dark:bg-stone-950/50 text-slate-400'
                  }`}
                >
                  <div className="flex items-center justify-between mb-1">
                    <button
                      type="button"
                      onClick={() => {
                        setCursorDate(day);
                        setView('day');
                      }}
                      className={`inline-flex h-6 w-6 items-center justify-center rounded-full text-xs font-semibold cursor-pointer ${
                        isToday
                          ? 'bg-[#1c1917] text-[#faf8f4] dark:bg-champagne-400 dark:text-[#111110]'
                          : 'hover:bg-slate-100 dark:hover:bg-stone-800'
                      }`}
                    >
                      {format(day, 'd')}
                    </button>
                    {onQuickBookDate && (
                      <button
                        type="button"
                        onClick={() => onQuickBookDate(dateKey)}
                        title={`Quick book on ${dateKey}`}
                        className="opacity-0 group-hover:opacity-100 rounded p-0.5 text-slate-400 hover:bg-amber-50 dark:hover:bg-amber-950 hover:text-amber-700 transition-opacity cursor-pointer"
                      >
                        <Plus className="h-3.5 w-3.5" />
                      </button>
                    )}
                  </div>

                  <div className="space-y-1 overflow-y-auto">
                    {dayEvents.slice(0, compact ? 2 : 3).map((ev) => (
                      <button
                        key={ev.id}
                        type="button"
                        onClick={() => navigate(`/events/${ev.id}`)}
                        className={`w-full rounded border-l-3 px-1.5 py-1 text-left text-[11px] leading-tight transition hover:brightness-95 cursor-pointer ${
                          statusAccent[ev.booking_status]
                        }`}
                      >
                        <div className="truncate font-semibold">
                          {formatTime(ev.start_time)} · {ev.customer?.full_name || ev.title}
                        </div>
                        <div className="truncate opacity-80">
                          {ev.event_type_name} · {ev.venue_name}
                        </div>
                      </button>
                    ))}
                    {dayEvents.length > (compact ? 2 : 3) && (
                      <button
                        type="button"
                        onClick={() => {
                          setCursorDate(day);
                          setView('day');
                        }}
                        className="w-full text-left px-1 text-[10px] font-semibold text-amber-700 dark:text-amber-400 cursor-pointer"
                      >
                        +{dayEvents.length - (compact ? 2 : 3)} more
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Week View */}
      {view === 'week' && (
        <div className="grid grid-cols-1 gap-3 md:grid-cols-7">
          {weekDays.map((day) => {
            const dateKey = format(day, 'yyyy-MM-dd');
            const dayEvents = eventsByDate.get(dateKey) ?? [];
            const isToday = isSameDay(day, today);
            return (
              <div
                key={dateKey}
                className={`flex flex-col rounded-xl border p-3 ${
                  isToday
                    ? 'border-amber-500 bg-amber-50/30 dark:bg-amber-950/20'
                    : 'border-slate-200 dark:border-stone-800 bg-white dark:bg-stone-900'
                }`}
              >
                <div className="mb-3 flex items-center justify-between border-b border-slate-100 dark:border-stone-800 pb-2">
                  <div>
                    <p className="text-[11px] font-semibold uppercase text-slate-400">
                      {format(day, 'EEE')}
                    </p>
                    <p className="text-sm font-bold">{format(day, 'dd MMM')}</p>
                  </div>
                  {onQuickBookDate && (
                    <button
                      type="button"
                      onClick={() => onQuickBookDate(dateKey)}
                      className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 dark:hover:bg-stone-800 hover:text-amber-700 cursor-pointer"
                      title="Quick Book"
                    >
                      <Plus className="h-4 w-4" />
                    </button>
                  )}
                </div>
                <div className="space-y-2 flex-1">
                  {dayEvents.length === 0 ? (
                    <p className="text-xs text-slate-400 py-4 text-center">No events</p>
                  ) : (
                    dayEvents.map((ev) => (
                      <button
                        key={ev.id}
                        type="button"
                        onClick={() => navigate(`/events/${ev.id}`)}
                        className={`w-full rounded-lg border-l-3 p-2 text-left text-xs transition hover:brightness-95 cursor-pointer ${
                          statusAccent[ev.booking_status]
                        }`}
                      >
                        <p className="font-semibold truncate">{ev.customer?.full_name || ev.title}</p>
                        <p className="text-[11px] opacity-80">{ev.event_type_name}</p>
                        <p className="mt-1 flex items-center gap-1 text-[11px] opacity-80">
                          <Clock className="h-3 w-3" /> {formatTime(ev.start_time)}
                        </p>
                        <p className="truncate text-[11px] opacity-80">{ev.venue_name}</p>
                      </button>
                    ))
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Day View */}
      {view === 'day' && (
        <div className="rounded-xl border border-slate-200 dark:border-stone-800 bg-white dark:bg-stone-900 p-4 space-y-3">
          <div className="flex items-center justify-between">
            <p className="text-sm font-semibold text-slate-700 dark:text-slate-300">
              {format(cursorDate, 'EEEE, dd MMMM yyyy')}
            </p>
            {onQuickBookDate && (
              <Button
                size="sm"
                icon={<Plus className="h-3.5 w-3.5" />}
                onClick={() => onQuickBookDate(format(cursorDate, 'yyyy-MM-dd'))}
              >
                Add Booking for Day
              </Button>
            )}
          </div>
          {(() => {
            const dayEvents = eventsByDate.get(format(cursorDate, 'yyyy-MM-dd')) ?? [];
            if (dayEvents.length === 0) {
              return (
                <div className="py-10 text-center text-sm text-slate-500 dark:text-slate-400">
                  No events scheduled for this date.
                </div>
              );
            }
            return (
              <div className="divide-y divide-slate-100 dark:divide-stone-800">
                {dayEvents.map((ev) => (
                  <div
                    key={ev.id}
                    onClick={() => navigate(`/events/${ev.id}`)}
                    className="flex flex-wrap items-center justify-between gap-4 py-3.5 px-2 rounded-lg hover:bg-slate-50 dark:hover:bg-stone-800/60 cursor-pointer"
                  >
                    <div className="space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-mono-num text-xs font-semibold text-amber-700 dark:text-amber-400">
                          {ev.booking_ref}
                        </span>
                        <span className="font-semibold text-stone-900 dark:text-white">
                          {ev.customer?.full_name || ev.title}
                        </span>
                        <BookingStatusBadge status={ev.booking_status} />
                        <CateringModeBadge mode={ev.catering_mode} />
                      </div>
                      <div className="flex flex-wrap items-center gap-4 text-xs text-slate-500 dark:text-slate-400">
                        <span className="flex items-center gap-1">
                          <Clock className="h-3.5 w-3.5" />
                          {formatTime(ev.start_time)}
                          {ev.end_time ? ` – ${formatTime(ev.end_time)}` : ''}
                        </span>
                        <span className="flex items-center gap-1">
                          <MapPin className="h-3.5 w-3.5" />
                          {ev.venue_name}
                        </span>
                        <span className="flex items-center gap-1">
                          <Users className="h-3.5 w-3.5" />
                          {ev.guest_count} guests
                        </span>
                        <span className="flex items-center gap-1">
                          <Utensils className="h-3.5 w-3.5" />
                          {ev.event_type_name}
                        </span>
                      </div>
                    </div>
                    <PaymentStatusBadge status={ev.payment_status} />
                  </div>
                ))}
              </div>
            );
          })()}
        </div>
      )}

      {/* Upcoming List View */}
      {view === 'list' && (
        <div className="rounded-xl border border-slate-200 dark:border-stone-800 bg-white dark:bg-stone-900 divide-y divide-slate-100 dark:divide-stone-800">
          {upcomingEvents.length === 0 ? (
            <div className="py-10 text-center text-sm text-slate-500 dark:text-slate-400">
              No upcoming events found matching your filters.
            </div>
          ) : (
            upcomingEvents.map((ev) => (
              <div
                key={ev.id}
                onClick={() => navigate(`/events/${ev.id}`)}
                className="flex flex-wrap items-center justify-between gap-4 p-4 hover:bg-slate-50 dark:hover:bg-stone-800/50 cursor-pointer"
              >
                <div className="flex items-center gap-4">
                  <div className="flex h-12 w-12 shrink-0 flex-col items-center justify-center rounded-xl bg-champagne-50 dark:bg-champagne-950/60 text-champagne-700 dark:text-champagne-300 border border-champagne-200 dark:border-champagne-800/60">
                    <span className="text-[10px] font-bold uppercase">
                      {format(parseISO(ev.event_date), 'MMM')}
                    </span>
                    <span className="text-base font-extrabold leading-none">
                      {format(parseISO(ev.event_date), 'dd')}
                    </span>
                  </div>
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono-num text-xs text-slate-400">{ev.booking_ref}</span>
                      <span className="font-semibold text-stone-900 dark:text-white">
                        {ev.customer?.full_name || ev.title}
                      </span>
                      <BookingStatusBadge status={ev.booking_status} />
                    </div>
                    <div className="mt-1 flex flex-wrap items-center gap-3 text-xs text-slate-500 dark:text-slate-400">
                      <span>{ev.event_type_name}</span>
                      <span>·</span>
                      <span>{formatTime(ev.start_time)}</span>
                      <span>·</span>
                      <span className="flex items-center gap-1">
                        <MapPin className="h-3 w-3" /> {ev.venue_name}
                      </span>
                      <span>·</span>
                      <span>{ev.guest_count} guests</span>
                    </div>
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <CateringModeBadge mode={ev.catering_mode} />
                  <PaymentStatusBadge status={ev.payment_status} />
                  <CalendarIcon className="h-4 w-4 text-slate-400" />
                </div>
              </div>
            ))
          )}
        </div>
      )}
    </div>
  );
}
