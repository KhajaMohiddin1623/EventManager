import { useMemo, useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { format } from 'date-fns';
import { Banknote, Pencil, Plus, ReceiptText, Trash2, Wallet } from 'lucide-react';
import { SelfProfileModal } from '../../components/shared/SelfProfileModal';
import { fetchAllProfiles, fetchEvents } from '../../services/api';
import {
  fetchSalaryLedger,
  fetchStaffMembers,
  fetchStaffPayouts,
  fetchVadakamRequests,
} from '../../services/staffService';
import {
  createManagerCashAdvance,
  createManagerSpendLog,
  deleteManagerCashAdvance,
  deleteManagerSpendLog,
  fetchManagerCashAdvances,
  fetchManagerSpendLogs,
  SPEND_CATEGORIES,
} from '../../services/managerWalletService';
import { useAuth } from '../../contexts/AuthContext';
import { formatCurrency, formatDate } from '../../lib/formatters';
import { Card, CardContent, CardHeader } from '../../components/ui/Card';
import { Input, Select } from '../../components/ui/Input';
import { Button } from '../../components/ui/Button';
import { Badge } from '../../components/ui/Badge';
import { Modal } from '../../components/ui/Modal';
import { useToast } from '../../components/ui/Toast';

export function ManagerWalletPage() {
  const queryClient = useQueryClient();
  const { profile, settings, isOwner } = useAuth();
  const { pushToast } = useToast();

  const symbol = settings?.currency_symbol ?? '₹';
  const code = settings?.currency_code ?? 'INR';
  const todayStr = format(new Date(), 'yyyy-MM-dd');

  const [selectedManagerFilter, setSelectedManagerFilter] = useState<string>('all');
  const [editProfileOpen, setEditProfileOpen] = useState(false);

  // Manager spend form
  const [spendAmount, setSpendAmount] = useState<string>('');
  const [spendWhere, setSpendWhere] = useState('');
  const [spendCategory, setSpendCategory] = useState<string>(SPEND_CATEGORIES[0]);
  const [spendDate, setSpendDate] = useState(todayStr);
  const [spendEventId, setSpendEventId] = useState('');
  const [spendNotes, setSpendNotes] = useState('');
  const [savingSpend, setSavingSpend] = useState(false);

  // Owner give-cash modal
  const [cashModalOpen, setCashModalOpen] = useState(false);
  const [cashManagerId, setCashManagerId] = useState('');
  const [cashAmount, setCashAmount] = useState<string>('');
  const [cashDate, setCashDate] = useState(todayStr);
  const [cashNotes, setCashNotes] = useState('');
  const [savingCash, setSavingCash] = useState(false);

  const { data: profiles = [] } = useQuery({
    queryKey: ['profiles'],
    queryFn: fetchAllProfiles,
    enabled: isOwner,
  });
  const { data: events = [] } = useQuery({
    queryKey: ['events'],
    queryFn: () => fetchEvents(),
  });
  const { data: advances = [] } = useQuery({
    queryKey: ['manager_cash_advances'],
    queryFn: fetchManagerCashAdvances,
  });
  const { data: spendLogs = [] } = useQuery({
    queryKey: ['manager_spend_logs'],
    queryFn: fetchManagerSpendLogs,
  });

  // Personal salary wallet lookup (links Manager profile to staff_members record if present)
  const { data: staffMembers = [] } = useQuery({
    queryKey: ['staff_members'],
    queryFn: fetchStaffMembers,
    enabled: !isOwner,
  });
  const { data: salaryLedger = [] } = useQuery({
    queryKey: ['salary_ledger'],
    queryFn: fetchSalaryLedger,
    enabled: !isOwner,
  });
  const { data: vadakam = [] } = useQuery({
    queryKey: ['vadakam_requests'],
    queryFn: fetchVadakamRequests,
    enabled: !isOwner,
  });
  const { data: payouts = [] } = useQuery({
    queryKey: ['staff_payouts'],
    queryFn: fetchStaffPayouts,
    enabled: !isOwner,
  });

  const managers = useMemo(
    () => profiles.filter((p) => p.role === 'manager' && p.is_active),
    [profiles]
  );

  const myStaffRecord = useMemo(() => {
    if (isOwner || !profile) return null;
    const byUid = staffMembers.find((s) => s.user_id && s.user_id === profile.id);
    if (byUid) return byUid;
    const email = profile.email.trim().toLowerCase();
    const byEmail = staffMembers.find((s) => s.email && s.email.trim().toLowerCase() === email);
    if (byEmail) return byEmail;
    if (profile.phone) {
      const digits = profile.phone.replace(/\D/g, '');
      if (digits.length >= 7) {
        return staffMembers.find((s) => s.phone.replace(/\D/g, '') === digits) ?? null;
      }
    }
    return null;
  }, [isOwner, profile, staffMembers]);

  const mySalarySummary = useMemo(() => {
    if (!myStaffRecord) return null;
    const earned = salaryLedger
      .filter((l) => l.staff_id === myStaffRecord.id)
      .reduce((sum, l) => sum + Number(l.amount), 0);
    const approvedVadakam = vadakam
      .filter((v) => v.staff_id === myStaffRecord.id && v.status === 'approved')
      .reduce((sum, v) => sum + Number(v.amount), 0);
    const paidGross = payouts
      .filter((p) => p.staff_id === myStaffRecord.id)
      .reduce((sum, p) => sum + Number(p.gross_earnings_paid), 0);
    return {
      dailyRate: myStaffRecord.daily_rate,
      earned,
      approvedVadakam,
      paidGross,
      balanceDue: earned - paidGross - approvedVadakam,
    };
  }, [myStaffRecord, salaryLedger, vadakam, payouts]);

  // Cash-in-hand summaries
  const myAdvances = useMemo(
    () => (isOwner ? advances : advances.filter((a) => a.manager_id === profile?.id)),
    [isOwner, advances, profile]
  );
  const mySpendLogs = useMemo(
    () => (isOwner ? spendLogs : spendLogs.filter((s) => s.manager_id === profile?.id)),
    [isOwner, spendLogs, profile]
  );

  const managerBalances = useMemo(() => {
    return managers.map((m) => {
      const given = advances
        .filter((a) => a.manager_id === m.id)
        .reduce((sum, a) => sum + Number(a.amount), 0);
      const spent = spendLogs
        .filter((s) => s.manager_id === m.id)
        .reduce((sum, s) => sum + Number(s.amount), 0);
      return { manager: m, given, spent, remaining: given - spent };
    });
  }, [managers, advances, spendLogs]);

  const totalGiven = myAdvances
    .filter((a) => !isOwner || selectedManagerFilter === 'all' || a.manager_id === selectedManagerFilter)
    .reduce((sum, a) => sum + Number(a.amount), 0);
  const totalSpent = mySpendLogs
    .filter((s) => !isOwner || selectedManagerFilter === 'all' || s.manager_id === selectedManagerFilter)
    .reduce((sum, s) => sum + Number(s.amount), 0);
  const remainingCash = totalGiven - totalSpent;

  const visibleAdvances =
    isOwner && selectedManagerFilter !== 'all'
      ? myAdvances.filter((a) => a.manager_id === selectedManagerFilter)
      : myAdvances;
  const visibleSpendLogs =
    isOwner && selectedManagerFilter !== 'all'
      ? mySpendLogs.filter((s) => s.manager_id === selectedManagerFilter)
      : mySpendLogs;

  const handleLogSpend = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!profile) return;
    const amt = Number(spendAmount);
    if (!amt || amt <= 0 || !spendWhere.trim()) return;
    setSavingSpend(true);
    try {
      await createManagerSpendLog({
        manager_id: profile.id,
        event_id: spendEventId || null,
        amount: amt,
        spent_date: spendDate,
        category: spendCategory,
        where_spent: spendWhere,
        notes: spendNotes,
      });
      await queryClient.invalidateQueries({ queryKey: ['manager_spend_logs'] });
      setSpendAmount('');
      setSpendWhere('');
      setSpendNotes('');
      setSpendEventId('');
      pushToast({ kind: 'success', title: 'Expense recorded & deducted from your cash balance' });
    } catch (err) {
      pushToast({
        kind: 'error',
        title: 'Could not save expense',
        description:
          err instanceof Error
            ? err.message
            : 'Run migration 0017_manager_cash_wallet.sql in Supabase first.',
      });
    } finally {
      setSavingSpend(false);
    }
  };

  const handleGiveCash = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!profile) return;
    const targetId = cashManagerId || managers[0]?.id;
    const amt = Number(cashAmount);
    if (!targetId || !amt || amt <= 0) return;
    setSavingCash(true);
    try {
      await createManagerCashAdvance({
        manager_id: targetId,
        amount: amt,
        given_date: cashDate,
        notes: cashNotes,
        given_by: profile.id,
      });
      await queryClient.invalidateQueries({ queryKey: ['manager_cash_advances'] });
      setCashModalOpen(false);
      setCashAmount('');
      setCashNotes('');
      pushToast({ kind: 'success', title: 'Cash advance added to manager balance' });
    } catch (err) {
      pushToast({
        kind: 'error',
        title: 'Could not add cash advance',
        description:
          err instanceof Error
            ? err.message
            : 'Run migration 0017_manager_cash_wallet.sql in Supabase first.',
      });
    } finally {
      setSavingCash(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="font-editorial text-2xl font-bold">
            {isOwner ? 'Manager Cash & Spend Tracker' : 'My Salary, Cash & Spend'}
          </h2>
          <p className="text-xs text-[var(--text-muted)]">
            {isOwner
              ? 'Give cash advances to managers and monitor every rupee they spend.'
              : 'Your personal salary dashboard, cash-in-hand balance, and daily spend log.'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {!isOwner && (
            <Button
              size="sm"
              variant="outline"
              icon={<Pencil className="h-3.5 w-3.5" />}
              onClick={() => setEditProfileOpen(true)}
            >
              Edit Profile &amp; Password
            </Button>
          )}
          {isOwner && (
            <>
              <select
                value={selectedManagerFilter}
                onChange={(e) => setSelectedManagerFilter(e.target.value)}
                className="h-9 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 text-xs font-medium"
              >
                <option value="all">All Managers</option>
                {managers.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.full_name}
                  </option>
                ))}
              </select>
              <Button
                size="sm"
                icon={<Plus className="h-4 w-4" />}
                onClick={() => {
                  setCashManagerId(managers[0]?.id ?? '');
                  setCashModalOpen(true);
                }}
              >
                Give Cash to Manager
              </Button>
            </>
          )}
        </div>
      </div>

      {/* Manager Personal Salary Dashboard */}
      {!isOwner && (
        <Card>
          <CardHeader
            title="My Salary Dashboard"
            subtitle={
              mySalarySummary
                ? `Daily rate: ${formatCurrency(mySalarySummary.dailyRate, symbol, code)}`
                : 'Personal salary details linked from the Staff Directory.'
            }
          />
          <CardContent>
            {!mySalarySummary ? (
              <p className="text-xs text-[var(--text-muted)]">
                Your salary profile isn&apos;t linked yet. Ask the Owner to match your email ({profile?.email}) or phone in the Staff Directory to track monthly earnings &amp; Vadakam here.
              </p>
            ) : (
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                <div className="rounded-xl bg-[var(--bg-subtle)]/50 p-3.5">
                  <p className="text-[11px] text-[var(--text-muted)]">Salary Balance Due</p>
                  <p className="mt-1 font-mono-num text-lg font-bold text-emerald-700 dark:text-emerald-400">
                    {formatCurrency(mySalarySummary.balanceDue, symbol, code)}
                  </p>
                </div>
                <div className="rounded-xl bg-[var(--bg-subtle)]/50 p-3.5">
                  <p className="text-[11px] text-[var(--text-muted)]">Total Earned</p>
                  <p className="mt-1 font-mono-num text-lg font-bold">
                    {formatCurrency(mySalarySummary.earned, symbol, code)}
                  </p>
                </div>
                <div className="rounded-xl bg-[var(--bg-subtle)]/50 p-3.5">
                  <p className="text-[11px] text-[var(--text-muted)]">Vadakam Advances</p>
                  <p className="mt-1 font-mono-num text-lg font-bold text-amber-700 dark:text-amber-400">
                    {formatCurrency(mySalarySummary.approvedVadakam, symbol, code)}
                  </p>
                </div>
                <div className="rounded-xl bg-[var(--bg-subtle)]/50 p-3.5">
                  <p className="text-[11px] text-[var(--text-muted)]">Paid Out</p>
                  <p className="mt-1 font-mono-num text-lg font-bold">
                    {formatCurrency(mySalarySummary.paidGross, symbol, code)}
                  </p>
                </div>
              </div>
            )}
          </CardContent>
        </Card>
      )}

      {/* Owner Per-Manager Cash Balance Strip */}
      {isOwner && managerBalances.length > 0 && (
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {managerBalances.map(({ manager, given, spent, remaining }) => (
            <Card key={manager.id}>
              <CardContent className="p-4 space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <p className="font-semibold text-sm truncate">{manager.full_name}</p>
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => {
                      setCashManagerId(manager.id);
                      setCashModalOpen(true);
                    }}
                  >
                    + Give Cash
                  </Button>
                </div>
                <div className="grid grid-cols-3 gap-2 text-xs pt-1">
                  <div>
                    <p className="text-[10px] text-[var(--text-muted)]">Given</p>
                    <p className="font-mono-num font-semibold">{formatCurrency(given, symbol, code)}</p>
                  </div>
                  <div>
                    <p className="text-[10px] text-[var(--text-muted)]">Spent</p>
                    <p className="font-mono-num font-semibold text-rose-600">
                      {formatCurrency(spent, symbol, code)}
                    </p>
                  </div>
                  <div>
                    <p className="text-[10px] text-[var(--text-muted)]">Remaining</p>
                    <p
                      className={`font-mono-num font-bold ${
                        remaining >= 0 ? 'text-emerald-700 dark:text-emerald-400' : 'text-rose-600'
                      }`}
                    >
                      {formatCurrency(remaining, symbol, code)}
                    </p>
                  </div>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      {/* Cash-in-Hand KPI Cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <Card>
          <CardContent className="flex items-center justify-between">
            <div>
              <p className="text-xs text-[var(--text-muted)]">
                {isOwner ? 'Total Cash Given' : 'Cash Received From Owner'}
              </p>
              <p className="mt-1 font-mono-num text-2xl font-bold">
                {formatCurrency(totalGiven, symbol, code)}
              </p>
            </div>
            <div className="rounded-xl bg-[var(--bg-subtle)] p-2.5 text-amber-700 dark:text-amber-400">
              <Banknote className="h-5 w-5" />
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="flex items-center justify-between">
            <div>
              <p className="text-xs text-[var(--text-muted)]">Total Spent Logged</p>
              <p className="mt-1 font-mono-num text-2xl font-bold text-rose-600">
                {formatCurrency(totalSpent, symbol, code)}
              </p>
            </div>
            <div className="rounded-xl bg-[var(--bg-subtle)] p-2.5 text-rose-600">
              <ReceiptText className="h-5 w-5" />
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="flex items-center justify-between">
            <div>
              <p className="text-xs text-[var(--text-muted)]">
                {isOwner ? 'Cash Remaining With Managers' : 'Remaining Cash With Me'}
              </p>
              <p
                className={`mt-1 font-mono-num text-2xl font-bold ${
                  remainingCash >= 0 ? 'text-emerald-700 dark:text-emerald-400' : 'text-rose-600'
                }`}
              >
                {formatCurrency(remainingCash, symbol, code)}
              </p>
            </div>
            <div className="rounded-xl bg-[var(--bg-subtle)] p-2.5 text-emerald-700 dark:text-emerald-400">
              <Wallet className="h-5 w-5" />
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Log Where Money Was Spent (Manager) */}
      {!isOwner && (
        <Card>
          <CardHeader
            title="Write Where You Spent Money"
            subtitle="Every entry automatically subtracts from your cash-in-hand balance so both you and the Owner stay updated."
          />
          <CardContent>
            <form onSubmit={(e) => void handleLogSpend(e)} className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
              <Input
                label="Where / What Spent On"
                required
                placeholder="e.g., Bought 15kg onions at Begum Bazar"
                value={spendWhere}
                onChange={(e) => setSpendWhere(e.target.value)}
              />
              <Input
                label={`Amount Spent (${symbol})`}
                type="number"
                min={1}
                step="0.01"
                required
                placeholder="e.g., 1200"
                value={spendAmount}
                onChange={(e) => setSpendAmount(e.target.value)}
              />
              <Select
                label="Category"
                value={spendCategory}
                onChange={(e) => setSpendCategory(e.target.value)}
              >
                {SPEND_CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </Select>
              <Input
                label="Date"
                type="date"
                required
                value={spendDate}
                onChange={(e) => setSpendDate(e.target.value)}
              />
              <Select
                label="Event (Optional)"
                value={spendEventId}
                onChange={(e) => setSpendEventId(e.target.value)}
              >
                <option value="">General / No specific event</option>
                {events.map((ev) => (
                  <option key={ev.id} value={ev.id}>
                    {ev.booking_ref} · {ev.title}
                  </option>
                ))}
              </Select>
              <Input
                label="Notes / Bill Ref (Optional)"
                placeholder="Shop name or note"
                value={spendNotes}
                onChange={(e) => setSpendNotes(e.target.value)}
              />
              <div className="sm:col-span-2 lg:col-span-3 flex justify-end pt-1">
                <Button type="submit" loading={savingSpend} icon={<Plus className="h-4 w-4" />}>
                  Add Spend Entry
                </Button>
              </div>
            </form>
          </CardContent>
        </Card>
      )}

      {/* Spend Log & Cash Received History */}
      <div className="grid grid-cols-1 gap-6 xl:grid-cols-12">
        <Card className="xl:col-span-8">
          <CardHeader title={`Spend Log (${visibleSpendLogs.length})`} />
          <CardContent className="p-0 overflow-x-auto">
            {visibleSpendLogs.length === 0 ? (
              <p className="p-8 text-center text-xs text-[var(--text-muted)]">
                No spend entries recorded yet.
              </p>
            ) : (
              <table className="w-full text-left text-xs">
                <thead className="border-b border-[var(--border-subtle)] bg-[var(--bg-subtle)]/50 uppercase text-[10px] text-[var(--text-muted)]">
                  <tr>
                    <th className="px-4 py-2.5">Date</th>
                    {isOwner && <th className="px-4 py-2.5">Manager</th>}
                    <th className="px-4 py-2.5">Where Spent</th>
                    <th className="px-4 py-2.5">Category</th>
                    <th className="px-4 py-2.5 text-right">Amount</th>
                    <th className="px-3 py-2.5 text-right" />
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--border-subtle)]">
                  {visibleSpendLogs.map((s) => (
                    <tr key={s.id}>
                      <td className="px-4 py-2.5 whitespace-nowrap">{formatDate(s.spent_date)}</td>
                      {isOwner && (
                        <td className="px-4 py-2.5 font-medium">
                          {s.manager?.full_name || 'Manager'}
                        </td>
                      )}
                      <td className="px-4 py-2.5">
                        <p className="font-semibold text-[var(--text-primary)]">{s.where_spent}</p>
                        {(s.event || s.notes) && (
                          <p className="text-[10px] text-[var(--text-muted)]">
                            {s.event ? `${s.event.booking_ref} · ` : ''}
                            {s.notes ?? ''}
                          </p>
                        )}
                      </td>
                      <td className="px-4 py-2.5">
                        <Badge tone="neutral">{s.category}</Badge>
                      </td>
                      <td className="px-4 py-2.5 text-right font-mono-num font-bold text-rose-600">
                        -{formatCurrency(s.amount, symbol, code)}
                      </td>
                      <td className="px-3 py-2.5 text-right">
                        <button
                          type="button"
                          onClick={() =>
                            void deleteManagerSpendLog(s.id).then(() =>
                              queryClient.invalidateQueries({ queryKey: ['manager_spend_logs'] })
                            )
                          }
                          className="text-slate-400 hover:text-rose-600 cursor-pointer"
                          title="Delete entry"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </CardContent>
        </Card>

        <Card className="xl:col-span-4">
          <CardHeader title="Cash Received History" />
          <CardContent className="p-0 overflow-x-auto">
            {visibleAdvances.length === 0 ? (
              <p className="p-8 text-center text-xs text-[var(--text-muted)]">
                No cash advances given yet.
              </p>
            ) : (
              <table className="w-full text-left text-xs">
                <thead className="border-b border-[var(--border-subtle)] bg-[var(--bg-subtle)]/50 uppercase text-[10px] text-[var(--text-muted)]">
                  <tr>
                    <th className="px-4 py-2.5">Date</th>
                    {isOwner && <th className="px-4 py-2.5">Manager</th>}
                    <th className="px-4 py-2.5 text-right">Amount</th>
                    {isOwner && <th className="px-2 py-2.5" />}
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--border-subtle)]">
                  {visibleAdvances.map((a) => (
                    <tr key={a.id}>
                      <td className="px-4 py-2.5">
                        <p className="whitespace-nowrap">{formatDate(a.given_date)}</p>
                        {a.notes && (
                          <p className="text-[10px] text-[var(--text-muted)]">{a.notes}</p>
                        )}
                      </td>
                      {isOwner && (
                        <td className="px-4 py-2.5 font-medium">
                          {a.manager?.full_name || 'Manager'}
                        </td>
                      )}
                      <td className="px-4 py-2.5 text-right font-mono-num font-bold text-emerald-700 dark:text-emerald-400">
                        +{formatCurrency(a.amount, symbol, code)}
                      </td>
                      {isOwner && (
                        <td className="px-2 py-2.5 text-right">
                          <button
                            type="button"
                            onClick={() =>
                              void deleteManagerCashAdvance(a.id).then(() =>
                                queryClient.invalidateQueries({
                                  queryKey: ['manager_cash_advances'],
                                })
                              )
                            }
                            className="text-slate-400 hover:text-rose-600 cursor-pointer"
                            title="Remove advance"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </td>
                      )}
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Owner Give Cash Modal */}
      <Modal
        open={cashModalOpen}
        onClose={() => setCashModalOpen(false)}
        title="Give Cash Advance to Manager"
        subtitle="Adds to the manager's cash-in-hand balance so they can log every rupee spent."
      >
        <form onSubmit={(e) => void handleGiveCash(e)} className="space-y-4">
          <Select
            label="Manager"
            required
            value={cashManagerId}
            onChange={(e) => setCashManagerId(e.target.value)}
          >
            {managers.map((m) => (
              <option key={m.id} value={m.id}>
                {m.full_name} ({m.email})
              </option>
            ))}
          </Select>
          <div className="grid grid-cols-2 gap-3">
            <Input
              label={`Amount (${symbol})`}
              type="number"
              min={1}
              step="0.01"
              required
              value={cashAmount}
              onChange={(e) => setCashAmount(e.target.value)}
            />
            <Input
              label="Date Given"
              type="date"
              required
              value={cashDate}
              onChange={(e) => setCashDate(e.target.value)}
            />
          </div>
          <Input
            label="Notes (Optional)"
            placeholder="e.g., Cash for weekend wedding market"
            value={cashNotes}
            onChange={(e) => setCashNotes(e.target.value)}
          />
          <div className="flex justify-end gap-2">
            <Button variant="ghost" onClick={() => setCashModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" loading={savingCash}>
              Add Cash Advance
            </Button>
          </div>
        </form>
      </Modal>

      <SelfProfileModal
        open={editProfileOpen}
        onClose={() => setEditProfileOpen(false)}
        staffRecord={myStaffRecord}
      />
    </div>
  );
}
