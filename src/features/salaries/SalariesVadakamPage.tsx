import { useEffect, useMemo, useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Check, Plus, RefreshCw, WalletCards, X } from 'lucide-react';
import {
  createVadakamRequest,
  creditDueStaffSalaries,
  decideVadakamRequest,
  fetchSalaryLedger,
  fetchStaffMembers,
  fetchStaffPayouts,
  fetchVadakamRequests,
  recordStaffPayout,
} from '../../services/staffService';
import { fetchEvents } from '../../services/api';
import { useAuth } from '../../contexts/AuthContext';
import { formatCurrency, formatDate, getErrorMessage, getTodayDateStr } from '../../lib/formatters';
import { Card, CardContent, CardHeader } from '../../components/ui/Card';
import { Input, Select } from '../../components/ui/Input';
import { Button } from '../../components/ui/Button';
import { Badge } from '../../components/ui/Badge';
import { Modal } from '../../components/ui/Modal';
import { useToast } from '../../components/ui/Toast';

export function SalariesVadakamPage() {
  const queryClient = useQueryClient();
  const { profile, settings, hasPermission } = useAuth();
  const { pushToast } = useToast();

  const canApproveVadakam = hasPermission('can_approve_vadakam');
  const canManageSalaries = hasPermission('can_manage_salary_rules');
  const canManageStaff = hasPermission('can_manage_staff');
  const symbol = settings?.currency_symbol ?? '₹';
  const code = settings?.currency_code ?? 'INR';

  const [tab, setTab] = useState<'balances' | 'ledger' | 'vadakam'>('balances');
  const [vadakamOpen, setVadakamOpen] = useState(false);
  const [payoutOpen, setPayoutOpen] = useState(false);
  const [syncing, setSyncing] = useState(false);

  // Vadakam form
  const [vStaffId, setVStaffId] = useState('');
  const [vEventId, setVEventId] = useState('');
  const [vAmount, setVAmount] = useState(500);
  const [vReason, setVReason] = useState('');

  // Payout form
  const [pStaffId, setPStaffId] = useState('');
  const [pGross, setPGross] = useState(0);
  const [pVadakamDeducted, setPVadakamDeducted] = useState(0);
  const [pMethod, setPMethod] = useState('cash');

  const { data: staff = [] } = useQuery({
    queryKey: ['staff_members'],
    queryFn: fetchStaffMembers,
  });
  const { data: ledger = [] } = useQuery({
    queryKey: ['salary_ledger'],
    queryFn: fetchSalaryLedger,
  });
  const { data: vadakam = [] } = useQuery({
    queryKey: ['vadakam_requests'],
    queryFn: fetchVadakamRequests,
  });
  const { data: payouts = [] } = useQuery({
    queryKey: ['staff_payouts'],
    queryFn: fetchStaffPayouts,
    enabled: hasPermission('can_view_financials') || canManageSalaries,
  });
  const { data: events = [] } = useQuery({
    queryKey: ['events'],
    queryFn: () => fetchEvents(),
  });

  const runAutoCredit = async (silent = false) => {
    setSyncing(true);
    try {
      const credited = await creditDueStaffSalaries();
      if (credited > 0) {
        await queryClient.invalidateQueries({ queryKey: ['salary_ledger'] });
      }
      if (!silent) {
        pushToast({
          kind: 'success',
          title: 'Salary ledger synchronized',
          description:
            credited > 0
              ? `Credited ${credited} completed post-event staff allocation(s).`
              : 'All past event allocations are already credited.',
        });
      }
    } catch (err) {
      if (!silent) {
        pushToast({
          kind: 'error',
          title: 'Auto-credit failed',
          description: getErrorMessage(err),
        });
      }
    } finally {
      setSyncing(false);
    }
  };

  useEffect(() => {
    void runAutoCredit(true);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const staffBalances = useMemo(() => {
    return staff.map((s) => {
      const earned = ledger
        .filter((l) => l.staff_id === s.id)
        .reduce((acc, l) => acc + Number(l.amount), 0);
      const approvedVadakam = vadakam
        .filter((v) => v.staff_id === s.id && v.status === 'approved')
        .reduce((acc, v) => acc + Number(v.amount), 0);
      const paidGross = payouts
        .filter((p) => p.staff_id === s.id)
        .reduce((acc, p) => acc + Number(p.gross_earnings_paid), 0);
      const netDue = earned - paidGross - approvedVadakam;
      return { staff: s, earned, approvedVadakam, paidGross, netDue };
    });
  }, [staff, ledger, vadakam, payouts]);

  const handleRequestVadakam = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!profile) return;
    try {
      await createVadakamRequest({
        staff_id: vStaffId || staff[0]?.id,
        event_id: vEventId || null,
        amount: vAmount,
        request_date: getTodayDateStr(),
        reason: vReason,
        created_by: profile.id,
      });
      await queryClient.invalidateQueries({ queryKey: ['vadakam_requests'] });
      setVadakamOpen(false);
      setVReason('');
      pushToast({ kind: 'success', title: 'Vadakam advance request submitted' });
    } catch (err) {
      pushToast({
        kind: 'error',
        title: 'Request failed',
        description: getErrorMessage(err),
      });
    }
  };

  const handleDecideVadakam = async (id: string, decision: 'approved' | 'rejected') => {
    try {
      await decideVadakamRequest(id, decision);
      await queryClient.invalidateQueries({ queryKey: ['vadakam_requests'] });
      pushToast({ kind: 'success', title: `Vadakam ${decision}` });
    } catch (err) {
      pushToast({
        kind: 'error',
        title: 'Decision failed',
        description: getErrorMessage(err),
      });
    }
  };

  const handleRecordPayout = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!profile) return;
    try {
      await recordStaffPayout({
        staff_id: pStaffId || staff[0]?.id,
        payout_date: getTodayDateStr(),
        gross_earnings_paid: pGross,
        vadakam_deducted: pVadakamDeducted,
        payment_method: pMethod,
        created_by: profile.id,
      });
      await queryClient.invalidateQueries({ queryKey: ['staff_payouts'] });
      setPayoutOpen(false);
      pushToast({ kind: 'success', title: 'Staff payout recorded' });
    } catch (err) {
      pushToast({
        kind: 'error',
        title: 'Payout failed',
        description: getErrorMessage(err),
      });
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="inline-flex rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-1 text-xs">
          {(
            [
              { id: 'balances', label: 'Staff Balances' },
              { id: 'ledger', label: 'Automatic Salary Ledger' },
              { id: 'vadakam', label: 'Vadakam Advances' },
            ] as const
          ).map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setTab(t.id)}
              className={`rounded-lg px-3 py-1.5 font-medium cursor-pointer ${
                tab === t.id ? 'bg-amber-700 text-white' : 'text-slate-600 dark:text-slate-300'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap gap-2">
          <Button
            variant="outline"
            size="sm"
            loading={syncing}
            icon={<RefreshCw className="h-3.5 w-3.5" />}
            onClick={() => void runAutoCredit(false)}
          >
            Credit Due Post-Event Salaries
          </Button>
          {canManageStaff && (
            <Button
              variant="outline"
              size="sm"
              icon={<Plus className="h-3.5 w-3.5" />}
              onClick={() => {
                setVStaffId(staff[0]?.id ?? '');
                setVadakamOpen(true);
              }}
            >
              Request Vadakam
            </Button>
          )}
          {canManageSalaries && (
            <Button
              size="sm"
              icon={<WalletCards className="h-3.5 w-3.5" />}
              onClick={() => {
                setPStaffId(staff[0]?.id ?? '');
                setPayoutOpen(true);
              }}
            >
              Record Payout
            </Button>
          )}
        </div>
      </div>

      {tab === 'balances' && (
        <Card>
          <CardHeader
            title="Staff Salary & Vadakam Summary"
            subtitle="Earnings are automatically credited only after the event date passes."
          />
          <CardContent className="p-0 overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-slate-100 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/40 text-xs uppercase text-slate-500">
                <tr>
                  <th className="px-5 py-3">Staff Member</th>
                  <th className="px-5 py-3 text-right">Credited Earnings</th>
                  <th className="px-5 py-3 text-right">Approved Vadakam</th>
                  <th className="px-5 py-3 text-right">Settled Payouts</th>
                  <th className="px-5 py-3 text-right">Net Payable</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {staffBalances.map((row) => (
                  <tr key={row.staff.id}>
                    <td className="px-5 py-3">
                      <p className="font-semibold">{row.staff.full_name}</p>
                      <p className="text-xs text-slate-500">{row.staff.primary_role}</p>
                    </td>
                    <td className="px-5 py-3 text-right font-mono-num text-xs">
                      {formatCurrency(row.earned, symbol, code)}
                    </td>
                    <td className="px-5 py-3 text-right font-mono-num text-xs text-amber-700 dark:text-amber-400">
                      {formatCurrency(row.approvedVadakam, symbol, code)}
                    </td>
                    <td className="px-5 py-3 text-right font-mono-num text-xs">
                      {formatCurrency(row.paidGross, symbol, code)}
                    </td>
                    <td className="px-5 py-3 text-right font-mono-num text-xs font-bold">
                      {formatCurrency(row.netDue, symbol, code)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </CardContent>
        </Card>
      )}

      {tab === 'ledger' && (
        <Card>
          <CardContent className="p-0 overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-slate-100 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/40 text-xs uppercase text-slate-500">
                <tr>
                  <th className="px-5 py-3">Date</th>
                  <th className="px-5 py-3">Staff</th>
                  <th className="px-5 py-3">Event</th>
                  <th className="px-5 py-3">Calculation Breakdown</th>
                  <th className="px-5 py-3 text-right">Amount</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {ledger.map((l) => (
                  <tr key={l.id}>
                    <td className="px-5 py-3 text-xs">{formatDate(l.earned_date)}</td>
                    <td className="px-5 py-3 font-medium">{l.staff?.full_name}</td>
                    <td className="px-5 py-3 text-xs">{l.event?.booking_ref ?? '—'}</td>
                    <td className="px-5 py-3 text-xs text-slate-500">{l.calculation_notes}</td>
                    <td className="px-5 py-3 text-right font-mono-num text-xs font-semibold">
                      {formatCurrency(l.amount, symbol, code)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </CardContent>
        </Card>
      )}

      {tab === 'vadakam' && (
        <Card>
          <CardContent className="p-0 overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-slate-100 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/40 text-xs uppercase text-slate-500">
                <tr>
                  <th className="px-5 py-3">Date</th>
                  <th className="px-5 py-3">Staff</th>
                  <th className="px-5 py-3">Reason</th>
                  <th className="px-5 py-3 text-right">Amount</th>
                  <th className="px-5 py-3">Status</th>
                  <th className="px-5 py-3 text-right">Approval</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {vadakam.map((v) => (
                  <tr key={v.id}>
                    <td className="px-5 py-3 text-xs">{formatDate(v.request_date)}</td>
                    <td className="px-5 py-3 font-medium">{v.staff?.full_name}</td>
                    <td className="px-5 py-3 text-xs">{v.reason}</td>
                    <td className="px-5 py-3 text-right font-mono-num text-xs font-semibold">
                      {formatCurrency(v.amount, symbol, code)}
                    </td>
                    <td className="px-5 py-3">
                      <Badge
                        tone={
                          v.status === 'approved'
                            ? 'emerald'
                            : v.status === 'rejected'
                              ? 'rose'
                              : v.status === 'settled'
                                ? 'blue'
                                : 'amber'
                        }
                      >
                        {v.status}
                      </Badge>
                    </td>
                    <td className="px-5 py-3 text-right">
                      {v.status === 'pending' && canApproveVadakam && (
                        <div className="inline-flex gap-1">
                          <Button
                            size="sm"
                            variant="outline"
                            icon={<Check className="h-3.5 w-3.5 text-emerald-600" />}
                            onClick={() => void handleDecideVadakam(v.id, 'approved')}
                          >
                            Approve
                          </Button>
                          <Button
                            size="sm"
                            variant="ghost"
                            icon={<X className="h-3.5 w-3.5 text-rose-600" />}
                            onClick={() => void handleDecideVadakam(v.id, 'rejected')}
                          >
                            Reject
                          </Button>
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

      <Modal open={vadakamOpen} onClose={() => setVadakamOpen(false)} title="Request Vadakam Advance">
        <form onSubmit={(e) => void handleRequestVadakam(e)} className="space-y-4">
          <Select label="Staff Member" value={vStaffId} onChange={(e) => setVStaffId(e.target.value)}>
            {staff.map((s) => (
              <option key={s.id} value={s.id}>
                {s.full_name} ({s.primary_role})
              </option>
            ))}
          </Select>
          <Select label="Related Event (Optional)" value={vEventId} onChange={(e) => setVEventId(e.target.value)}>
            <option value="">General Advance</option>
            {events.map((ev) => (
              <option key={ev.id} value={ev.id}>
                {ev.booking_ref} · {ev.title}
              </option>
            ))}
          </Select>
          <Input
            label="Advance Amount"
            type="number"
            min={1}
            required
            value={vAmount}
            onChange={(e) => setVAmount(Number(e.target.value))}
          />
          <Input
            label="Reason"
            required
            value={vReason}
            onChange={(e) => setVReason(e.target.value)}
          />
          <div className="flex justify-end gap-2">
            <Button variant="ghost" onClick={() => setVadakamOpen(false)}>
              Cancel
            </Button>
            <Button type="submit">Submit Request</Button>
          </div>
        </form>
      </Modal>

      <Modal open={payoutOpen} onClose={() => setPayoutOpen(false)} title="Record Staff Salary Payout">
        <form onSubmit={(e) => void handleRecordPayout(e)} className="space-y-4">
          <Select label="Staff Member" value={pStaffId} onChange={(e) => setPStaffId(e.target.value)}>
            {staff.map((s) => (
              <option key={s.id} value={s.id}>
                {s.full_name}
              </option>
            ))}
          </Select>
          <Input
            label="Gross Earnings Settled"
            type="number"
            min={0}
            required
            value={pGross}
            onChange={(e) => setPGross(Number(e.target.value))}
          />
          <Input
            label="Vadakam Deducted"
            type="number"
            min={0}
            value={pVadakamDeducted}
            onChange={(e) => setPVadakamDeducted(Number(e.target.value))}
          />
          <Select label="Payment Method" value={pMethod} onChange={(e) => setPMethod(e.target.value)}>
            <option value="cash">Cash</option>
            <option value="upi">UPI</option>
            <option value="bank_transfer">Bank Transfer</option>
          </Select>
          <div className="flex justify-end gap-2">
            <Button variant="ghost" onClick={() => setPayoutOpen(false)}>
              Cancel
            </Button>
            <Button type="submit">Save Payout</Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
