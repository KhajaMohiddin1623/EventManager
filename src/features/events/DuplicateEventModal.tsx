import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { format } from 'date-fns';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Modal } from '../../components/ui/Modal';
import { Input, Select } from '../../components/ui/Input';
import { Button } from '../../components/ui/Button';
import { useToast } from '../../components/ui/Toast';
import { useAuth } from '../../contexts/AuthContext';
import { duplicateEventAsDraft, fetchCustomers } from '../../services/api';
import type { EventRecord } from '../../types/database';

export function DuplicateEventModal({
  sourceEvent,
  onClose,
}: {
  sourceEvent: EventRecord | null;
  onClose: () => void;
}) {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { profile } = useAuth();
  const { pushToast } = useToast();

  const [customerId, setCustomerId] = useState('');
  const [title, setTitle] = useState('');
  const [eventDate, setEventDate] = useState('');
  const [startTime, setStartTime] = useState('');
  const [guestCount, setGuestCount] = useState(200);
  const [venueName, setVenueName] = useState('');
  const [saving, setSaving] = useState(false);

  const { data: customers = [] } = useQuery({
    queryKey: ['customers', ''],
    queryFn: () => fetchCustomers(''),
    enabled: Boolean(sourceEvent),
  });

  const todayStr = format(new Date(), 'yyyy-MM-dd');

  useEffect(() => {
    if (sourceEvent) {
      setCustomerId(sourceEvent.customer_id);
      setTitle(`${sourceEvent.title} (Copy)`);
      setEventDate(sourceEvent.event_date >= todayStr ? sourceEvent.event_date : todayStr);
      setStartTime(sourceEvent.start_time.slice(0, 5));
      setGuestCount(sourceEvent.guest_count);
      setVenueName(sourceEvent.venue_name);
    }
  }, [sourceEvent, todayStr]);

  const handleDuplicate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!sourceEvent || !profile) return;
    if (eventDate < todayStr) {
      pushToast({
        kind: 'error',
        title: 'Invalid event date',
        description: 'Cannot duplicate an event to a date in the past.',
      });
      return;
    }
    setSaving(true);
    try {
      const created = await duplicateEventAsDraft(sourceEvent, {
        customerId,
        title,
        eventDate,
        startTime,
        guestCount,
        venueName,
        actorId: profile.id,
      });
      await queryClient.invalidateQueries({ queryKey: ['events'] });
      pushToast({
        kind: 'success',
        title: `Draft ${created.booking_ref} created`,
        description: 'Planning structure duplicated without copying old payments or completed states.',
      });
      onClose();
      navigate(`/events/${created.id}`);
    } catch (err) {
      pushToast({
        kind: 'error',
        title: 'Duplication failed',
        description: err instanceof Error ? err.message : 'Database error',
      });
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal
      open={Boolean(sourceEvent)}
      onClose={onClose}
      title="Duplicate Event as New Draft"
      subtitle="Verify the customer, date, guest count, and venue. Old payments and completed statuses are never copied."
    >
      <form onSubmit={(e) => void handleDuplicate(e)} className="space-y-4">
        <Select
          label="Customer"
          required
          value={customerId}
          onChange={(e) => setCustomerId(e.target.value)}
        >
          {customers.map((c) => (
            <option key={c.id} value={c.id}>
              {c.full_name} ({c.phone})
            </option>
          ))}
        </Select>
        <Input
          label="New Event Title"
          required
          value={title}
          onChange={(e) => setTitle(e.target.value)}
        />
        <div className="grid grid-cols-2 gap-3">
          <Input
            label="New Event Date"
            type="date"
            min={todayStr}
            required
            value={eventDate}
            onChange={(e) => setEventDate(e.target.value)}
          />
          <Input
            label="Start Time"
            type="time"
            required
            value={startTime}
            onChange={(e) => setStartTime(e.target.value)}
          />
        </div>
        <div className="grid grid-cols-2 gap-3">
          <Input
            label="Verified Guest Count"
            type="number"
            min={1}
            required
            value={guestCount}
            onChange={(e) => setGuestCount(Number(e.target.value))}
          />
          <Input
            label="Venue"
            required
            value={venueName}
            onChange={(e) => setVenueName(e.target.value)}
          />
        </div>
        <div className="flex justify-end gap-2 pt-2">
          <Button variant="ghost" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" loading={saving}>
            Create Draft Copy
          </Button>
        </div>
      </form>
    </Modal>
  );
}
