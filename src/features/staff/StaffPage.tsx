import { useEffect, useMemo, useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Check, Copy, Edit2, KeyRound, Phone, Plus, Search, Upload, UserCheck } from 'lucide-react';
import {
  fetchStaffMembers,
  getStaffPhotoUrl,
  upsertStaffMember,
  uploadStaffPhoto,
} from '../../services/staffService';
import {
  createAuthUserWithoutReplacingSession,
  getSupabaseClient,
  suggestBusinessEmail,
} from '../../lib/supabase';
import type { StaffLanguage, StaffMember, StaffRateMode } from '../../types/database';
import { useAuth } from '../../contexts/AuthContext';
import { formatCurrency, getErrorMessage } from '../../lib/formatters';
import { Card, CardContent } from '../../components/ui/Card';
import { Input, Select, Textarea } from '../../components/ui/Input';
import { Button } from '../../components/ui/Button';
import { Badge } from '../../components/ui/Badge';
import { Modal } from '../../components/ui/Modal';
import { useToast } from '../../components/ui/Toast';

function StaffAvatar({ staff }: { staff: StaffMember }) {
  const [url, setUrl] = useState<string | null>(null);
  useEffect(() => {
    let active = true;
    if (staff.photo_path) {
      void getStaffPhotoUrl(staff.photo_path).then((u) => {
        if (active) setUrl(u);
      });
    }
    return () => {
      active = false;
    };
  }, [staff.photo_path]);

  if (url) {
    return (
      <img
        src={url}
        alt={staff.full_name}
        className="h-10 w-10 rounded-full object-cover border border-slate-200 dark:border-slate-700"
      />
    );
  }
  return (
    <div className="flex h-10 w-10 items-center justify-center rounded-full bg-champagne-100 dark:bg-champagne-950 text-xs font-bold text-champagne-700 dark:text-champagne-300">
      {staff.full_name
        .split(' ')
        .slice(0, 2)
        .map((n) => n[0])
        .join('')
        .toUpperCase()}
    </div>
  );
}

