import { useState } from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import {
  CheckCircle2,
  Crown,
  Lock,
  Mail,
  Phone,
  User,
  UserCheck,
  Presentation,
  ShieldCheck,
} from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';
import { useLanguage } from '../../contexts/LanguageContext';
import { supabaseConfigError } from '../../lib/supabase';
import { BrandLogo } from '../../components/shared/BrandLogo';
import { LanguageSwitcher } from '../../components/shared/LanguageSwitcher';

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
  const { t } = useLanguage();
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

  const darkInputClass =
    'w-full rounded-lg border border-white/12 bg-[#0d0d0f]/90 px-3.5 py-2.5 pr-10 text-sm text-[#f5f3ef] placeholder:text-[#6f685f] focus:border-champagne-400/80 focus:outline-none focus:ring-2 focus:ring-champagne-400/20 transition-colors';
  const darkLabelClass =
    'block text-[11px] font-medium uppercase tracking-[0.12em] text-champagne-200/80 mb-1.5';

  return (
    <div className="relative min-h-screen overflow-hidden bg-[#0b0b0c] text-[#f5f3ef]">
      {/* Identical atmospheric backdrop to the 3s opening film for a seamless merge */}
      <img
        src="/images/stages/royal-wedding-stage.jpg"
        alt=""
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 h-full w-full object-cover opacity-[0.18] scale-105"
      />
      <div
        className="pointer-events-none absolute inset-0"
        style={{
          background:
            'radial-gradient(circle at 28% 45%, rgba(196, 168, 107, 0.14) 0%, rgba(11, 11, 12, 0.82) 52%, #0b0b0c 90%)',
        }}
      />

      <div className="relative z-10 mx-auto flex min-h-screen max-w-[1120px] flex-col lg:flex-row items-center justify-center gap-10 lg:gap-16 px-4 py-10 sm:px-8">
        {/* Minimal Brand Logo Showcase (matches the 3s opening video cleanly) */}
        <div className="flex flex-col items-center justify-center animate-me-fade-up">
          <div
            className="overflow-hidden rounded-3xl border border-champagne-400/30 bg-[#f9f6f0] p-2 sm:p-3"
            style={{
              boxShadow: '0 25px 70px rgba(0, 0, 0, 0.55), 0 0 0 1px rgba(196, 168, 107, 0.12)',
            }}
          >
            <img
              src="/logo-full.jpg"
              alt="MOIN EVENTS"
              className="h-36 w-36 sm:h-52 sm:w-52 lg:h-72 lg:w-72 rounded-2xl object-cover"
            />
          </div>
        </div>

        {/* Clean Velvet Obsidian Sign-In Card */}
        <div className="flex w-full max-w-md justify-center animate-me-fade-up">
          <div
            className="w-full max-w-md rounded-2xl border border-champagne-400/25 bg-[#121214]/88 p-6 sm:p-8 backdrop-blur-xl"
            style={{
              boxShadow: '0 30px 90px rgba(0, 0, 0, 0.65), inset 0 1px 0 rgba(231, 220, 191, 0.12)',
            }}
          >
            <div className="mb-6 flex items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <BrandLogo size="md" className="h-10 w-10 rounded-xl" />
                <div>
                  <h1 className="font-editorial text-xl font-semibold tracking-[0.06em] text-[#faf8f4]">
                    MOIN EVENTS
                  </h1>
                  <p className="text-[11px] uppercase tracking-[0.16em] text-champagne-300/80">
                    {t('login.subtitle')}
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-1.5 shrink-0">
                <LanguageSwitcher variant="dark" />
                <button
                  type="button"
                  onClick={() => {
                    try {
                      sessionStorage.removeItem('moin-events-intro-seen');
                    } catch {
                      // ignore
                    }
                    window.location.href = '/login?intro=1';
                  }}
                  className="rounded-lg border border-champagne-400/25 bg-white/[0.04] px-2.5 py-1.5 text-[10px] font-medium uppercase tracking-[0.1em] text-champagne-200/80 hover:border-champagne-300/60 hover:text-champagne-100 cursor-pointer"
                  title="Replay opening intro"
                >
                  {t('common.intro')}
                </button>
              </div>
            </div>

            {/* 4-Role Portal Switcher */}
            <div className="mb-5 grid grid-cols-4 gap-1 rounded-xl border border-white/[0.08] bg-[#0b0b0c]/85 p-1 text-[11px]">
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
                    className={`flex flex-col items-center justify-center gap-1 rounded-lg px-1.5 py-2 font-medium transition-all cursor-pointer ${
                      active
                        ? 'bg-champagne-400/18 text-champagne-200 ring-1 ring-champagne-400/40'
                        : 'text-[#8c857a] hover:text-[#e6e0d5]'
                    }`}
                  >
                    <Icon className="h-3.5 w-3.5" />
                    <span>{t(`login.${mode}`, PORTAL_META[mode].label)}</span>
                  </button>
                );
              })}
            </div>

            <div className="mb-4 rounded-lg border border-champagne-400/20 bg-champagne-400/[0.06] px-3.5 py-2.5 text-xs leading-relaxed text-[#c9c2b6]">
              <strong className="font-semibold text-champagne-200">
                {t(`login.${portalMode}Title`, meta.title)}:
              </strong>{' '}
              {t(`login.${portalMode}Desc`, meta.description)}
            </div>

            {canSelfRegister && (
              <div className="mb-4 grid grid-cols-2 gap-1 rounded-xl border border-white/[0.08] bg-[#0b0b0c]/75 p-1 text-xs">
                <button
                  type="button"
                  onClick={() => {
                    setAuthMode('login');
                    setError(null);
                  }}
                  className={`rounded-lg py-1.5 font-semibold transition-colors cursor-pointer ${
                    authMode === 'login'
                      ? 'bg-[#21201d] text-[#faf8f4] ring-1 ring-white/10'
                      : 'text-[#8c857a] hover:text-[#e6e0d5]'
                  }`}
                >
                  {t('common.signIn')}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setAuthMode('register');
                    setError(null);
                    setRegisteredMsg(null);
                  }}
                  className={`rounded-lg py-1.5 font-semibold transition-colors cursor-pointer ${
                    authMode === 'register'
                      ? 'bg-[#21201d] text-[#faf8f4] ring-1 ring-white/10'
                      : 'text-[#8c857a] hover:text-[#e6e0d5]'
                  }`}
                >
                  {t('login.registerAs')} {t(`login.${portalMode}`, meta.label)}
                </button>
              </div>
            )}

            {registeredMsg && (
              <div className="mb-4 flex items-start gap-2 rounded-xl border border-emerald-500/30 bg-emerald-950/50 p-3 text-xs text-emerald-200">
                <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
                <span>{registeredMsg}</span>
              </div>
            )}

            {!isConfigured && (
              <div className="mb-4 rounded-xl border border-amber-500/30 bg-amber-950/40 p-3 text-xs text-amber-200">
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
                  <div>
                    <label htmlFor="login-fullname" className={darkLabelClass}>
                      {t('login.fullName')} <span className="text-rose-400">*</span>
                    </label>
                    <div className="relative">
                      <input
                        id="login-fullname"
                        type="text"
                        required
                        placeholder={t('login.fullNamePlaceholder')}
                        value={fullName}
                        onChange={(e) => setFullName(e.target.value)}
                        className={darkInputClass}
                      />
                      <User className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 h-4 w-4 text-[#787168]" />
                    </div>
                  </div>
                  <div>
                    <label htmlFor="login-phone" className={darkLabelClass}>
                      {t('login.phone')} <span className="text-rose-400">*</span>
                    </label>
                    <div className="relative">
                      <input
                        id="login-phone"
                        type="tel"
                        required
                        placeholder="+91 98765 43210"
                        value={phone}
                        onChange={(e) => setPhone(e.target.value)}
                        className={darkInputClass}
                      />
                      <Phone className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 h-4 w-4 text-[#787168]" />
                    </div>
                  </div>
                </>
              )}

              <div>
                <label htmlFor="login-email" className={darkLabelClass}>
                  {t(`login.${portalMode}Email`, meta.emailLabel)} <span className="text-rose-400">*</span>
                </label>
                <div className="relative">
                  <input
                    id="login-email"
                    type="email"
                    required
                    autoComplete="email"
                    placeholder={meta.placeholder}
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    className={darkInputClass}
                  />
                  <Mail className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 h-4 w-4 text-[#787168]" />
                </div>
              </div>

              <div>
                <label htmlFor="login-password" className={darkLabelClass}>
                  {t('login.password')} <span className="text-rose-400">*</span>
                </label>
                <div className="relative">
                  <input
                    id="login-password"
                    type="password"
                    required
                    autoComplete="current-password"
                    placeholder="••••••••"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    className={darkInputClass}
                  />
                  <Lock className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 h-4 w-4 text-[#787168]" />
                </div>
              </div>

              {error && (
                <div className="rounded-xl border border-rose-500/35 bg-rose-950/50 px-3 py-2 text-xs text-rose-200">
                  {error}
                </div>
              )}

              <button
                type="submit"
                disabled={submitting}
                className="flex h-11 w-full items-center justify-center gap-2 rounded-lg bg-gradient-to-r from-champagne-400 via-champagne-300 to-champagne-400 px-5 text-xs font-bold uppercase tracking-[0.14em] text-[#111110] shadow-md transition-all hover:brightness-105 disabled:opacity-55 cursor-pointer"
              >
                {submitting && (
                  <span className="h-3.5 w-3.5 animate-spin rounded-full border-2 border-[#111110] border-t-transparent" />
                )}
                {authMode === 'register' && canSelfRegister
                  ? `${t('login.requestAccess')} (${t(`login.${portalMode}`, meta.label)})`
                  : t(`login.${portalMode}Cta`, meta.cta)}
              </button>
            </form>

            <p className="mt-6 text-center text-[11px] leading-relaxed text-[#7c756b]">
              {authMode === 'register' && canSelfRegister
                ? t('login.pendingNote')
                : t(
                    `login.footer${portalMode.charAt(0).toUpperCase()}${portalMode.slice(1)}`,
                    meta.footer
                  )}
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
