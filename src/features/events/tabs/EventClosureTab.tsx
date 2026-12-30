import { useQuery, useQueryClient } from '@tanstack/react-query';
import { CheckCircle2, Circle, LockKeyhole } from 'lucide-react';
import {
  fetchEventClosureItems,
  initializeDefaultClosureChecklist,
  toggleClosureItem,
} from '../../../services/operationsFinanceService';
import { updateEvent } from '../../../services/api';
import type { EventRecord } from '../../../types/database';
import { useAuth } from '../../../contexts/AuthContext';
import { getErrorMessage } from '../../../lib/formatters';
import { Card, CardContent, CardHeader } from '../../../components/ui/Card';
import { Button } from '../../../components/ui/Button';
import { useToast } from '../../../components/ui/Toast';

export function EventClosureTab({
  event,
  allowEdit = false,
}: {
  event: EventRecord;
  allowEdit?: boolean;
}) {
  const queryClient = useQueryClient();
  const { profile, hasPermission } = useAuth();
  const { pushToast } = useToast();
  const canEdit = allowEdit || hasPermission('can_edit_bookings');

  const { data: items = [] } = useQuery({
    queryKey: ['event_closure', event.id],
    queryFn: () => fetchEventClosureItems(event.id),
  });

  const allCompleted = items.length > 0 && items.every((i) => i.is_completed);

  const handleInit = async () => {
    try {
      await initializeDefaultClosureChecklist(event.id);
      await queryClient.invalidateQueries({ queryKey: ['event_closure', event.id] });
      pushToast({ kind: 'success', title: 'Closure checklist initialized' });
    } catch (err) {
      pushToast({
        kind: 'error',
        title: 'Could not initialize checklist',
        description: getErrorMessage(err),
      });
    }
  };

  const handleCloseEvent = async () => {
    if (!profile) return;
    try {
      await updateEvent(event.id, { booking_status: 'completed', updated_by: profile.id });
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ['event', event.id] }),
        queryClient.invalidateQueries({ queryKey: ['events'] }),
      ]);
      pushToast({ kind: 'success', title: `Booking ${event.booking_ref} marked Completed` });
    } catch (err) {
      pushToast({
        kind: 'error',
        title: 'Could not close event',
        description: getErrorMessage(err),
      });
    }
  };

  return (
    <Card>
      <CardHeader
        title="Event Closure Checklist"
        subtitle="Verify kitchen stock returns, partner settlements, staff Deksha counts, and final payments before closing."
        action={
          canEdit &&
          items.length === 0 && (
            <Button size="sm" onClick={() => void handleInit()}>
              Initialize Checklist
            </Button>
          )
        }
      />
      <CardContent className="space-y-4">
        {items.length === 0 ? (
          <p className="py-8 text-center text-xs text-slate-500">
            Click &ldquo;Initialize Checklist&rdquo; to load standard MOIN EVENTS closure steps.
          </p>
        ) : (
          <>
            <div className="divide-y divide-slate-100 dark:divide-slate-800 rounded-xl border border-slate-200 dark:border-slate-800">
              {items.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  disabled={!canEdit || !profile}
                  onClick={() => {
                    if (!profile) return;
                    void toggleClosureItem(item.id, !item.is_completed, profile.id).then(() =>
                      queryClient.invalidateQueries({ queryKey: ['event_closure', event.id] })
                    );
                  }}
                  className="flex w-full items-center gap-3 px-4 py-3 text-left text-sm hover:bg-slate-50 dark:hover:bg-slate-800/40 cursor-pointer"
                >
                  {item.is_completed ? (
                    <CheckCircle2 className="h-5 w-5 shrink-0 text-emerald-600" />
                  ) : (
                    <Circle className="h-5 w-5 shrink-0 text-slate-400" />
                  )}
                  <span className={item.is_completed ? 'line-through text-slate-400' : ''}>
                    {item.label}
                  </span>
                </button>
              ))}
            </div>

            {canEdit && event.booking_status !== 'completed' && (
              <div className="flex justify-end">
                <Button
                  disabled={!allCompleted}
                  icon={<LockKeyhole className="h-4 w-4" />}
                  onClick={() => void handleCloseEvent()}
                >
                  Complete &amp; Close Event
                </Button>
              </div>
            )}
          </>
        )}
      </CardContent>
    </Card>
  );
}
