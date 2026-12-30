import { useEffect, useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { CheckCircle2, Download, Save, Shield } from 'lucide-react';
import {
  fetchAllProfiles,
  fetchEventTypes,
  updateBusinessSettings,
  updateProfileAdmin,
} from '../../services/api';
import { exportFullBusinessBackup } from '../../services/operationsFinanceService';
import { useAuth } from '../../contexts/AuthContext';
import { getErrorMessage, getTodayDateStr } from '../../lib/formatters';
import {
  DEFAULT_MANAGER_PERMISSIONS,
  PERMISSION_DEFINITIONS,
} from '../../lib/permissions';
import type { ManagerPermissions, UserProfile, UserRole } from '../../types/database';
import { Card, CardContent, CardHeader } from '../../components/ui/Card';
import { Input } from '../../components/ui/Input';
import { Button } from '../../components/ui/Button';
import { Badge } from '../../components/ui/Badge';
import { useToast } from '../../components/ui/Toast';
import { getSupabaseClient } from '../../lib/supabase';

export function SettingsPage() {
  const queryClient = useQueryClient();
  const { settings, isOwner, profile, refreshProfile, hasPermission } = useAuth();
  const { pushToast } = useToast();

  const [businessName, setBusinessName] = useState('MOIN EVENTS');
  const [tagline, setTagline] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [address, setAddress] = useState('');
  const [dekshaRatio, setDekshaRatio] = useState(50);
  const [savingSettings, setSavingSettings] = useState(false);

  const [newEventType, setNewEventType] = useState('');
  const [selectedUser, setSelectedUser] = useState<UserProfile | null>(null);
  const [savingUser, setSavingUser] = useState(false);
  const [exportingBackup, setExportingBackup] = useState(false);

  useEffect(() => {
    if (settings) {
      setBusinessName(settings.business_name);
      setTagline(settings.tagline);
      setPhone(settings.phone ?? '');
      setEmail(settings.email ?? '');
      setAddress(settings.address ?? '');
      setDekshaRatio(settings.default_deksha_guest_ratio);
    }
  }, [settings]);

  const { data: eventTypes = [] } = useQuery({
    queryKey: ['event_types'],
    queryFn: fetchEventTypes,
  });

  const { data: profiles = [] } = useQuery({
    queryKey: ['profiles'],
    queryFn: fetchAllProfiles,
    enabled: isOwner,
  });

  const handleSaveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isOwner || !profile) return;
    setSavingSettings(true);
    try {
      await updateBusinessSettings({
        business_name: businessName,
        tagline,
        phone: phone || null,
        email: email || null,
        address: address || null,
        default_deksha_guest_ratio: dekshaRatio,
        updated_by: profile.id,
      });
      await refreshProfile();
      pushToast({ kind: 'success', title: 'Business settings saved' });
    } catch (err) {
      pushToast({
        kind: 'error',
        title: 'Could not update settings',
        description: getErrorMessage(err),
      });
    } finally {
      setSavingSettings(false);
    }
  };

  const handleAddEventType = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isOwner || !newEventType.trim()) return;
    try {
      const sb = getSupabaseClient();
      const { error } = await sb.from('event_types').insert({ name: newEventType.trim() });
      if (error) throw error;
      setNewEventType('');
      await queryClient.invalidateQueries({ queryKey: ['event_types'] });
      pushToast({ kind: 'success', title: 'Event type added' });
    } catch (err) {
      pushToast({
        kind: 'error',
        title: 'Could not add event type',
        description: getErrorMessage(err),
      });
    }
  };

  const handleSaveUserPermissions = async () => {
    if (!selectedUser || !isOwner) return;
    setSavingUser(true);
    try {
      await updateProfileAdmin(selectedUser.id, {
        role: selectedUser.role,
        is_active: selectedUser.is_active,
        permissions: selectedUser.permissions,
      });
      await queryClient.invalidateQueries({ queryKey: ['profiles'] });
      pushToast({
        kind: 'success',
        title: `Updated permissions for ${selectedUser.full_name}`,
      });
    } catch (err) {
      pushToast({
        kind: 'error',
        title: 'Failed to update user',
        description: getErrorMessage(err),
      });
    } finally {
      setSavingUser(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Business Settings */}
      <Card>
        <CardHeader
          title="Business Profile & Defaults"
          subtitle="MOIN EVENTS branding used across internal operations and customer presentations."
        />
        <CardContent>
          <form onSubmit={(e) => void handleSaveSettings(e)} className="space-y-4">
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
              <Input
                label="Business Name"
                disabled={!isOwner}
                value={businessName}
                onChange={(e) => setBusinessName(e.target.value)}
              />
              <Input
                label="Tagline"
                disabled={!isOwner}
                value={tagline}
                onChange={(e) => setTagline(e.target.value)}
              />
              <Input
                label="Business Phone"
                disabled={!isOwner}
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
              />
              <Input
                label="Business Email"
                type="email"
                disabled={!isOwner}
                value={email}
                onChange={(e) => setEmail(e.target.value)}
              />
              <Input
                label="Address"
                disabled={!isOwner}
                value={address}
                onChange={(e) => setAddress(e.target.value)}
              />
              <Input
                label="Default Guests per Deksha"
                type="number"
                min={1}
                disabled={!isOwner}
                value={dekshaRatio}
                onChange={(e) => setDekshaRatio(Number(e.target.value))}
              />
            </div>
            {isOwner && (
              <div className="flex justify-end">
                <Button
                  type="submit"
                  loading={savingSettings}
                  icon={<Save className="h-4 w-4" />}
                >
                  Save Business Settings
                </Button>
              </div>
            )}
          </form>
        </CardContent>
      </Card>

      {/* Event Types */}
      <Card>
        <CardHeader
          title="Configured Event Types"
          subtitle="Available event categories for Quick Bookings and Templates."
        />
        <CardContent className="space-y-4">
          <div className="flex flex-wrap gap-2">
            {eventTypes.map((et) => (
              <Badge key={et.id} tone={et.is_active ? 'amber' : 'neutral'}>
                <span>{et.name}</span>
                {isOwner && (
                  <button
                    type="button"
                    aria-label={`Remove ${et.name}`}
                    onClick={async () => {
                      try {
                        const sb = getSupabaseClient();
                        const { error } = await sb.from('event_types').delete().eq('id', et.id);
                        if (error) throw error;
                        await queryClient.invalidateQueries({ queryKey: ['event_types'] });
                        pushToast({ kind: 'info', title: `"${et.name}" removed` });
                      } catch (err) {
                        pushToast({
                          kind: 'error',
                          title: 'Could not remove event type',
                          description: getErrorMessage(err),
                        });
                      }
                    }}
                    className="ml-1.5 text-xs opacity-60 hover:opacity-100 hover:text-rose-600 cursor-pointer"
                  >
                    ×
                  </button>
                )}
              </Badge>
            ))}
          </div>
          {isOwner && (
            <form onSubmit={(e) => void handleAddEventType(e)} className="flex max-w-sm gap-2">
              <Input
                placeholder="Add new event type..."
                value={newEventType}
                onChange={(e) => setNewEventType(e.target.value)}
              />
              <Button type="submit" variant="outline">
                Add
              </Button>
            </form>
          )}
        </CardContent>
      </Card>

      {/* Owner Pending Access Requests */}
      {isOwner && profiles.some((u) => !u.is_active) && (
        <Card>
          <CardHeader
            title={`Pending Access Requests (${profiles.filter((u) => !u.is_active).length})`}
            subtitle="Approve newly registered Manager, Staff, or Presenter accounts to grant access."
          />
          <CardContent className="divide-y divide-[var(--border-subtle)]">
            {profiles
              .filter((u) => !u.is_active)
              .map((u) => (
                <div
                  key={u.id}
                  className="flex flex-wrap items-center justify-between gap-3 py-3"
                >
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <p className="text-sm font-semibold">{u.full_name}</p>
                      <Badge tone="amber">{u.role}</Badge>
                      <Badge tone="rose">Pending</Badge>
                    </div>
                    <p className="text-xs text-[var(--text-muted)]">
                      {u.email}
                      {u.phone ? ` · ${u.phone}` : ''}
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <Button
                      size="sm"
                      icon={<CheckCircle2 className="h-3.5 w-3.5" />}
                      onClick={async () => {
                        try {
                          await updateProfileAdmin(u.id, { is_active: true });
                          await queryClient.invalidateQueries({ queryKey: ['profiles'] });
                          pushToast({
                            kind: 'success',
                            title: `${u.full_name} approved as ${u.role}`,
                          });
                        } catch (err) {
                          pushToast({
                            kind: 'error',
                            title: 'Approval failed',
                            description: getErrorMessage(err),
                          });
                        }
                      }}
                    >
                      Approve &amp; Activate
                    </Button>
                  </div>
                </div>
              ))}
          </CardContent>
        </Card>
      )}

      {/* Owner User & Permissions Management */}
      {isOwner && (
        <Card>
          <CardHeader
            title="User Accounts & Manager Permissions"
            subtitle="Control which managers are active and grant/revoke sensitive operational permissions enforced by database RLS."
          />
          <CardContent className="grid grid-cols-1 gap-6 lg:grid-cols-12">
            <div className="space-y-2 lg:col-span-5">
              {profiles.map((u) => (
                <button
                  key={u.id}
                  type="button"
                  onClick={() =>
                    setSelectedUser({
                      ...u,
                      permissions: { ...DEFAULT_MANAGER_PERMISSIONS, ...u.permissions },
                    })
                  }
                  className={`flex w-full items-center justify-between rounded-xl border p-3 text-left transition-colors cursor-pointer ${
                    selectedUser?.id === u.id
                      ? 'border-amber-600 bg-amber-50/70 dark:bg-amber-950/30'
                      : 'border-slate-200 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800/50'
                  }`}
                >
                  <div>
                    <p className="text-sm font-semibold">{u.full_name}</p>
                    <p className="text-xs text-slate-500">{u.email}</p>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <Badge tone={u.role === 'owner' ? 'amber' : 'blue'}>{u.role}</Badge>
                    <Badge tone={u.is_active ? 'emerald' : 'rose'}>
                      {u.is_active ? 'Active' : 'Inactive'}
                    </Badge>
                  </div>
                </button>
              ))}
            </div>

            <div className="lg:col-span-7">
              {!selectedUser ? (
                <div className="flex h-full items-center justify-center rounded-xl border border-dashed border-slate-300 dark:border-slate-700 p-8 text-xs text-slate-500">
                  Select a user on the left to review or edit their role and permissions.
                </div>
              ) : (
                <div className="space-y-4 rounded-xl border border-slate-200 dark:border-slate-800 p-4">
                  <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 dark:border-slate-800 pb-3">
                    <div className="flex items-center gap-2">
                      <Shield className="h-4 w-4 text-amber-600" />
                      <div>
                        <p className="text-sm font-bold">{selectedUser.full_name}</p>
                        <p className="text-xs text-slate-500">{selectedUser.email}</p>
                      </div>
                    </div>
                    <div className="flex items-center gap-3">
                      <select
                        value={selectedUser.role}
                        onChange={(e) =>
                          setSelectedUser({
                            ...selectedUser,
                            role: e.target.value as UserRole,
                          })
                        }
                        className="rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-2.5 py-1 text-xs"
                      >
                        <option value="owner">Owner</option>
                        <option value="manager">Manager</option>
                        <option value="staff">Staff (Allocations &amp; Wallet Only)</option>
                        <option value="presenter">Customer Presenter (Showcase &amp; 3D Plate Only)</option>
                      </select>
                      <label className="flex items-center gap-1.5 text-xs font-medium cursor-pointer">
                        <input
                          type="checkbox"
                          checked={selectedUser.is_active}
                          onChange={(e) =>
                            setSelectedUser({ ...selectedUser, is_active: e.target.checked })
                          }
                        />
                        Active
                      </label>
                    </div>
                  </div>

                  {selectedUser.role === 'owner' ? (
                    <p className="text-xs text-amber-700 dark:text-amber-400">
                      Owners automatically hold all business permissions.
                    </p>
                  ) : selectedUser.role === 'staff' ? (
                    <div className="rounded-xl border border-emerald-200 dark:border-emerald-900/60 bg-emerald-50/70 dark:bg-emerald-950/30 p-4 text-xs text-emerald-900 dark:text-emerald-200 space-y-1">
                      <p className="font-semibold">Staff Portal Access Only</p>
                      <p>
                        When signed in via the <strong>Staff Login</strong>, this user can only see their own event allocations, wallet balance, salary credits, Vadakam advances, and personal details. Match their email or phone in the Staff Directory to link their wallet.
                      </p>
                    </div>
                  ) : selectedUser.role === 'presenter' ? (
                    <div className="rounded-xl border border-amber-200 dark:border-amber-900/60 bg-amber-50/70 dark:bg-amber-950/30 p-4 text-xs text-amber-900 dark:text-amber-200 space-y-1">
                      <p className="font-semibold">Customer Presentation Portal Access</p>
                      <p>
                        When signed in via the <strong>Customer Presentation Login</strong>, this account opens only the visual Client Presentation Lounge (Menus, Stages, Decor, 3D Craft My Plate, and Event Cart). Internal costs, staff salaries, Vadakam, vendors, and expenses remain strictly hidden.
                      </p>
                    </div>
                  ) : (
                    <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                      {PERMISSION_DEFINITIONS.map((perm) => (
                        <label
                          key={perm.key}
                          className="flex items-start gap-2.5 rounded-lg border border-slate-100 dark:border-slate-800 p-2.5 text-xs cursor-pointer hover:bg-slate-50 dark:hover:bg-slate-800/40"
                        >
                          <input
                            type="checkbox"
                            className="mt-0.5"
                            checked={Boolean(selectedUser.permissions[perm.key])}
                            onChange={(e) =>
                              setSelectedUser({
                                ...selectedUser,
                                permissions: {
                                  ...selectedUser.permissions,
                                  [perm.key]: e.target.checked,
                                } as ManagerPermissions,
                              })
                            }
                          />
                          <div>
                            <p className="font-semibold text-slate-800 dark:text-slate-200">
                              {perm.label}{' '}
                              {perm.sensitive && (
                                <span className="text-[10px] font-normal text-rose-600">
                                  (Sensitive)
                                </span>
                              )}
                            </p>
                            <p className="text-[11px] text-slate-500">{perm.description}</p>
                          </div>
                        </label>
                      ))}
                    </div>
                  )}

                  <div className="flex justify-end pt-2">
                    <Button
                      loading={savingUser}
                      icon={<Save className="h-4 w-4" />}
                      onClick={() => void handleSaveUserPermissions()}
                    >
                      Save User Access
                    </Button>
                  </div>
                </div>
              )}
            </div>
          </CardContent>
        </Card>
      )}

      {hasPermission('can_export_backups') && (
        <Card>
          <CardHeader
            title="Database Backup & Recovery"
            subtitle="Download a full JSON snapshot of live business tables and Storage file references (restricted to authorized Owner/Managers)."
          />
          <CardContent className="flex flex-wrap items-center justify-between gap-4">
            <p className="text-xs text-slate-600 dark:text-slate-300 max-w-xl">
              Primary data lives in Supabase PostgreSQL. Use this export for periodic offline
              backups, and see <code className="font-mono">docs/backup-and-recovery.md</code>{' '}
              for full <code className="font-mono">pg_dump</code> / restore commands.
            </p>
            <Button
              variant="outline"
              loading={exportingBackup}
              icon={<Download className="h-4 w-4" />}
              onClick={async () => {
                setExportingBackup(true);
                try {
                  const snapshot = await exportFullBusinessBackup();
                  const blob = new Blob([JSON.stringify(snapshot, null, 2)], {
                    type: 'application/json',
                  });
                  const url = URL.createObjectURL(blob);
                  const a = document.createElement('a');
                  a.href = url;
                  a.download = `moin-events-backup-${getTodayDateStr()}.json`;
                  a.click();
                  URL.revokeObjectURL(url);
                  pushToast({
                    kind: 'success',
                    title: 'Backup downloaded',
                    description: `Exported ${Object.keys(snapshot.tables).length} database tables.`,
                  });
                } catch (err) {
                  pushToast({
                    kind: 'error',
                    title: 'Backup export failed',
                    description: getErrorMessage(err),
                  });
                } finally {
                  setExportingBackup(false);
                }
              }}
            >
              Download Full JSON Backup
            </Button>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
