import { useState } from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import {
  CheckCircle2,
  Crown,
  Lock,
  Mail,
  Phone,
  Presentation,
  ShieldCheck,
  Sparkles,
  User,
  UserCheck,
  UtensilsCrossed,
} from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';
import { supabaseConfigError } from '../../lib/supabase';
import { Button } from '../../components/ui/Button';
import { Input } from '../../components/ui/Input';

type LoginPortalMode = 'owner' | 'manager' | 'staff' | 'presenter';

const PORTAL_META: Record<
  LoginPortalMode,
  {
    label: string;
    emailLabel: string;
    placeholder: string;
    title: string;
    description: string;
    cta: string;
    footer: string;
    icon: typeof Crown;
  }
> = {
  owner: {
    label: 'Owner',
    emailLabel: 'Owner Email',
    placeholder: 'owner@moinevents.com',
    title: 'Owner Control Room',
    description:
      'Full access to events, staff allocations, manager permissions, payments, and business reports.',
    cta: 'Sign In as Owner',
    footer: 'Authorized MOIN EVENTS Owner access only.',
    icon: Crown,
  },
  manager: {
    label: 'Manager',
    emailLabel: 'Manager Email',
    placeholder: 'manager@moinevents.com',
    title: 'Manager Portal',
    description:
      'View customer-selected stages, menus & payment details. Allocated managers get full control on their events and one-click WhatsApp reminders.',
    cta: 'Sign In as Manager',
    footer: 'Manager accounts are managed by the Owner in Settings.',
    icon: ShieldCheck,
  },
  staff: {
    label: 'Staff',
    emailLabel: 'Staff Email',
    placeholder: 'staff@moinevents.com',
    title: 'Staff Allocation & Wallet',
    description:
      'View only your assigned event allocations, wallet balance, credited event earnings, Vadakam advances, and personal details.',
    cta: 'Enter My Staff Portal',
    footer: 'Staff accounts are linked by the Owner in Staff Directory & Settings.',
    icon: UserCheck,
  },
  presenter: {
    label: 'Presenter',
    emailLabel: 'Presenter Email',
    placeholder: 'presenter@moinevents.com',
    title: 'Client Presentation Lounge',
    description:
      'Showcase stages, decor, banquet menus, and the exclusive 3D Craft My Plate studio directly to clients without exposing internal costs.',
    cta: 'Enter Presentation Lounge',
    footer: 'Presenter accounts are managed by the Owner in Settings.',
    icon: Presentation,
  },
};

