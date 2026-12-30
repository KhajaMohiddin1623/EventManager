import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { AlertTriangle, BellRing, CheckCircle2, UserPlus } from 'lucide-react';
import { fetchAllProfiles, fetchEvents, updateProfileAdmin } from '../../services/api';
import { fetchVadakamRequests } from '../../services/staffService';
import {
  fetchPartnerAssignments,
  fetchTasks,
} from '../../services/operationsFinanceService';
import { useAuth } from '../../contexts/AuthContext';
import { formatDate, getErrorMessage, getTodayDateStr } from '../../lib/formatters';
import { Card, CardContent, CardHeader } from '../../components/ui/Card';
import { Badge } from '../../components/ui/Badge';
import { Button } from '../../components/ui/Button';
import { useToast } from '../../components/ui/Toast';
import { assessPaymentRisk } from '../../lib/recommendations';

export function NotificationsPage() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { isOwner } = useAuth();
  const { pushToast } = useToast();
  const [approvingId, setApprovingId] = useState<string | null>(null);
  const [todayStr] = useState(() => getTodayDateStr());

  const { data: events = [] } = useQuery({ queryKey: ['events'], queryFn: () => fetchEvents() });
  const { data: vadakam = [] } = useQuery({ queryKey: ['vadakam_requests'], queryFn: fetchVadakamRequests });
  const { data: partners = [] } = useQuery({ queryKey: ['partner_assignments'], queryFn: () => fetchPartnerAssignments() });
  const { data: tasks = [] } = useQuery({ queryKey: ['tasks', 'all'], queryFn: () => fetchTasks() });
  const { data: profiles = [] } = useQuery({
    queryKey: ['profiles'],
    queryFn: fetchAllProfiles,
    enabled: isOwner,
  });

  const pendingUsers = useMemo(
    () => (isOwner ? profiles.filter((u) => !u.is_active) : []),
    [isOwner, profiles]
  );

  const handleQuickApprove = async (userId: string, fullName: string, role: string) => {
    setApprovingId(userId);
    try {
      await updateProfileAdmin(userId, { is_active: true });
      await queryClient.invalidateQueries({ queryKey: ['profiles'] });
      pushToast({ kind: 'success', title: `${fullName} approved as ${role}` });
    } catch (err) {
      pushToast({
        kind: 'error',
        title: 'Approval failed',
        description: getErrorMessage(err),
      });
    } finally {
      setApprovingId(null);
    }
  };

  const alerts = useMemo(() => {
    const list: Array<{ id: string; category: string; title: string; detail: string; to: string; tone: 'rose' | 'amber' | 'blue' }> = [];

    for (const v of vadakam) {
      if (v.status === 'pending') {
        list.push({
          id: `vad-${v.id}`,
          category: 'Vadakam Approval',
          title: `Pending Vadakam: ${v.staff?.full_name}`,
          detail: `Requested ₹${v.amount} · ${v.reason}`,
          to: '/salaries',
          tone: 'amber',
        });
      }
    }

    for (const p of partners) {
      if (p.confirmation_status === 'unassigned' || p.confirmation_status === 'requested') {
        list.push({
          id: `par-${p.id}`,
          category: 'Unconfirmed Partner',
          title: `${p.service_name} (${p.partner?.company_name})`,
          detail: `Booking ${p.event?.booking_ref} · Status: ${p.confirmation_status}`,
          to: p.event_id ? `/events/${p.event_id}` : '/partners',
          tone: 'amber',
        });
      }
    }

    for (const ev of events) {
      if (ev.booking_status === 'cancelled') continue;
      const risk = assessPaymentRisk(ev, todayStr);
      if (risk) {
        list.push({
          id: `pay-${ev.id}`,
          category: risk.riskLevel === 'high' ? 'High Payment Risk' : 'Payment Reminder',
          title: `${ev.booking_ref}: ${ev.customer?.full_name ?? ev.title}`,
          detail: risk.reason,
          to: `/events/${ev.id}?tab=payments`,
          tone: risk.riskLevel === 'high' ? 'rose' : 'amber',
        });
      }
      if (ev.event_date < todayStr && ev.booking_status === 'confirmed') {
        list.push({
          id: `close-${ev.id}`,
          category: 'Closure Pending',
          title: `Past Event Not Closed: ${ev.booking_ref}`,
          detail: `${ev.title} (${formatDate(ev.event_date)}) requires closure checklist completion`,
          to: `/events/${ev.id}?tab=closure`,
          tone: 'blue',
        });
      }
    }

    for (const t of tasks) {
      if (t.status === 'pending' && t.due_date && t.due_date <= todayStr) {
        list.push({
          id: `tsk-${t.id}`,
          category: 'Task Due',
          title: t.title,
          detail: `Due ${formatDate(t.due_date)} ${t.event ? `· ${t.event.booking_ref}` : ''}`,
          to: t.event_id ? `/events/${t.event_id}?tab=tasks` : '/tasks',
          tone: 'amber',
        });
      }
    }

    return list;
  }, [vadakam, partners, events, tasks, todayStr]);

  return (
    <Card>
      <CardHeader
        title="Operational Alerts & Notifications"
        subtitle="Real-time checks across payments, Vadakam approvals, partner confirmations, tasks, and event closures."
      />
      <CardContent className="space-y-4">
        {pendingUsers.length > 0 && (
          <div className="space-y-2.5">
            <p className="text-xs font-semibold uppercase tracking-wider text-rose-600 dark:text-rose-400">
              Pending Registration Requests ({pendingUsers.length})
            </p>
            {pendingUsers.map((u) => (
              <div
                key={`req-${u.id}`}
                className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-champagne-200 dark:border-champagne-900/60 bg-champagne-50/60 dark:bg-champagne-950/20 p-3.5"
              >
                <button
                  type="button"
                  onClick={() => navigate('/settings')}
                  className="flex items-start gap-3 text-left cursor-pointer"
                >
                  <UserPlus className="mt-0.5 h-4 w-4 shrink-0 text-champagne-600 dark:text-champagne-400" />
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <p className="text-sm font-semibold">{u.full_name}</p>
                      <Badge tone="blue">{u.role}</Badge>
                      <Badge tone="rose">Access Request</Badge>
                    </div>
                    <p className="text-xs text-[var(--text-muted)]">
                      {u.email}
                      {u.phone ? ` · ${u.phone}` : ''}
                    </p>
                  </div>
                </button>
                <Button
                  size="sm"
                  loading={approvingId === u.id}
                  icon={<CheckCircle2 className="h-3.5 w-3.5" />}
                  onClick={() => void handleQuickApprove(u.id, u.full_name, u.role)}
                >
                  Approve &amp; Activate
                </Button>
              </div>
            ))}
          </div>
        )}

        {alerts.length === 0 && pendingUsers.length === 0 ? (
          <div className="py-12 text-center text-sm text-slate-500">
            <CheckCircle2 className="mx-auto mb-2 h-8 w-8 text-emerald-600" />
            All operational checks are clear.
          </div>
        ) : (
          <div className="space-y-2.5">
            {alerts.map((a) => (
              <button
                key={a.id}
                type="button"
                onClick={() => navigate(a.to)}
                className="flex w-full items-center justify-between gap-4 rounded-xl border border-slate-200 dark:border-stone-800 p-3.5 text-left hover:bg-slate-50 dark:hover:bg-stone-800/50 cursor-pointer"
              >
                <div className="flex items-start gap-3">
                  {a.tone === 'rose' ? (
                    <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-rose-600" />
                  ) : (
                    <BellRing className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
                  )}
                  <div>
                    <p className="text-sm font-semibold">{a.title}</p>
                    <p className="text-xs text-slate-500">{a.detail}</p>
                  </div>
                </div>
                <Badge tone={a.tone}>{a.category}</Badge>
              </button>
            ))}
          </div>
        )}
      </CardContent>
    </Card>
  );
}
