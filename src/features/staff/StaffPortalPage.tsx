import { useEffect, useMemo, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Calendar, CheckCircle2, Clock, MapPin, Pencil, Phone, User, Wallet } from 'lucide-react';
import {
  fetchSalaryLedger,
  fetchStaffAllocations,
  fetchStaffMembers,
  fetchStaffPayouts,
  fetchVadakamRequests,
  getStaffPhotoUrl,
} from '../../services/staffService';
import { useAuth } from '../../contexts/AuthContext';
import { formatCurrency, formatDate, formatTime, getErrorMessage } from '../../lib/formatters';
import { Card, CardContent, CardHeader } from '../../components/ui/Card';
import { Badge } from '../../components/ui/Badge';
import { Button } from '../../components/ui/Button';
import { SelfProfileModal } from '../../components/shared/SelfProfileModal';

export function StaffPortalPage() {
  const { profile, settings } = useAuth();
  const [editProfileOpen, setEditProfileOpen] = useState(false);
  const [photoUrl, setPhotoUrl] = useState<string | null>(null);
  const symbol = settings?.currency_symbol ?? '₹';
  const code = settings?.currency_code ?? 'INR';

  const {
    data: staffMembers = [],
    isLoading: loadingStaff,
    error: staffError,
  } = useQuery({
    queryKey: ['staff_members'],
    queryFn: fetchStaffMembers,
  });

  const myStaffRecord = useMemo(() => {
    if (!profile) return null;
    const byUserId = staffMembers.find((s) => s.user_id && s.user_id === profile.id);
    if (byUserId) return byUserId;
    const email = profile.email.trim().toLowerCase();
    const byEmail = staffMembers.find(
      (s) => s.email && s.email.trim().toLowerCase() === email
    );
    if (byEmail) return byEmail;
    if (profile.phone) {
      const myDigits = profile.phone.replace(/\D/g, '');
      if (myDigits.length >= 7) {
        return (
          staffMembers.find((s) => s.phone.replace(/\D/g, '') === myDigits) ?? null
        );
      }
    }
    return null;
  }, [staffMembers, profile]);

  const { data: allAllocations = [] } = useQuery({
    queryKey: ['staff_allocations', 'portal'],
    queryFn: () => fetchStaffAllocations(),
    enabled: Boolean(myStaffRecord),
  });

  const { data: allLedger = [] } = useQuery({
    queryKey: ['salary_ledger'],
    queryFn: fetchSalaryLedger,
    enabled: Boolean(myStaffRecord),
  });

  const { data: allVadakam = [] } = useQuery({
    queryKey: ['vadakam_requests'],
    queryFn: fetchVadakamRequests,
    enabled: Boolean(myStaffRecord),
  });

  const { data: allPayouts = [] } = useQuery({
    queryKey: ['staff_payouts'],
    queryFn: fetchStaffPayouts,
    enabled: Boolean(myStaffRecord),
  });

  const myData = useMemo(() => {
    if (!myStaffRecord) {
      return {
        allocations: [],
        ledger: [],
        vadakam: [],
        payouts: [],
        earned: 0,
        approvedVadakam: 0,
        paidGross: 0,
        walletBalance: 0,
      };
    }
    const allocations = allAllocations
      .filter((a) => a.staff_id === myStaffRecord.id)
      .sort((a, b) => b.allocation_date.localeCompare(a.allocation_date));
    const ledger = allLedger.filter((l) => l.staff_id === myStaffRecord.id);
    const vadakam = allVadakam.filter((v) => v.staff_id === myStaffRecord.id);
    const payouts = allPayouts.filter((p) => p.staff_id === myStaffRecord.id);

    const earned = ledger.reduce((acc, l) => acc + Number(l.amount), 0);
    const approvedVadakam = vadakam
      .filter((v) => v.status === 'approved')
      .reduce((acc, v) => acc + Number(v.amount), 0);
    const paidGross = payouts.reduce((acc, p) => acc + Number(p.gross_earnings_paid), 0);
    const walletBalance = earned - paidGross - approvedVadakam;

    return {
      allocations,
      ledger,
      vadakam,
      payouts,
      earned,
      approvedVadakam,
      paidGross,
      walletBalance,
    };
  }, [myStaffRecord, allAllocations, allLedger, allVadakam, allPayouts]);

  useEffect(() => {
    let active = true;
    if (myStaffRecord?.photo_path) {
      void getStaffPhotoUrl(myStaffRecord.photo_path).then((u) => {
        if (active) setPhotoUrl(u);
      });
    } else {
      setPhotoUrl(null);
    }
    return () => {
      active = false;
    };
  }, [myStaffRecord?.photo_path]);

  if (loadingStaff) {
    return (
      <div className="py-12 text-center text-sm text-[var(--text-muted)]">
        Loading your staff portal...
      </div>
    );
  }

  if (staffError) {
    return (
      <Card>
        <CardContent className="py-10 text-center space-y-2">
          <h2 className="font-editorial text-lg font-bold text-rose-700 dark:text-rose-400">
            Could Not Load Your Staff Profile
          </h2>
          <p className="mx-auto max-w-md text-xs text-[var(--text-muted)]">
            {getErrorMessage(staffError)}
          </p>
        </CardContent>
      </Card>
    );
  }

  if (!myStaffRecord) {
    return (
      <Card>
        <CardContent className="py-12 text-center space-y-2">
          <User className="mx-auto h-10 w-10 text-amber-700/60 dark:text-amber-400/60" />
          <h2 className="font-editorial text-lg font-bold">Profile Not Linked Yet</h2>
          <p className="mx-auto max-w-md text-xs text-[var(--text-muted)]">
            Your login ({profile?.email}) is active, but it hasn&apos;t been linked to a staff record yet. Ask the Owner to add your email ({profile?.email}) or phone number to your profile in the Staff Directory.
          </p>
        </CardContent>
      </Card>
    );
  }

  const upcomingAllocations = myData.allocations.filter((a) => a.status !== 'completed' && a.status !== 'cancelled');
  const completedAllocations = myData.allocations.filter((a) => a.status === 'completed');

  return (
    <div className="space-y-6">
      {/* Personal Profile Summary */}
      <Card>
        <CardContent className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3.5">
            {photoUrl ? (
              <img
                src={photoUrl}
                alt={myStaffRecord.full_name}
                className="h-12 w-12 rounded-2xl object-cover border border-[var(--border-subtle)] shadow-sm"
              />
            ) : (
              <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-gradient-to-br from-amber-600 to-rose-900 text-lg font-bold text-white shadow-sm">
                {myStaffRecord.full_name.slice(0, 1).toUpperCase()}
              </div>
            )}
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="font-editorial text-xl font-bold">{myStaffRecord.full_name}</h2>
                <Badge tone={myStaffRecord.is_active ? 'emerald' : 'rose'}>
                  {myStaffRecord.is_active ? 'Active' : 'Inactive'}
                </Badge>
              </div>
              <div className="mt-1 flex flex-wrap items-center gap-3 text-xs text-[var(--text-muted)]">
                <span>Role: <strong className="text-[var(--text-primary)]">{myStaffRecord.primary_role}</strong></span>
                <span className="inline-flex items-center gap-1">
                  <Phone className="h-3 w-3" /> {myStaffRecord.phone}
                </span>
                <span>Language: {myStaffRecord.language_preference}</span>
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <Button
              variant="outline"
              size="sm"
              icon={<Pencil className="h-3.5 w-3.5" />}
              onClick={() => setEditProfileOpen(true)}
            >
              Edit Profile &amp; Password
            </Button>
            <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-subtle)]/50 px-4 py-2.5 text-right">
              <p className="text-[10px] uppercase tracking-wider text-[var(--text-muted)]">Daily Rate</p>
              <p className="font-mono-num text-base font-bold text-amber-800 dark:text-amber-300">
                {formatCurrency(myStaffRecord.daily_rate, symbol, code)}
              </p>
              <p className="text-[10px] text-[var(--text-muted)]">
                {myStaffRecord.rate_mode.replace(/_/g, ' ')}
              </p>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Wallet KPI Cards */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Card>
          <CardContent className="p-4">
            <div className="flex items-center justify-between text-[11px] text-[var(--text-muted)]">
              <span>Wallet Balance Due</span>
              <Wallet className="h-4 w-4 text-emerald-600" />
            </div>
            <p
              className={`mt-1 font-mono-num text-xl font-bold ${
                myData.walletBalance >= 0
                  ? 'text-emerald-700 dark:text-emerald-400'
                  : 'text-rose-600'
              }`}
            >
              {formatCurrency(myData.walletBalance, symbol, code)}
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <p className="text-[11px] text-[var(--text-muted)]">Total Earned</p>
            <p className="mt-1 font-mono-num text-xl font-bold">
              {formatCurrency(myData.earned, symbol, code)}
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <p className="text-[11px] text-[var(--text-muted)]">Vadakam Advances</p>
            <p className="mt-1 font-mono-num text-xl font-bold text-amber-700 dark:text-amber-400">
              {formatCurrency(myData.approvedVadakam, symbol, code)}
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <p className="text-[11px] text-[var(--text-muted)]">Total Paid Out</p>
            <p className="mt-1 font-mono-num text-xl font-bold">
              {formatCurrency(myData.paidGross, symbol, code)}
            </p>
          </CardContent>
        </Card>
      </div>

      {/* My Event Allocations */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader
            title={`Upcoming Allocations (${upcomingAllocations.length})`}
            subtitle="Events assigned to you"
          />
          <CardContent className="space-y-2.5">
            {upcomingAllocations.length === 0 ? (
              <p className="py-6 text-center text-xs text-[var(--text-muted)]">
                No upcoming event allocations right now.
              </p>
            ) : (
              upcomingAllocations.map((alloc) => (
                <div
                  key={alloc.id}
                  className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-subtle)]/30 p-3 text-xs space-y-1.5"
                >
                  <div className="flex items-center justify-between gap-2">
                    <p className="font-semibold text-sm text-[var(--text-primary)]">
                      {alloc.event?.title || 'Event'}
                    </p>
                    <Badge tone="amber">
                      <Clock className="h-3 w-3" /> {alloc.status}
                    </Badge>
                  </div>
                  <div className="flex flex-wrap items-center gap-3 text-[var(--text-muted)]">
                    <span className="inline-flex items-center gap-1">
                      <Calendar className="h-3 w-3" /> {formatDate(alloc.allocation_date)}
                      {alloc.event?.start_time ? ` · ${formatTime(alloc.event.start_time)}` : ''}
                    </span>
                    {alloc.event?.venue_name && (
                      <span className="inline-flex items-center gap-1">
                        <MapPin className="h-3 w-3" /> {alloc.event.venue_name}
                      </span>
                    )}
                  </div>
                  <p className="text-[11px] text-[var(--text-secondary)]">
                    Role: <strong>{alloc.role_on_event}</strong> · Days: {alloc.days_worked}
                    {alloc.deksha_count > 0 ? ` · Deksha: ${alloc.deksha_count}` : ''}
                  </p>
                </div>
              ))
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader
            title={`Completed Events (${completedAllocations.length})`}
            subtitle="Ended events credited to your wallet"
          />
          <CardContent className="space-y-2.5">
            {completedAllocations.length === 0 ? (
              <p className="py-6 text-center text-xs text-[var(--text-muted)]">
                No completed events yet.
              </p>
            ) : (
              completedAllocations.map((alloc) => (
                <div
                  key={alloc.id}
                  className="rounded-xl border border-[var(--border-subtle)] p-3 text-xs flex items-center justify-between gap-3"
                >
                  <div className="min-w-0">
                    <p className="truncate font-semibold text-[var(--text-primary)]">
                      {alloc.event?.title || 'Event'}
                    </p>
                    <p className="text-[var(--text-muted)]">
                      {formatDate(alloc.allocation_date)} · {alloc.role_on_event}
                    </p>
                  </div>
                  <Badge tone="emerald">
                    <CheckCircle2 className="h-3 w-3" /> Completed
                  </Badge>
                </div>
              ))
            )}
          </CardContent>
        </Card>
      </div>

      {/* Salary Ledger & Vadakam History */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader title="Wallet Credits (Salary Ledger)" />
          <CardContent className="p-0 overflow-x-auto">
            {myData.ledger.length === 0 ? (
              <p className="p-6 text-center text-xs text-[var(--text-muted)]">
                No salary credits recorded yet. Amounts are automatically credited once an event date passes.
              </p>
            ) : (
              <table className="w-full text-left text-xs">
                <thead className="border-b border-[var(--border-subtle)] bg-[var(--bg-subtle)]/50 uppercase text-[10px] text-[var(--text-muted)]">
                  <tr>
                    <th className="px-4 py-2">Date</th>
                    <th className="px-4 py-2">Details</th>
                    <th className="px-4 py-2 text-right">Amount</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--border-subtle)]">
                  {myData.ledger.map((entry) => (
                    <tr key={entry.id}>
                      <td className="px-4 py-2.5 whitespace-nowrap">
                        {formatDate(entry.earned_date)}
                      </td>
                      <td className="px-4 py-2.5 text-[var(--text-muted)]">
                        {entry.calculation_notes || entry.entry_type.replace(/_/g, ' ')}
                      </td>
                      <td className="px-4 py-2.5 text-right font-mono-num font-bold text-emerald-700 dark:text-emerald-400">
                        +{formatCurrency(entry.amount, symbol, code)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader title="Vadakam Advances" />
          <CardContent className="p-0 overflow-x-auto">
            {myData.vadakam.length === 0 ? (
              <p className="p-6 text-center text-xs text-[var(--text-muted)]">
                No Vadakam advance requests.
              </p>
            ) : (
              <table className="w-full text-left text-xs">
                <thead className="border-b border-[var(--border-subtle)] bg-[var(--bg-subtle)]/50 uppercase text-[10px] text-[var(--text-muted)]">
                  <tr>
                    <th className="px-4 py-2">Date</th>
                    <th className="px-4 py-2">Reason</th>
                    <th className="px-4 py-2">Status</th>
                    <th className="px-4 py-2 text-right">Amount</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--border-subtle)]">
                  {myData.vadakam.map((v) => (
                    <tr key={v.id}>
                      <td className="px-4 py-2.5 whitespace-nowrap">
                        {formatDate(v.request_date)}
                      </td>
                      <td className="px-4 py-2.5 text-[var(--text-muted)]">{v.reason}</td>
                      <td className="px-4 py-2.5">
                        <Badge
                          tone={
                            v.status === 'approved'
                              ? 'emerald'
                              : v.status === 'rejected'
                                ? 'rose'
                                : 'amber'
                          }
                        >
                          {v.status}
                        </Badge>
                      </td>
                      <td className="px-4 py-2.5 text-right font-mono-num font-semibold">
                        {formatCurrency(v.amount, symbol, code)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </CardContent>
        </Card>
      </div>

      <SelfProfileModal
        open={editProfileOpen}
        onClose={() => setEditProfileOpen(false)}
        staffRecord={myStaffRecord}
      />
    </div>
  );
}