export function LoginPage() {
  const { session, profile, signIn, signUp, isConfigured, isPresenter, isStaffUser } = useAuth();
  const location = useLocation();
  const [portalMode, setPortalMode] = useState<LoginPortalMode>('owner');
  const [authMode, setAuthMode] = useState<'login' | 'register'>('login');
  const [fullName, setFullName] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [registeredMsg, setRegisteredMsg] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const requestedPath = (location.state as { from?: { pathname: string } } | null)?.from?.pathname;
  const targetPath = isPresenter
    ? '/presentations'
    : isStaffUser
      ? '/staff-portal'
      : requestedPath || '/';
  const meta = PORTAL_META[portalMode];
  const canSelfRegister = portalMode !== 'owner';

  if (session && profile && profile.is_active) {
    return <Navigate to={targetPath} replace />;
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setRegisteredMsg(null);
    setSubmitting(true);
    if (authMode === 'register' && canSelfRegister) {
      const res = await signUp({
        fullName,
        phone,
        email,
        password,
        role: portalMode,
      });
      setSubmitting(false);
      if (res.error) {
        setError(res.error);
        return;
      }
      setRegisteredMsg(
        res.needsEmailConfirm
          ? `Registered as ${meta.label}! Verify your email and wait for the MOIN EVENTS Owner to approve your access.`
          : `Registered as ${meta.label}! Your account is pending Owner approval. You can sign in once activated.`
      );
      setPassword('');
      setAuthMode('login');
      return;
    }

    const res = await signIn(email.trim(), password);
    setSubmitting(false);
    if (res.error) {
      setError(res.error);
    }
  };

  return (
    <div className="min-h-screen grid grid-cols-1 lg:grid-cols-12 bg-[var(--bg-app)] text-[var(--text-primary)]">
      {/* Left Luxury Event Showcase Hero */}
      <div className="relative hidden lg:flex lg:col-span-7 flex-col justify-between overflow-hidden bg-stone-950 p-12 text-white">
        <img
          src="/images/stages/royal-wedding-stage.jpg"
          alt="MOIN EVENTS Grand Stage & Wedding Setup"
          className="absolute inset-0 h-full w-full object-cover opacity-55"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-stone-950 via-stone-950/55 to-rose-950/40" />

        <div className="relative z-10 flex items-center gap-3">
          <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-gradient-to-br from-amber-500 via-amber-700 to-rose-900 text-base font-extrabold text-white shadow-lg ring-1 ring-amber-300/30">
            ME
          </div>
          <div>
            <p className="font-editorial text-2xl font-bold tracking-wide text-amber-100">
              MOIN EVENTS
            </p>
            <p className="text-xs uppercase tracking-[0.2em] text-amber-300/90">
              Weddings · Royal Catering · Grand Stages
            </p>
          </div>
        </div>

        <div className="relative z-10 max-w-xl space-y-5">
          <span className="inline-flex items-center gap-2 rounded-full border border-amber-400/30 bg-amber-950/60 px-3.5 py-1 text-xs font-medium text-amber-200 backdrop-blur-sm">
            <Sparkles className="h-3.5 w-3.5 text-amber-300" />
            Bespoke Celebrations &amp; Culinary Craftsmanship
          </span>
          <h2 className="font-editorial text-4xl font-bold leading-tight text-white">
            Every Celebration Designed, Plated &amp; Orchestrated to Perfection.
          </h2>
          <p className="text-sm leading-relaxed text-stone-200/90">
            Plan grand weddings, design royal stages, craft custom 3D banquet plates with families in real time, and orchestrate flawless kitchen &amp; crew execution.
          </p>

          <div className="grid grid-cols-3 gap-3 pt-2">
            <div className="rounded-xl border border-white/15 bg-black/35 p-3 backdrop-blur-md">
              <UtensilsCrossed className="mb-1.5 h-4 w-4 text-amber-300" />
              <p className="text-xs font-semibold">3D Craft My Plate</p>
              <p className="text-[11px] text-stone-300">Interactive dish pricing</p>
            </div>
            <div className="rounded-xl border border-white/15 bg-black/35 p-3 backdrop-blur-md">
              <Presentation className="mb-1.5 h-4 w-4 text-amber-300" />
              <p className="text-xs font-semibold">Client Lounge</p>
              <p className="text-[11px] text-stone-300">Stages, menus &amp; cart</p>
            </div>
            <div className="rounded-xl border border-white/15 bg-black/35 p-3 backdrop-blur-md">
              <ShieldCheck className="mb-1.5 h-4 w-4 text-amber-300" />
              <p className="text-xs font-semibold">Kitchen Precision</p>
              <p className="text-[11px] text-stone-300">Multi-language PDFs</p>
            </div>
          </div>
        </div>
      </div>

      {/* Right Sign-In Portal */}
      <div className="flex lg:col-span-5 items-center justify-center p-4 sm:p-10">
        <div className="w-full max-w-md rounded-3xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 sm:p-8 shadow-xl">
          <div className="mb-6 flex items-center gap-3">
            <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-gradient-to-br from-amber-600 via-amber-700 to-rose-900 text-base font-extrabold text-white shadow-sm">
              ME
            </div>
            <div>
              <h1 className="font-editorial text-xl font-bold tracking-tight">
                MOIN EVENTS
              </h1>
              <p className="text-xs text-[var(--text-muted)]">
                Event Management &amp; Hospitality Studio
              </p>
            </div>
          </div>

          {/* 4-Role Portal Switcher */}
          <div className="mb-5 grid grid-cols-4 gap-1 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-subtle)] p-1 text-[11px]">
            {(['owner', 'manager', 'staff', 'presenter'] as LoginPortalMode[]).map((mode) => {
              const Icon = PORTAL_META[mode].icon;
              const active = portalMode === mode;
              return (
                <button
                  key={mode}
                  type="button"
                  onClick={() => {
                    setPortalMode(mode);
                    if (mode === 'owner') setAuthMode('login');
                    setError(null);
                    setRegisteredMsg(null);
                  }}
                  className={`flex flex-col items-center justify-center gap-1 rounded-xl px-1.5 py-2 font-semibold transition-all cursor-pointer ${
                    active
                      ? 'bg-gradient-to-r from-amber-700 to-rose-900 text-white shadow-xs'
                      : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
                  }`}
                >
                  <Icon className="h-3.5 w-3.5" />
                  <span>{PORTAL_META[mode].label}</span>
                </button>
              );
            })}
          </div>

          <div className="mb-4 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-subtle)]/70 px-3.5 py-2.5 text-xs text-[var(--text-secondary)]">
            <strong className="text-amber-800 dark:text-amber-300">{meta.title}:</strong>{' '}
            {meta.description}
          </div>

          {canSelfRegister && (
            <div className="mb-4 grid grid-cols-2 gap-1 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-subtle)]/60 p-1 text-xs">
              <button
                type="button"
                onClick={() => {
                  setAuthMode('login');
                  setError(null);
                }}
                className={`rounded-lg py-1.5 font-semibold cursor-pointer ${
                  authMode === 'login'
                    ? 'bg-[var(--bg-surface)] text-[var(--text-primary)] shadow-xs'
                    : 'text-[var(--text-muted)]'
                }`}
              >
                Sign In
              </button>
              <button
                type="button"
                onClick={() => {
                  setAuthMode('register');
                  setError(null);
                  setRegisteredMsg(null);
                }}
                className={`rounded-lg py-1.5 font-semibold cursor-pointer ${
                  authMode === 'register'
                    ? 'bg-[var(--bg-surface)] text-[var(--text-primary)] shadow-xs'
                    : 'text-[var(--text-muted)]'
                }`}
              >
                Register as {meta.label}
              </button>
            </div>
          )}

          {registeredMsg && (
            <div className="mb-4 flex items-start gap-2 rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-xs text-emerald-800 dark:border-emerald-900 dark:bg-emerald-950/50 dark:text-emerald-300">
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
              <span>{registeredMsg}</span>
            </div>
          )}

          {!isConfigured && (
            <div className="mb-4 rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs text-amber-800 dark:border-amber-800 dark:bg-amber-950/50 dark:text-amber-300">
              {supabaseConfigError || (
                <>
                  Configure <code className="font-mono">VITE_SUPABASE_URL</code> and{' '}
                  <code className="font-mono">VITE_SUPABASE_ANON_KEY</code> in{' '}
                  <code className="font-mono">.env.local</code> to connect your database.
                </>
              )}
            </div>
          )}

          <form onSubmit={(e) => void handleSubmit(e)} className="space-y-4">
            {authMode === 'register' && canSelfRegister && (
              <>
                <div className="relative">
                  <Input
                    label="Full Name"
                    type="text"
                    required
                    placeholder="Your full name"
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                  />
                  <User className="pointer-events-none absolute right-3 top-8 h-4 w-4 text-[var(--text-muted)]" />
                </div>
                <div className="relative">
                  <Input
                    label="Phone Number"
                    type="tel"
                    required
                    placeholder="+91 98765 43210"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                  />
                  <Phone className="pointer-events-none absolute right-3 top-8 h-4 w-4 text-[var(--text-muted)]" />
                </div>
              </>
            )}

            <div className="relative">
              <Input
                label={meta.emailLabel}
                type="email"
                required
                autoComplete="email"
                placeholder={meta.placeholder}
                value={email}
                onChange={(e) => setEmail(e.target.value)}
              />
              <Mail className="pointer-events-none absolute right-3 top-8 h-4 w-4 text-[var(--text-muted)]" />
            </div>

            <div className="relative">
              <Input
                label="Password"
                type="password"
                required
                autoComplete="current-password"
                placeholder="••••••••"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
              />
              <Lock className="pointer-events-none absolute right-3 top-8 h-4 w-4 text-[var(--text-muted)]" />
            </div>

            {error && (
              <div className="rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700 dark:border-rose-900 dark:bg-rose-950/50 dark:text-rose-300">
                {error}
              </div>
            )}

            <Button type="submit" className="w-full" size="lg" loading={submitting}>
              {authMode === 'register' && canSelfRegister
                ? `Request ${meta.label} Access`
                : meta.cta}
            </Button>
          </form>

          <p className="mt-6 text-center text-[11px] text-[var(--text-muted)]">
            {authMode === 'register' && canSelfRegister
              ? 'New registrations remain pending until approved by the MOIN EVENTS Owner.'
              : meta.footer}
          </p>
        </div>
      </div>
    </div>
  );
}
