import { useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Clock, Plus, Trash2 } from 'lucide-react';
import {
  addEventScheduleItem,
  deleteEventScheduleItem,
  fetchEventSchedule,
} from '../../../services/catalogService';
import type { EventRecord } from '../../../types/database';
import { formatTime, getErrorMessage } from '../../../lib/formatters';
import { useAuth } from '../../../contexts/AuthContext';
import { Card, CardContent, CardHeader } from '../../../components/ui/Card';
import { Input } from '../../../components/ui/Input';
import { Button } from '../../../components/ui/Button';
import { useToast } from '../../../components/ui/Toast';

export function EventScheduleTab({
  event,
  allowEdit = false,
}: {
  event: EventRecord;
  allowEdit?: boolean;
}) {
  const queryClient = useQueryClient();
  const { hasPermission } = useAuth();
  const { pushToast } = useToast();
  const canEdit = allowEdit || hasPermission('can_edit_bookings');

  const [timeSlot, setTimeSlot] = useState('09:00');
  const [title, setTitle] = useState('');
  const [role, setRole] = useState('');
  const [description, setDescription] = useState('');

  const { data: schedule = [] } = useQuery({
    queryKey: ['event_schedule', event.id],
    queryFn: () => fetchEventSchedule(event.id),
  });

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;
    try {
      await addEventScheduleItem({
        event_id: event.id,
        time_slot: timeSlot,
        title,
        responsible_role: role,
        description,
      });
      setTitle('');
      setRole('');
      setDescription('');
      await queryClient.invalidateQueries({ queryKey: ['event_schedule', event.id] });
      pushToast({ kind: 'success', title: 'Schedule milestone added' });
    } catch (err) {
      pushToast({
        kind: 'error',
        title: 'Failed to add milestone',
        description: getErrorMessage(err, 'Could not add schedule milestone.'),
      });
    }
  };

  return (
    <Card>
      <CardHeader
        title="Event Run-of-Show Schedule"
        subtitle="Chronological execution timeline for setup, catering service, and event milestones."
      />
      <CardContent className="space-y-5">
        {canEdit && (
          <form onSubmit={(e) => void handleAdd(e)} className="grid grid-cols-1 gap-3 sm:grid-cols-4 items-end">
            <Input
              label="Time"
              type="time"
              required
              value={timeSlot}
              onChange={(e) => setTimeSlot(e.target.value)}
            />
            <Input
              label="Milestone Title"
              required
              placeholder="e.g., Kitchen setup & breakfast prep"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
            />
            <Input
              label="Responsible Role"
              placeholder="e.g., Head Chef / Stage Lead"
              value={role}
              onChange={(e) => setRole(e.target.value)}
            />
            <Button type="submit" icon={<Plus className="h-4 w-4" />}>
              Add Slot
            </Button>
          </form>
        )}

        {schedule.length === 0 ? (
          <p className="py-8 text-center text-xs text-slate-500">
            No schedule items recorded yet.
          </p>
        ) : (
          <div className="divide-y divide-slate-100 dark:divide-slate-800 rounded-xl border border-slate-200 dark:border-slate-800">
            {schedule.map((item) => (
              <div key={item.id} className="flex items-center justify-between gap-4 p-3.5">
                <div className="flex items-center gap-3">
                  <span className="inline-flex items-center gap-1 rounded-md bg-amber-50 dark:bg-amber-950/60 px-2.5 py-1 font-mono-num text-xs font-semibold text-amber-800 dark:text-amber-300">
                    <Clock className="h-3.5 w-3.5" />
                    {formatTime(item.time_slot)}
                  </span>
                  <div>
                    <p className="text-sm font-semibold">{item.title}</p>
                    {item.responsible_role && (
                      <p className="text-xs text-slate-500">Lead: {item.responsible_role}</p>
                    )}
                  </div>
                </div>
                {canEdit && (
                  <button
                    type="button"
                    onClick={() =>
                      void deleteEventScheduleItem(item.id).then(() =>
                        queryClient.invalidateQueries({ queryKey: ['event_schedule', event.id] })
                      )
                    }
                    className="text-slate-400 hover:text-rose-600 cursor-pointer"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                )}
              </div>
            ))}
          </div>
        )}
      </CardContent>
    </Card>
  );
}