export function StaffPage() {
  const queryClient = useQueryClient();
  const { settings, hasPermission } = useAuth();
  const { pushToast } = useToast();

  const canManage = hasPermission('can_manage_staff');
  const canEditRates = hasPermission('can_manage_salary_rules');
  const { isOwner } = useAuth();
  const symbol = settings?.currency_symbol ?? '₹';
  const code = settings?.currency_code ?? 'INR';

  const [search, setSearch] = useState('');
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<StaffMember | null>(null);

  const [fullName, setFullName] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [language, setLanguage] = useState<StaffLanguage>('English');
  const [primaryRole, setPrimaryRole] = useState('Catering Crew');
  const [dailyRate, setDailyRate] = useState(1000);
  const [rateMode, setRateMode] = useState<StaffRateMode>('daily');
  const [perDekshaRate, setPerDekshaRate] = useState(0);
  const [perGuestRate, setPerGuestRate] = useState(0);
  const [isActive, setIsActive] = useState(true);
  const [notes, setNotes] = useState('');
  const [photoFile, setPhotoFile] = useState<File | null>(null);
  const [createLogin, setCreateLogin] = useState(true);
  const [loginRole, setLoginRole] = useState<'staff' | 'manager'>('staff');
  const [defaultPassword, setDefaultPassword] = useState('');
  const [emailTouched, setEmailTouched] = useState(false);
  const [passwordTouched, setPasswordTouched] = useState(false);
  const [createdCreds, setCreatedCreds] = useState<{
    name: string;
    email: string;
    password: string;
    role: string;
  } | null>(null);
  const [copiedCreds, setCopiedCreds] = useState(false);
  const [saving, setSaving] = useState(false);

  const { data: staff = [], isLoading } = useQuery({
    queryKey: ['staff_members'],
    queryFn: fetchStaffMembers,
  });

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return staff;
    return staff.filter(
      (s) =>
        s.full_name.toLowerCase().includes(q) ||
        s.phone.toLowerCase().includes(q) ||
        s.primary_role.toLowerCase().includes(q)
    );
  }, [staff, search]);

  const openModal = (member?: StaffMember) => {
    setEditing(member ?? null);
    setFullName(member?.full_name ?? '');
    setPhone(member?.phone ?? '');
    setEmail(member?.email ?? '');
    setLanguage(member?.language_preference ?? 'English');
    setPrimaryRole(member?.primary_role ?? 'Catering Crew');
    setDailyRate(member?.daily_rate ?? 1000);
    setRateMode(member?.rate_mode ?? 'daily');
    setPerDekshaRate(member?.per_deksha_rate ?? 0);
    setPerGuestRate(member?.per_guest_rate ?? 0);
    setIsActive(member?.is_active ?? true);
    setNotes(member?.notes ?? '');
    setPhotoFile(null);
    setCreateLogin(!member && isOwner);
    setLoginRole('staff');
    setDefaultPassword('');
    setEmailTouched(Boolean(member));
    setPasswordTouched(false);
    setModalOpen(true);
  };

  const handleFullNameChange = (value: string) => {
    setFullName(value);
    if (!editing && !emailTouched) {
      const suggested = suggestBusinessEmail(value);
      setEmail(suggested);
      if (!passwordTouched) {
        setDefaultPassword(suggested);
      }
    }
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editing && isOwner && createLogin) {
      if (!email.trim() || !defaultPassword.trim() || defaultPassword.trim().length < 6) {
        pushToast({
          kind: 'error',
          title: 'Business email & password required',
          description: 'Enter a valid business email and a password of at least 6 characters.',
        });
        return;
      }
    }
    setSaving(true);
    try {
      const saved = await upsertStaffMember({
        id: editing?.id,
        full_name: fullName,
        phone,
        email: email.trim().toLowerCase() || null,
        photo_path: editing?.photo_path ?? null,
        language_preference: language,
        primary_role: primaryRole,
        daily_rate: dailyRate,
        rate_mode: rateMode,
        per_deksha_rate: perDekshaRate,
        per_guest_rate: perGuestRate,
        is_active: isActive,
        notes,
      });

      if (photoFile) {
        const photoPath = await uploadStaffPhoto(saved.id, photoFile);
        await upsertStaffMember({
          ...saved,
          photo_path: photoPath,
        });
      }

      // Provision instant business login without logging Owner out
      if (!editing && isOwner && createLogin && email.trim() && defaultPassword.trim()) {
        try {
          const cleanEmail = email.trim().toLowerCase();
          const cleanPassword = defaultPassword.trim();
          const newUserId = await createAuthUserWithoutReplacingSession({
            email: cleanEmail,
            password: cleanPassword,
            fullName: fullName.trim(),
            phone: phone.trim(),
            role: loginRole,
          });
          const sb = getSupabaseClient();
          const { error: rpcErr } = await sb.rpc('owner_provision_staff_user', {
            p_user_id: newUserId,
            p_staff_id: saved.id,
            p_full_name: fullName.trim(),
            p_phone: phone.trim(),
            p_email: cleanEmail,
            p_role: loginRole,
          });
          if (rpcErr) throw rpcErr;
          setCreatedCreds({
            name: fullName.trim(),
            email: cleanEmail,
            password: cleanPassword,
            role: loginRole,
          });
        } catch (authErr) {
          await queryClient.invalidateQueries({ queryKey: ['staff_members'] });
          setModalOpen(false);
          pushToast({
            kind: 'error',
            title: 'Staff saved, but login creation failed',
            description: `${getErrorMessage(authErr)} — Edit the staff member to retry with a unique email.`,
          });
          return;
        }
      }

      await queryClient.invalidateQueries({ queryKey: ['staff_members'] });
      await queryClient.invalidateQueries({ queryKey: ['profiles'] });
      setModalOpen(false);
      pushToast({ kind: 'success', title: editing ? 'Staff updated' : 'Staff member added' });
    } catch (err) {
      pushToast({
        kind: 'error',
        title: 'Save failed',
        description: getErrorMessage(err),
      });
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="relative flex-1 min-w-[240px] max-w-md">
          <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
          <Input
            placeholder="Search staff by name, phone, or role..."
            className="pl-9"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
        {canManage && (
          <Button icon={<Plus className="h-4 w-4" />} onClick={() => openModal()}>
            Add Staff Member
          </Button>
        )}
      </div>

      <Card>
        <CardContent className="p-0 overflow-x-auto">
          {isLoading ? (
            <div className="p-10 text-center text-sm text-slate-500">Loading staff...</div>
          ) : filtered.length === 0 ? (
            <div className="p-10 text-center text-sm text-slate-500">
              <UserCheck className="mx-auto mb-2 h-6 w-6 text-slate-400" />
              No staff records found.
            </div>
          ) : (
            <table className="w-full text-left text-sm">
              <thead className="border-b border-slate-100 dark:border-stone-800 bg-slate-50/70 dark:bg-stone-950/40 text-xs uppercase text-slate-500">
                <tr>
                  <th className="px-5 py-3">Staff Member</th>
                  <th className="px-5 py-3">Phone</th>
                  <th className="px-5 py-3">Role &amp; Language</th>
                  <th className="px-5 py-3">Salary Rule</th>
                  <th className="px-5 py-3">Status</th>
                  <th className="px-5 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-stone-800">
                {filtered.map((s) => (
                  <tr key={s.id}>
                    <td className="px-5 py-3">
                      <div className="flex items-center gap-3">
                        <StaffAvatar staff={s} />
                        <div>
                          <p className="font-semibold">{s.full_name}</p>
                          {s.email && <p className="text-xs text-slate-500">{s.email}</p>}
                        </div>
                      </div>
                    </td>
                    <td className="px-5 py-3 font-mono-num text-xs">
                      <span className="inline-flex items-center gap-1">
                        <Phone className="h-3.5 w-3.5 text-slate-400" /> {s.phone}
                      </span>
                    </td>
                    <td className="px-5 py-3 text-xs">
                      <p className="font-medium">{s.primary_role}</p>
                      <p className="text-slate-500">{s.language_preference}</p>
                    </td>
                    <td className="px-5 py-3 text-xs">
                      <p className="font-mono-num font-semibold">
                        {formatCurrency(s.daily_rate, symbol, code)} / day
                      </p>
                      <p className="text-slate-500 capitalize">
                        {s.rate_mode.replace(/_/g, ' ')}
                        {s.per_deksha_rate > 0
                          ? ` (+${formatCurrency(s.per_deksha_rate, symbol, code)}/deksha)`
                          : ''}
                      </p>
                    </td>
                    <td className="px-5 py-3">
                      <Badge tone={s.is_active ? 'emerald' : 'neutral'}>
                        {s.is_active ? 'Active' : 'Inactive'}
                      </Badge>
                    </td>
                    <td className="px-5 py-3 text-right">
                      {canManage && (
                        <Button
                          variant="ghost"
                          size="sm"
                          icon={<Edit2 className="h-3.5 w-3.5" />}
                          onClick={() => openModal(s)}
                        >
                          Edit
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

      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editing ? 'Edit Staff Profile' : 'New Staff Member'}
        maxWidthClass="max-w-2xl"
      >
        <form onSubmit={(e) => void handleSave(e)} className="space-y-4">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <Input
              label="Full Name"
              required
              value={fullName}
              onChange={(e) => handleFullNameChange(e.target.value)}
            />
            <Input
              label="Phone Number"
              required
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
            />
            <Input
              label={!editing && createLogin ? 'Business Login Email' : 'Email (Optional)'}
              type="email"
              required={!editing && isOwner && createLogin}
              placeholder="name@moinevents.com"
              value={email}
              onChange={(e) => {
                setEmailTouched(true);
                setEmail(e.target.value);
                if (!editing && !passwordTouched) {
                  setDefaultPassword(e.target.value);
                }
              }}
            />
            <Select
              label="Preferred Language"
              value={language}
              onChange={(e) => setLanguage(e.target.value as StaffLanguage)}
            >
              <option value="English">English</option>
              <option value="Telugu">Telugu</option>
            </Select>
            <Input
              label="Primary Role / Skill"
              required
              placeholder="e.g., Master Cook, Helper, Supervisor"
              value={primaryRole}
              onChange={(e) => setPrimaryRole(e.target.value)}
            />
            <Select
              label="Salary Calculation Mode"
              disabled={Boolean(editing) && !canEditRates}
              value={rateMode}
              onChange={(e) => setRateMode(e.target.value as StaffRateMode)}
            >
              <option value="daily">Daily Rate</option>
              <option value="per_deksha">Per Deksha</option>
              <option value="daily_plus_deksha">Daily Rate + Per Deksha</option>
              <option value="per_guest_tier">Per Guest Rate</option>
            </Select>
            <Input
              label="Daily Rate"
              type="number"
              min={0}
              disabled={Boolean(editing) && !canEditRates}
              value={dailyRate}
              onChange={(e) => setDailyRate(Number(e.target.value))}
            />
            <Input
              label="Per-Deksha Rate"
              type="number"
              min={0}
              disabled={Boolean(editing) && !canEditRates}
              value={perDekshaRate}
              onChange={(e) => setPerDekshaRate(Number(e.target.value))}
            />
          </div>

          <div className="flex flex-wrap items-center justify-between gap-4">
            <label className="inline-flex items-center gap-2 text-xs font-medium cursor-pointer">
              <Upload className="h-4 w-4 text-slate-500" />
              <span>{photoFile ? photoFile.name : 'Upload Staff Photo (Private Storage)'}</span>
              <input
                type="file"
                accept="image/*"
                className="hidden"
                onChange={(e) => setPhotoFile(e.target.files?.[0] ?? null)}
              />
            </label>
            <label className="inline-flex items-center gap-2 text-xs font-medium cursor-pointer">
              <input
                type="checkbox"
                checked={isActive}
                onChange={(e) => setIsActive(e.target.checked)}
              />
              Active Staff Member
            </label>
          </div>

          {!editing && isOwner && (
            <div className="rounded-xl border border-amber-200 dark:border-amber-900/60 bg-amber-50/50 dark:bg-amber-950/20 p-3.5 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <label className="inline-flex items-center gap-2 text-xs font-semibold cursor-pointer">
                  <input
                    type="checkbox"
                    checked={createLogin}
                    onChange={(e) => setCreateLogin(e.target.checked)}
                  />
                  <KeyRound className="h-3.5 w-3.5 text-amber-700 dark:text-amber-400" />
                  Create Business Login Account Now
                </label>
                {createLogin && (
                  <select
                    value={loginRole}
                    onChange={(e) => setLoginRole(e.target.value as 'staff' | 'manager')}
                    className="h-7 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2 text-xs font-medium"
                  >
                    <option value="staff">Staff Login</option>
                    <option value="manager">Manager Login</option>
                  </select>
                )}
              </div>
              {createLogin && (
                <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                  <Input
                    label="Default Password (Same as Email)"
                    required
                    value={defaultPassword}
                    onChange={(e) => {
                      setPasswordTouched(true);
                      setDefaultPassword(e.target.value);
                    }}
                  />
                  <p className="self-end pb-2 text-[11px] text-[var(--text-muted)]">
                    They can change their password, photo, name &amp; phone anytime — never their salary.
                  </p>
                </div>
              )}
            </div>
          )}

          <Textarea label="Notes" value={notes} onChange={(e) => setNotes(e.target.value)} />

          <div className="flex justify-end gap-2">
            <Button variant="ghost" onClick={() => setModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" loading={saving}>
              Save Staff Member
            </Button>
          </div>
        </form>
      </Modal>

      {/* Credentials Ready Modal */}
      <Modal
        open={Boolean(createdCreds)}
        onClose={() => {
          setCreatedCreds(null);
          setCopiedCreds(false);
        }}
        title="Business Login Ready"
        subtitle={`Share these login details with ${createdCreds?.name ?? ''}. They can update their password & photo after logging in.`}
      >
        {createdCreds && (
          <div className="space-y-4">
            <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-subtle)]/60 p-4 space-y-2 text-sm">
              <div className="flex justify-between">
                <span className="text-[var(--text-muted)]">Portal</span>
                <Badge tone="amber" className="uppercase">{createdCreds.role}</Badge>
              </div>
              <div className="flex justify-between gap-3">
                <span className="text-[var(--text-muted)]">Email</span>
                <span className="font-mono-num font-bold">{createdCreds.email}</span>
              </div>
              <div className="flex justify-between gap-3">
                <span className="text-[var(--text-muted)]">Password</span>
                <span className="font-mono-num font-bold">{createdCreds.password}</span>
              </div>
            </div>
            <div className="flex justify-end gap-2">
              <Button
                variant="outline"
                icon={copiedCreds ? <Check className="h-3.5 w-3.5 text-emerald-600" /> : <Copy className="h-3.5 w-3.5" />}
                onClick={async () => {
                  const text = `MOIN EVENTS ${createdCreds.role.toUpperCase()} Login\nEmail: ${createdCreds.email}\nPassword: ${createdCreds.password}`;
                  await navigator.clipboard.writeText(text);
                  setCopiedCreds(true);
                  pushToast({ kind: 'success', title: 'Login details copied' });
                }}
              >
                {copiedCreds ? 'Copied!' : 'Copy Details'}
              </Button>
              <Button onClick={() => setCreatedCreds(null)}>Done</Button>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
