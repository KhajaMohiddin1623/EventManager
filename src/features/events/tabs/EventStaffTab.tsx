import { useMemo, useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { AlertTriangle, Plus, ShieldAlert, Sparkles } from 'lucide-react';
import {
  allocateStaffToEvent,
  fetchStaffAllocations,
  fetchStaffMembers,
} from '../../../services/staffService';
import type { EventRecord } from '../../../types/database';
import { useAuth } from '../../../contexts/AuthContext';
import { formatCurrency, getErrorMessage } from '../../../lib/formatters';
import { recommendStaffForEvent } from '../../../lib/recommendations';
import { Card, CardContent, CardHeader } from '../../../components/ui/Card';
import { Input, Select } from '../../../components/ui/Input';
import { Button } from '../../../components/ui/Button';
import { Badge } from '../../../components/ui/Badge';
import { Modal } from '../../../components/ui/Modal';
import { useToast } from '../../../components/ui/Toast';

export function EventStaffTab({
  event,
  allowEdit = false,
}: {
  event: EventRecord;
  allowEdit?: boolean;
}) {
  const queryClient = useQueryClient();
  const { settings, hasPermission } = useAuth();
  const { pushToast } = useToast();

  const canManage = allowEdit || hasPermission('can_manage_staff');
  const canOverride = hasPermission('can_override_staff_conflicts');
  const symbol = settings?.currency_symbol ?? '₹';
  const code = settings?.currency_code ?? 'INR';

  const [staffId, setStaffId] = useState('');
  const [roleOnEvent, setRoleOnEvent] = useState('');
  const [daysWorked, setDaysWorked] = useState(1);
  const [dekshaCount, setDekshaCount] = useState(event.deksha_count);
  const [conflictMessage, setConflictMessage] = useState<string | null>(null);
  const [overrideReason, setOverrideReason] = useState('');

  const { data: staffMembers = [] } = useQuery({
    queryKey: ['staff_members'],
    queryFn: fetchStaffMembers,
  });
  const { data: allocations = [] } = useQuery({
    queryKey: ['staff_allocations', event.id],
    queryFn: () => fetchStaffAllocations(event.id),
  });
  const { data: allAllocations = [] } = useQuery({
    queryKey: ['staff_allocations', 'all'],
    queryFn: () => fetchStaffAllocations(),
  });

  const staffRecs = useMemo(
    () =>
      recommendStaffForEvent({
        eventDate: event.event_date,
        guestCount: event.guest_count,
        defaultDekshaRatio: settings?.default_deksha_guest_ratio ?? 50,
        staff: staffMembers,
        allAllocations,
        currentEventId: event.id,
      }),
    [event.event_date, event.guest_count, event.id, settings?.default_deksha_guest_ratio, staffMembers, allAllocations]
  );

  const handleAssign = async (override = false) => {
    const targetStaffId = staffId || staffMembers.find((s) => s.is_active)?.id;
    if (!targetStaffId) return;
    try {
      await allocateStaffToEvent({
        eventId: event.id,
        staffId: targetStaffId,
        roleOnEvent,
        daysWorked,
        dekshaCount,
        overrideConflict: override,
        overrideReason: override ? overrideReason : undefined,
      });
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ['staff_allocations', event.id] }),
        queryClient.invalidateQueries({ queryKey: ['staff_allocations', 'all'] }),
      ]);
      setConflictMessage(null);
      setOverrideReason('');
      setRoleOnEvent('');
      pushToast({
        kind: 'success',
        title: override ? 'Staff assigned with conflict override' : 'Staff assigned to event',
      });
    } catch (err) {
      const msg = getErrorMessage(err, 'Allocation failed');
      if (msg.includes('STAFF_CONFLICT')) {
        setConflictMessage(msg.replace('STAFF_CONFLICT:', '').trim());
      } else {
        pushToast({ kind: 'error', title: 'Allocation error', description: msg });
      }
    }
  };

  return (
    <div className="space-y-4">
      <Card>
        <CardHeader
          title="Staff Allocation & Saved-DB Conflict Detection"
          subtitle={`Event Date: ${event.event_date} · Guests: ${event.guest_count} · Deksha: ${event.deksha_count}`}
        />
        <CardContent className="space-y-4">
          {canManage && staffRecs.candidates.length > 0 && (
            <div className="rounded-xl border border-amber-200 dark:border-amber-900/60 bg-amber-50/50 dark:bg-amber-950/30 p-3 space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                <span className="inline-flex items-center gap-1.5 font-semibold text-amber-800 dark:text-amber-300">
                  <Sparkles className="h-3.5 w-3.5" /> AI Crew &amp; Deksha Recommender
                </span>
                <span className="text-slate-600 dark:text-slate-300">
                  Suggested Deksha Count: <strong>{staffRecs.suggestedDekshaCount}</strong> (based on{' '}
                  {event.guest_count} guests)
                </span>
              </div>
              <div className="flex flex-wrap gap-2">
                {staffRecs.candidates.slice(0, 6).map((c) => (
                  <button
                    key={c.staff.id}
                    type="button"
                    onClick={() => {
                      setStaffId(c.staff.id);
                      setRoleOnEvent(c.staff.primary_role);
                      if (dekshaCount === 0) setDekshaCount(staffRecs.suggestedDekshaCount);
                    }}
                    className={`rounded-full border px-3 py-1 text-xs font-medium cursor-pointer ${
                      c.hasConflict
                        ? 'border-rose-200 bg-rose-50 text-rose-700 dark:border-rose-900 dark:bg-rose-950/40 dark:text-rose-300'
                        : 'border-emerald-200 bg-emerald-50 text-emerald-800 dark:border-emerald-900 dark:bg-emerald-950/40 dark:text-emerald-300'
                    }`}
                  >
                    {c.staff.full_name} · {c.staff.primary_role} ({c.staff.language_preference})
                    {c.hasConflict ? ' · Busy on date' : ' · Available'}
                  </button>
                ))}
              </div>
            </div>
          )}
          {canManage && (
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-5 items-end">
              <Select
                label="Staff Member"
                value={staffId}
                onChange={(e) => setStaffId(e.target.value)}
              >
                <option value="">Select active staff...</option>
                {staffMembers
                  .filter((s) => s.is_active)
                  .map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.full_name} ({s.primary_role} · {s.language_preference})
                    </option>
                  ))}
              </Select>
              <Input
                label="Role on Event"
                placeholder="e.g., Head Cook"
                value={roleOnEvent}
                onChange={(e) => setRoleOnEvent(e.target.value)}
              />
              <Input
                label="Days Worked"
                type="number"
                step="0.5"
                min={0.5}
                value={daysWorked}
                onChange={(e) => setDaysWorked(Number(e.target.value))}
              />
              <Input
                label="Deksha Count"
                type="number"
                min={0}
                value={dekshaCount}
                onChange={(e) => setDekshaCount(Number(e.target.value))}
              />
              <Button icon={<Plus className="h-4 w-4" />} onClick={() => void handleAssign(false)}>
                Assign Staff
              </Button>
            </div>
          )}

          {allocations.length === 0 ? (
            <p className="py-6 text-center text-xs text-slate-500">
              No staff assigned to this event yet.
            </p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-slate-100 dark:border-slate-800 uppercase text-slate-500">
                  <tr>
                    <th className="py-2.5 pr-4">Staff</th>
                    <th className="py-2.5 pr-4">Role</th>
                    <th className="py-2.5 pr-4">Days / Deksha</th>
                    <th className="py-2.5 pr-4">Rate Snapshot</th>
                    <th className="py-2.5">Status / Conflict</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {allocations.map((a) => (
                    <tr key={a.id}>
                      <td className="py-3 pr-4">
                        <p className="font-semibold text-sm">{a.staff?.full_name}</p>
                        <p className="text-slate-500">
                          {a.staff?.phone} · {a.staff?.language_preference}
                        </p>
                      </td>
                      <td className="py-3 pr-4">{a.role_on_event}</td>
                      <td className="py-3 pr-4 font-mono-num">
                        {a.days_worked}d / {a.deksha_count} deksha
                      </td>
                      <td className="py-3 pr-4 font-mono-num">
                        {formatCurrency(a.daily_rate_snapshot, symbol, code)} ({a.rate_mode_snapshot})
                      </td>
                      <td className="py-3">
                        <div className="flex flex-wrap gap-1.5">
                          <Badge tone="emerald">{a.status}</Badge>
                          {a.conflict_overridden && (
                            <Badge tone="amber">
                              <AlertTriangle className="h-3 w-3" /> Overridden: {a.override_reason}
                            </Badge>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Conflict Override Modal */}
      <Modal
        open={Boolean(conflictMessage)}
        onClose={() => setConflictMessage(null)}
        title="Staff Scheduling Conflict Detected"
      >
        <div className="space-y-4">
          <div className="flex items-start gap-3 rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs text-amber-900 dark:border-amber-900 dark:bg-amber-950/50 dark:text-amber-200">
            <ShieldAlert className="h-5 w-5 shrink-0 text-amber-600" />
            <p>{conflictMessage}</p>
          </div>
          {canOverride ? (
            <>
              <Input
                label="Authorized Override Reason (Recorded in Audit Log)"
                required
                placeholder="e.g., Split shift: morning event finishes before evening service"
                value={overrideReason}
                onChange={(e) => setOverrideReason(e.target.value)}
              />
              <div className="flex justify-end gap-2">
                <Button variant="ghost" onClick={() => setConflictMessage(null)}>
                  Cancel
                </Button>
                <Button
                  variant="danger"
                  disabled={!overrideReason.trim()}
                  onClick={() => void handleAssign(true)}
                >
                  Override Conflict &amp; Assign
                </Button>
              </div>
            </>
          ) : (
            <p className="text-xs text-rose-600">
              You do not have permission (`can_override_staff_conflicts`) to override staff conflicts.
            </p>
          )}
        </div>
      </Modal>
    </div>
  );
}
