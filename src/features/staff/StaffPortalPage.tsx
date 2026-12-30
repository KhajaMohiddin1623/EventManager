import { useEffect, useMemo, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import {
  Calendar,
  CheckCircle2,
  Clock,
  LayoutDashboard,
  LogOut,
  MapPin,
  Menu,
  Moon,
  Pencil,
  Phone,
  Receipt,
  Sun,
  User,
  Wallet,
  X,
} from 'lucide-react';
import {
  fetchSalaryLedger,
  fetchStaffAllocations,
  fetchStaffMembers,
  fetchStaffPayouts,
  fetchVadakamRequests,
  getStaffPhotoUrl,
} from '../../services/staffService';
import { useAuth } from '../../contexts/AuthContext';
import { useTheme } from '../../contexts/ThemeContext';
import { useLanguage } from '../../contexts/LanguageContext';
import { formatCurrency, formatDate, formatTime, getErrorMessage } from '../../lib/formatters';
import { Card, CardContent, CardHeader } from '../../components/ui/Card';
import { Badge } from '../../components/ui/Badge';
import { Button } from '../../components/ui/Button';
import { PortalSkeleton, TopFetchProgressBar } from '../../components/ui/Loading';
import { BrandLogo } from '../../components/shared/BrandLogo';
import { LanguageSwitcher } from '../../components/shared/LanguageSwitcher';
import { SelfProfileModal } from '../../components/shared/SelfProfileModal';

type StaffSection = 'overview' | 'allocations' | 'wallet' | 'vadakam';

export function StaffPortalPage() {
  const { profile, settings, signOut } = useAuth();
  const { resolvedTheme, toggleTheme } = useTheme();
  const { t } = useLanguage();
  const [activeSection, setActiveSection] = useState<StaffSection>('overview');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [editProfileOpen, setEditProfileOpen] = useState(false);
  const [photoUrl, setPhotoUrl] = useState<string | null>(null);
  const symbol = settings?.currency_symbol ?? '₹';
  const code = settings?.currency_code ?? 'INR';
  const brandName = settings?.business_name || 'MOIN EVENTS';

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

  const upcomingAllocations = myData.allocations.filter((a) => a.status !== 'completed' && a.status !== 'cancelled');
  const completedAllocations = myData.allocations.filter((a) => a.status === 'completed');

  const navSections: Array<{
    id: StaffSection;
    label: string;
    icon: typeof LayoutDashboard;
    badge?: number;
  }> = [
    { id: 'overview', label: t('staff.dashboard'), icon: LayoutDashboard },
    {
      id: 'allocations',
      label: t('staff.allocations'),
      icon: Calendar,
      badge: upcomingAllocations.length > 0 ? upcomingAllocations.length : undefined,
    },
    { id: 'wallet', label: t('staff.wallet'), icon: Wallet },
    {
      id: 'vadakam',
      label: t('staff.vadakam'),
      icon: Receipt,
      badge: myData.vadakam.length > 0 ? myData.vadakam.length : undefined,
    },
  ];

  const activeNavMeta = navSections.find((s) => s.id === activeSection) ?? navSections[0];
  const staffInitials = (myStaffRecord?.full_name || profile?.full_name || 'S')
    .split(' ')
    .slice(0, 2)
    .map((p) => p[0])
    .join('')
    .toUpperCase();

  const renderSidebarNav = (isMobile = false) => (
    <nav className="flex-1 overflow-y-auto px-2.5 py-4 space-y-5">
      <div className="space-y-1">
        <p className="px-3 pb-1 text-[10px] font-semibold uppercase tracking-[0.12em] text-slate-400 dark:text-zinc-500">
          {t('staff.sections')}
        </p>
        <div className="space-y-0.5">
          {navSections.map((sec) => {
            const Icon = sec.icon;
            const isActive = activeSection === sec.id;
            return (
              <button
                key={sec.id}
                type="button"
                onClick={() => {
                  setActiveSection(sec.id);
                  if (isMobile) setMobileMenuOpen(false);
                }}
                className={`group relative flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-[13px] font-medium transition-all cursor-pointer ${
                  isActive
                    ? 'bg-champagne-400/15 text-white'
                    : 'text-slate-300/85 hover:bg-white/[0.06] hover:text-white'
                }`}
              >
                {isActive && (
                  <span className="absolute left-0 top-1.5 bottom-1.5 w-[3px] rounded-r-full bg-champagne-400" />
                )}
                <Icon
                  className={`h-4 w-4 shrink-0 ${
                    isActive ? 'text-champagne-400' : 'text-slate-400 group-hover:text-slate-200'
                  }`}
                />
                <span className="flex-1 truncate text-left">{sec.label}</span>
                {sec.badge !== undefined && (
                  <span className="rounded-full bg-champagne-400/25 px-1.5 py-0.5 text-[10px] font-bold leading-none text-champagne-200">
                    {sec.badge}
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </div>
    </nav>
  );

  return (
    <div className="flex min-h-screen bg-[var(--bg-app)] text-[var(--text-primary)]">
      <TopFetchProgressBar />

      {/* Desktop & Split-Screen Dark Left Sidebar */}
      <aside className="hidden md:flex sticky top-0 h-screen w-[228px] lg:w-[244px] shrink-0 flex-col border-r border-stone-800/80 dark:border-zinc-800 bg-[var(--bg-sidebar)] text-white">
        <div className="flex h-14 items-center gap-2.5 border-b border-white/[0.08] px-3.5">
          <BrandLogo size="sm" brandName={brandName} />
          <div className="min-w-0 leading-tight">
            <p className="truncate font-editorial text-sm font-semibold tracking-wide text-white">
              {brandName}
            </p>
            <p className="truncate text-[10px] font-medium uppercase tracking-wider text-emerald-300/90">
              Staff Portal
            </p>
          </div>
        </div>

        {renderSidebarNav(false)}

        <div className="border-t border-white/[0.08] p-2.5">
          <div className="flex items-center gap-2.5 rounded-lg bg-white/[0.05] px-2.5 py-2">
            {photoUrl ? (
              <img
                src={photoUrl}
                alt={myStaffRecord?.full_name || 'Staff'}
                className="h-8 w-8 shrink-0 rounded-md object-cover"
              />
            ) : (
              <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-md bg-emerald-500/25 text-xs font-bold text-emerald-200">
                {staffInitials}
              </div>
            )}
            <div className="min-w-0 flex-1 leading-tight">
              <p className="truncate text-xs font-semibold text-white">
                {myStaffRecord?.full_name || profile?.full_name}
              </p>
              <p className="truncate text-[10px] uppercase tracking-wider text-slate-400">
                {myStaffRecord?.primary_role || 'Staff'}
              </p>
            </div>
            <button
              type="button"
              onClick={() => void signOut()}
              title="Sign out"
              className="rounded-md p-1.5 text-slate-400 hover:bg-rose-500/20 hover:text-rose-300 cursor-pointer"
            >
              <LogOut className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      </aside>

      {/* Mobile Slide-Out Sidebar Drawer */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-50 flex md:hidden">
          <div
            className="fixed inset-0 bg-stone-950/65 backdrop-blur-xs"
            onClick={() => setMobileMenuOpen(false)}
          />
          <aside className="relative z-10 flex w-[264px] max-w-[85vw] flex-col bg-[var(--bg-sidebar)] text-white shadow-2xl">
            <div className="flex h-14 items-center justify-between border-b border-white/[0.08] px-4">
              <div className="flex items-center gap-2.5">
                <BrandLogo size="sm" brandName={brandName} />
                <span className="font-display text-sm font-bold">{brandName}</span>
              </div>
              <button
                type="button"
                onClick={() => setMobileMenuOpen(false)}
                className="rounded-md p-1.5 text-slate-400 hover:bg-white/[0.08] hover:text-white cursor-pointer"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            {renderSidebarNav(true)}
            <div className="border-t border-white/[0.08] p-3 flex items-center justify-between gap-2">
              <div className="min-w-0">
                <p className="truncate text-xs font-semibold text-white">
                  {myStaffRecord?.full_name || profile?.full_name}
                </p>
                <p className="text-[10px] uppercase tracking-wider text-slate-400">Staff</p>
              </div>
              <button
                type="button"
                onClick={() => void signOut()}
                className="inline-flex items-center gap-1.5 rounded-lg border border-white/15 px-3 py-1.5 text-xs font-medium text-slate-200 hover:bg-rose-500/20 hover:text-rose-200 cursor-pointer"
              >
                <LogOut className="h-3.5 w-3.5" /> Sign Out
              </button>
            </div>
          </aside>
        </div>
      )}

      {/* Main Content Area */}
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 flex h-14 items-center justify-between gap-3 border-b border-[var(--border-subtle)] bg-[var(--bg-surface)]/85 px-4 backdrop-blur-md sm:px-6">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              className="rounded-lg border border-[var(--border-subtle)] p-1.5 text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)] md:hidden cursor-pointer"
              aria-label="Open staff menu"
            >
              <Menu className="h-4 w-4" />
            </button>
            <div className="flex items-center gap-2 min-w-0">
              <span className="hidden sm:inline text-xs font-medium text-[var(--text-muted)]">
                {t('portal.staffPortal')}
              </span>
              <span className="hidden sm:inline text-xs text-[var(--text-muted)]">/</span>
              <h1 className="truncate font-display text-sm sm:text-base font-semibold text-[var(--text-primary)]">
                {activeNavMeta.label}
              </h1>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <LanguageSwitcher variant="surface" />
            {myStaffRecord && (
              <Button
                variant="outline"
                size="sm"
                icon={<Pencil className="h-3.5 w-3.5" />}
                onClick={() => setEditProfileOpen(true)}
              >
                <span className="hidden sm:inline">{t('staff.editProfile')}</span>
                <span className="sm:hidden">{t('staff.profileShort')}</span>
              </Button>
            )}
            <button
              type="button"
              onClick={toggleTheme}
              className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-2 text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)] cursor-pointer"
              aria-label="Toggle theme"
            >
              {resolvedTheme === 'dark' ? (
                <Sun className="h-4 w-4 text-amber-400" />
              ) : (
                <Moon className="h-4 w-4" />
              )}
            </button>
          </div>
        </header>

        <main className="mx-auto w-full max-w-[1400px] flex-1 p-4 sm:p-6 space-y-5">
          {loadingStaff ? (
            <PortalSkeleton statCards={4} panels={2} />
          ) : staffError ? (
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
          ) : !myStaffRecord ? (
            <Card>
              <CardContent className="py-12 text-center space-y-2">
                <User className="mx-auto h-10 w-10 text-champagne-600/70 dark:text-champagne-400/70" />
                <h2 className="font-editorial text-lg font-bold">{t('staff.notLinked')}</h2>
                <p className="mx-auto max-w-md text-xs text-[var(--text-muted)]">
                  Your login ({profile?.email}) is active, but it hasn&apos;t been linked to a staff record yet. Ask the Owner to add your email ({profile?.email}) or phone number to your profile in the Staff Directory.
                </p>
              </CardContent>
            </Card>
          ) : (
            <>
              {/* Personal Profile Summary Card */}
              <Card>
                <CardContent className="flex flex-wrap items-center justify-between gap-4">
                  <div className="flex items-center gap-3.5">
                    {photoUrl ? (
                      <img
                        src={photoUrl}
                        alt={myStaffRecord.full_name}
                        className="h-12 w-12 rounded-xl object-cover border border-[var(--border-subtle)] shadow-xs"
                      />
                    ) : (
                      <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-[#1c1917] text-lg font-bold text-champagne-200 dark:bg-champagne-400/20 dark:text-champagne-200 border border-champagne-400/35 shadow-xs">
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

                  <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-subtle)]/70 px-4 py-2 text-right">
                    <p className="text-[10px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                      {t('staff.dailyRate')}
                    </p>
                    <p className="font-mono-num text-base font-bold text-champagne-700 dark:text-champagne-300">
                      {formatCurrency(myStaffRecord.daily_rate, symbol, code)}
                    </p>
                    <p className="text-[10px] text-[var(--text-muted)] capitalize">
                      {myStaffRecord.rate_mode.replace(/_/g, ' ')}
                    </p>
                  </div>
                </CardContent>
              </Card>

              <div key={activeSection} className="animate-me-fade-up min-w-0 space-y-5">
          {activeSection === 'overview' && (
            <>
              {/* Wallet KPI Cards */}
              <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
                <Card>
                  <CardContent className="p-4">
                    <div className="flex items-center justify-between text-[11px] font-medium text-[var(--text-muted)]">
                      <span>{t('staff.walletDue')}</span>
                      <Wallet className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
                    </div>
                    <p
                      className={`mt-1.5 font-mono-num text-xl font-bold ${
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
                    <p className="text-[11px] font-medium text-[var(--text-muted)]">{t('staff.totalEarned')}</p>
                    <p className="mt-1.5 font-mono-num text-xl font-bold">
                      {formatCurrency(myData.earned, symbol, code)}
                    </p>
                  </CardContent>
                </Card>
                <Card>
                  <CardContent className="p-4">
                    <p className="text-[11px] font-medium text-[var(--text-muted)]">{t('staff.vadakam')}</p>
                    <p className="mt-1.5 font-mono-num text-xl font-bold text-champagne-700 dark:text-champagne-300">
                      {formatCurrency(myData.approvedVadakam, symbol, code)}
                    </p>
                  </CardContent>
                </Card>
                <Card>
                  <CardContent className="p-4">
                    <p className="text-[11px] font-medium text-[var(--text-muted)]">{t('staff.totalPaidOut')}</p>
                    <p className="mt-1.5 font-mono-num text-xl font-bold">
                      {formatCurrency(myData.paidGross, symbol, code)}
                    </p>
                  </CardContent>
                </Card>
              </div>

              {/* Upcoming Preview */}
              <div className="grid grid-cols-1 gap-5 xl:grid-cols-2">
                <Card>
                      <CardHeader
                    title={`${t('staff.upcomingTitle')} (${upcomingAllocations.length})`}
                    subtitle={t('staff.upcomingSubtitle')}
                    action={
                      upcomingAllocations.length > 0 ? (
                        <Button variant="ghost" size="sm" onClick={() => setActiveSection('allocations')}>
                          View All
                        </Button>
                      ) : undefined
                    }
                  />
                  <CardContent className="space-y-2.5">
                    {upcomingAllocations.length === 0 ? (
                      <p className="py-6 text-center text-xs text-[var(--text-muted)]">
                        No upcoming event allocations right now.
                      </p>
                    ) : (
                      upcomingAllocations.slice(0, 4).map((alloc) => (
                        <div
                          key={alloc.id}
                          className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-subtle)]/40 p-3 text-xs space-y-1.5"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <p className="font-semibold text-sm text-[var(--text-primary)]">
                              {alloc.event?.title || 'Event'}
                            </p>
                            <Badge tone="blue">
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
                    title={t('staff.recentCredits')}
                    subtitle={t('staff.recentCreditsSubtitle')}
                    action={
                      myData.ledger.length > 0 ? (
                        <Button variant="ghost" size="sm" onClick={() => setActiveSection('wallet')}>
                          Full Ledger
                        </Button>
                      ) : undefined
                    }
                  />
                  <CardContent className="space-y-2">
                    {myData.ledger.length === 0 ? (
                      <p className="py-6 text-center text-xs text-[var(--text-muted)]">
                        Amounts are automatically credited once an assigned event date passes.
                      </p>
                    ) : (
                      myData.ledger.slice(0, 5).map((entry) => (
                        <div
                          key={entry.id}
                          className="flex items-center justify-between gap-3 rounded-lg border border-[var(--border-subtle)] px-3 py-2.5 text-xs"
                        >
                          <div className="min-w-0">
                            <p className="truncate font-medium text-[var(--text-primary)]">
                              {entry.calculation_notes || entry.entry_type.replace(/_/g, ' ')}
                            </p>
                            <p className="text-[11px] text-[var(--text-muted)]">
                              {formatDate(entry.earned_date)}
                            </p>
                          </div>
                          <span className="font-mono-num font-bold text-emerald-700 dark:text-emerald-400 shrink-0">
                            +{formatCurrency(entry.amount, symbol, code)}
                          </span>
                        </div>
                      ))
                    )}
                  </CardContent>
                </Card>
              </div>
            </>
          )}

          {activeSection === 'allocations' && (
            <div className="grid grid-cols-1 gap-5 xl:grid-cols-2">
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
                        className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-subtle)]/40 p-3 text-xs space-y-1.5"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <p className="font-semibold text-sm text-[var(--text-primary)]">
                            {alloc.event?.title || 'Event'}
                          </p>
                          <Badge tone="blue">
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
          )}

          {activeSection === 'wallet' && (
            <div className="space-y-5">
              <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
                <Card>
                  <CardContent className="p-4">
                    <p className="text-[11px] font-medium text-[var(--text-muted)]">Wallet Balance Due</p>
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
                    <p className="text-[11px] font-medium text-[var(--text-muted)]">{t('staff.totalEarned')}</p>
                    <p className="mt-1 font-mono-num text-xl font-bold">
                      {formatCurrency(myData.earned, symbol, code)}
                    </p>
                  </CardContent>
                </Card>
                <Card>
                  <CardContent className="p-4">
                    <p className="text-[11px] font-medium text-[var(--text-muted)]">Vadakam Deducted</p>
                    <p className="mt-1 font-mono-num text-xl font-bold text-champagne-700 dark:text-champagne-300">
                      {formatCurrency(myData.approvedVadakam, symbol, code)}
                    </p>
                  </CardContent>
                </Card>
                <Card>
                  <CardContent className="p-4">
                    <p className="text-[11px] font-medium text-[var(--text-muted)]">{t('staff.totalPaidOut')}</p>
                    <p className="mt-1 font-mono-num text-xl font-bold">
                      {formatCurrency(myData.paidGross, symbol, code)}
                    </p>
                  </CardContent>
                </Card>
              </div>

              <Card>
                <CardHeader
                  title="Wallet Credits (Salary Ledger)"
                  subtitle="Event earnings automatically credited after each event finishes"
                />
                <CardContent className="p-0 overflow-x-auto">
                  {myData.ledger.length === 0 ? (
                    <p className="p-6 text-center text-xs text-[var(--text-muted)]">
                      No salary credits recorded yet. Amounts are automatically credited once an event date passes.
                    </p>
                  ) : (
                    <table className="w-full text-left text-xs">
                      <thead className="border-b border-[var(--border-subtle)] bg-[var(--bg-subtle)]/60 uppercase text-[10px] text-[var(--text-muted)]">
                        <tr>
                          <th className="px-4 py-2.5">Date</th>
                          <th className="px-4 py-2.5">Details</th>
                          <th className="px-4 py-2.5 text-right">Amount</th>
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
            </div>
          )}

          {activeSection === 'vadakam' && (
            <Card>
              <CardHeader
                title="Vadakam Advances"
                subtitle="Your advance requests and approval status"
              />
              <CardContent className="p-0 overflow-x-auto">
                {myData.vadakam.length === 0 ? (
                  <p className="p-6 text-center text-xs text-[var(--text-muted)]">
                    No Vadakam advance requests.
                  </p>
                ) : (
                  <table className="w-full text-left text-xs">
                    <thead className="border-b border-[var(--border-subtle)] bg-[var(--bg-subtle)]/60 uppercase text-[10px] text-[var(--text-muted)]">
                      <tr>
                        <th className="px-4 py-2.5">Date</th>
                        <th className="px-4 py-2.5">Reason</th>
                        <th className="px-4 py-2.5">Status</th>
                        <th className="px-4 py-2.5 text-right">Amount</th>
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
          )}
              </div>
            </>
          )}
        </main>
      </div>

      {myStaffRecord && (
        <SelfProfileModal
          open={editProfileOpen}
          onClose={() => setEditProfileOpen(false)}
          staffRecord={myStaffRecord}
        />
      )}
    </div>
  );
}
