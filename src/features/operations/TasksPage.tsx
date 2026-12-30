import { useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { CheckCircle2, Circle, Plus } from 'lucide-react';
import { createTask, fetchTasks, updateTaskStatus } from '../../services/operationsFinanceService';
import { fetchEvents } from '../../services/api';
import type { EventTask } from '../../types/database';
import { useAuth } from '../../contexts/AuthContext';
import { formatDate, getErrorMessage } from '../../lib/formatters';
import { Card, CardContent } from '../../components/ui/Card';
import { Input, Select } from '../../components/ui/Input';
import { Button } from '../../components/ui/Button';
import { Badge } from '../../components/ui/Badge';
import { Modal } from '../../components/ui/Modal';
import { useToast } from '../../components/ui/Toast';

export function TasksPage({
  fixedEventId,
  allowEdit = false,
}: {
  fixedEventId?: string;
  allowEdit?: boolean;
}) {
  const queryClient = useQueryClient();
  const { profile, hasPermission } = useAuth();
  const { pushToast } = useToast();
  const canEdit = allowEdit || hasPermission('can_edit_bookings');

  const [statusFilter, setStatusFilter] = useState<'all' | EventTask['status']>('all');
  const [modalOpen, setModalOpen] = useState(false);
  const [title, setTitle] = useState('');
  const [eventId, setEventId] = useState(fixedEventId ?? '');
  const [assignee, setAssignee] = useState('');
  const [dueDate, setDueDate] = useState('');
  const [priority, setPriority] = useState<EventTask['priority']>('medium');

  const { data: tasks = [] } = useQuery({
    queryKey: ['tasks', fixedEventId ?? 'all'],
    queryFn: () => fetchTasks(fixedEventId),
  });
  const { data: events = [] } = useQuery({
    queryKey: ['events'],
    queryFn: () => fetchEvents(),
    enabled: !fixedEventId,
  });

  const filtered = tasks.filter((t) => (statusFilter === 'all' ? true : t.status === statusFilter));

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!profile) return;
    try {
      await createTask({
        event_id: fixedEventId || eventId || null,
        title,
        assigned_to_name: assignee,
        due_date: dueDate || null,
        priority,
        created_by: profile.id,
      });
      await queryClient.invalidateQueries({ queryKey: ['tasks'] });
      setModalOpen(false);
      setTitle('');
      setAssignee('');
      pushToast({ kind: 'success', title: 'Task added' });
    } catch (err) {
      pushToast({
        kind: 'error',
        title: 'Could not add task',
        description: getErrorMessage(err),
      });
    }
  };

  const toggleComplete = async (t: EventTask) => {
    if (!canEdit) return;
    const next: EventTask['status'] = t.status === 'completed' ? 'pending' : 'completed';
    await updateTaskStatus(t.id, next);
    await queryClient.invalidateQueries({ queryKey: ['tasks'] });
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value as 'all' | EventTask['status'])}
          className="w-44"
        >
          <option value="all">All Tasks</option>
          <option value="pending">Pending</option>
          <option value="in_progress">In Progress</option>
          <option value="completed">Completed</option>
          <option value="cancelled">Cancelled</option>
        </Select>
        {canEdit && (
          <Button size="sm" icon={<Plus className="h-4 w-4" />} onClick={() => setModalOpen(true)}>
            Add Task
          </Button>
        )}
      </div>

      <Card>
        <CardContent className="divide-y divide-slate-100 dark:divide-slate-800 p-0">
          {filtered.length === 0 ? (
            <p className="p-8 text-center text-xs text-slate-500">No tasks found.</p>
          ) : (
            filtered.map((t) => (
              <div key={t.id} className="flex flex-wrap items-center justify-between gap-3 px-5 py-3.5">
                <div className="flex items-start gap-3">
                  <button
                    type="button"
                    disabled={!canEdit}
                    onClick={() => void toggleComplete(t)}
                    className="mt-0.5 text-slate-400 hover:text-emerald-600 cursor-pointer"
                  >
                    {t.status === 'completed' ? (
                      <CheckCircle2 className="h-5 w-5 text-emerald-600" />
                    ) : (
                      <Circle className="h-5 w-5" />
                    )}
                  </button>
                  <div>
                    <p
                      className={`text-sm font-medium ${
                        t.status === 'completed' ? 'line-through text-slate-400' : ''
                      }`}
                    >
                      {t.title}
                    </p>
                    <p className="text-xs text-slate-500">
                      {t.event ? `${t.event.booking_ref} · ` : ''}
                      {t.assigned_to_name ? `Assigned: ${t.assigned_to_name}` : 'Unassigned'}
                      {t.due_date ? ` · Due ${formatDate(t.due_date)}` : ''}
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <Badge
                    tone={
                      t.priority === 'urgent' || t.priority === 'high'
                        ? 'rose'
                        : t.priority === 'medium'
                          ? 'amber'
                          : 'neutral'
                    }
                  >
                    {t.priority}
                  </Badge>
                  <Badge tone={t.status === 'completed' ? 'emerald' : 'neutral'}>{t.status}</Badge>
                </div>
              </div>
            ))
          )}
        </CardContent>
      </Card>

      <Modal open={modalOpen} onClose={() => setModalOpen(false)} title="Create Operational Task">
        <form onSubmit={(e) => void handleCreate(e)} className="space-y-4">
          <Input
            label="Task Title"
            required
            placeholder="e.g., Confirm brass Deksha count & delivery"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
          />
          {!fixedEventId && (
            <Select label="Linked Event (Optional)" value={eventId} onChange={(e) => setEventId(e.target.value)}>
              <option value="">General Operations</option>
              {events.map((ev) => (
                <option key={ev.id} value={ev.id}>
                  {ev.booking_ref} · {ev.title}
                </option>
              ))}
            </Select>
          )}
          <div className="grid grid-cols-2 gap-3">
            <Input
              label="Assigned To"
              placeholder="Staff / Manager name"
              value={assignee}
              onChange={(e) => setAssignee(e.target.value)}
            />
            <Input
              label="Due Date"
              type="date"
              value={dueDate}
              onChange={(e) => setDueDate(e.target.value)}
            />
          </div>
          <Select
            label="Priority"
            value={priority}
            onChange={(e) => setPriority(e.target.value as EventTask['priority'])}
          >
            <option value="low">Low</option>
            <option value="medium">Medium</option>
            <option value="high">High</option>
            <option value="urgent">Urgent</option>
          </Select>
          <div className="flex justify-end gap-2">
            <Button variant="ghost" onClick={() => setModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit">Save Task</Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
