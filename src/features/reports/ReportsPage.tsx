import { useMemo } from 'react';
import { useQuery } from '@tanstack/react-query';
import { fetchEvents } from '../../services/api';
import {
  fetchExpenses,
  fetchPartnerAssignments,
  fetchTransportBookings,
} from '../../services/operationsFinanceService';
import { fetchSalaryLedger } from '../../services/staffService';
import { useAuth } from '../../contexts/AuthContext';
import { formatCurrency } from '../../lib/formatters';
import { Card, CardContent, CardHeader } from '../../components/ui/Card';

export function ReportsPage() {
  const { settings } = useAuth();
  const symbol = settings?.currency_symbol ?? '₹';
  const code = settings?.currency_code ?? 'INR';

  const { data: events = [] } = useQuery({ queryKey: ['events'], queryFn: () => fetchEvents() });
  const { data: expenses = [] } = useQuery({ queryKey: ['expenses', 'all'], queryFn: () => fetchExpenses() });
  const { data: partners = [] } = useQuery({ queryKey: ['partner_assignments'], queryFn: () => fetchPartnerAssignments() });
  const { data: transport = [] } = useQuery({ queryKey: ['transport_bookings', 'all'], queryFn: () => fetchTransportBookings() });
  const { data: salaries = [] } = useQuery({ queryKey: ['salary_ledger'], queryFn: fetchSalaryLedger });

  const monthlyRevenue = useMemo(() => {
    const map = new Map<string, { booked: number; collected: number }>();
    for (const ev of events) {
      if (ev.booking_status === 'cancelled') continue;
      const month = ev.event_date.slice(0, 7);
      const cur = map.get(month) ?? { booked: 0, collected: 0 };
      cur.booked += Number(ev.net_selling_total);
      cur.collected += Number(ev.amount_collected);
      map.set(month, cur);
    }
    return Array.from(map.entries()).sort(([a], [b]) => a.localeCompare(b));
  }, [events]);

  const byEventType = useMemo(() => {
    const map = new Map<string, { count: number; revenue: number }>();
    for (const ev of events) {
      if (ev.booking_status === 'cancelled') continue;
      const cur = map.get(ev.event_type_name) ?? { count: 0, revenue: 0 };
      cur.count += 1;
      cur.revenue += Number(ev.net_selling_total);
      map.set(ev.event_type_name, cur);
    }
    return Array.from(map.entries());
  }, [events]);

  const profitTotals = useMemo(() => {
    const revenueBooked = events
      .filter((e) => e.booking_status !== 'cancelled')
      .reduce((acc, e) => acc + Number(e.net_selling_total), 0);
    const revenueCollected = events
      .filter((e) => e.booking_status !== 'cancelled')
      .reduce((acc, e) => acc + Number(e.amount_collected), 0);
    const partnerCost = partners
      .filter((p) => p.confirmation_status !== 'cancelled')
      .reduce((acc, p) => acc + Number(p.agreed_cost), 0);
    const transportCost = transport
      .filter((t) => t.status !== 'cancelled')
      .reduce((acc, t) => acc + Number(t.transport_cost), 0);
    const staffCost = salaries.reduce((acc, s) => acc + Number(s.amount), 0);
    const recordedExpenses = expenses.reduce((acc, ex) => acc + Number(ex.amount), 0);
    const totalCosts = partnerCost + transportCost + staffCost + recordedExpenses;

    return {
      revenueBooked,
      revenueCollected,
      partnerCost,
      transportCost,
      staffCost,
      recordedExpenses,
      totalCosts,
      netProfitBooked: revenueBooked - totalCosts,
    };
  }, [events, partners, transport, salaries, expenses]);

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Card>
          <CardContent className="p-4">
            <p className="text-xs text-slate-500">Total Booked Revenue</p>
            <p className="mt-1 font-mono-num text-xl font-bold">
              {formatCurrency(profitTotals.revenueBooked, symbol, code)}
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <p className="text-xs text-slate-500">Cash Collected</p>
            <p className="mt-1 font-mono-num text-xl font-bold text-emerald-700 dark:text-emerald-400">
              {formatCurrency(profitTotals.revenueCollected, symbol, code)}
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <p className="text-xs text-slate-500">Total Recorded Costs</p>
            <p className="mt-1 font-mono-num text-xl font-bold text-rose-600">
              {formatCurrency(profitTotals.totalCosts, symbol, code)}
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <p className="text-xs text-slate-500">Estimated Net Profit</p>
            <p className="mt-1 font-mono-num text-xl font-bold">
              {formatCurrency(profitTotals.netProfitBooked, symbol, code)}
            </p>
          </CardContent>
        </Card>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader title="Revenue by Month" subtitle="Booked value vs. collected receipts" />
          <CardContent className="overflow-x-auto">
            {monthlyRevenue.length === 0 ? (
              <p className="text-xs text-slate-500">No bookings recorded yet.</p>
            ) : (
              <table className="w-full text-left text-xs">
                <thead className="border-b border-slate-100 dark:border-slate-800 uppercase text-slate-500">
                  <tr>
                    <th className="py-2">Month</th>
                    <th className="py-2 text-right">Booked</th>
                    <th className="py-2 text-right">Collected</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {monthlyRevenue.map(([month, val]) => (
                    <tr key={month}>
                      <td className="py-2.5 font-mono-num font-semibold">{month}</td>
                      <td className="py-2.5 text-right font-mono-num">
                        {formatCurrency(val.booked, symbol, code)}
                      </td>
                      <td className="py-2.5 text-right font-mono-num text-emerald-700 dark:text-emerald-400">
                        {formatCurrency(val.collected, symbol, code)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader title="Revenue by Event Type & Cost Breakdown" />
          <CardContent className="space-y-4">
            <div className="space-y-1.5 text-xs">
              {byEventType.map(([type, val]) => (
                <div key={type} className="flex justify-between border-b border-slate-100 dark:border-slate-800 pb-1.5">
                  <span>
                    {type} ({val.count})
                  </span>
                  <span className="font-mono-num font-semibold">
                    {formatCurrency(val.revenue, symbol, code)}
                  </span>
                </div>
              ))}
            </div>
            <div className="rounded-xl bg-slate-50 dark:bg-slate-950/60 p-3 text-xs space-y-1">
              <p className="font-semibold text-slate-700 dark:text-slate-200">Internal Cost Breakdown</p>
              <div className="flex justify-between">
                <span>Partner Services</span>
                <span className="font-mono-num">{formatCurrency(profitTotals.partnerCost, symbol, code)}</span>
              </div>
              <div className="flex justify-between">
                <span>Staff Salaries Ledger</span>
                <span className="font-mono-num">{formatCurrency(profitTotals.staffCost, symbol, code)}</span>
              </div>
              <div className="flex justify-between">
                <span>Transport Bookings</span>
                <span className="font-mono-num">{formatCurrency(profitTotals.transportCost, symbol, code)}</span>
              </div>
              <div className="flex justify-between">
                <span>Direct &amp; Overhead Expenses</span>
                <span className="font-mono-num">{formatCurrency(profitTotals.recordedExpenses, symbol, code)}</span>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
