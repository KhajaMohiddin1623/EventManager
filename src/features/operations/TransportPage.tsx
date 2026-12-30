import { useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Plus } from 'lucide-react';
import {
  createTransportBooking,
  fetchTransportBookings,
} from '../../services/operationsFinanceService';
import { fetchEvents } from '../../services/api';
import { useAuth } from '../../contexts/AuthContext';
import { formatCurrency, formatDate, formatTime, getErrorMessage } from '../../lib/formatters';
import { Card, CardContent } from '../../components/ui/Card';
import { Input, Select } from '../../components/ui/Input';
import { Button } from '../../components/ui/Button';
import { Badge } from '../../components/ui/Badge';
import { Modal } from '../../components/ui/Modal';
import { useToast } from '../../components/ui/Toast';

export function TransportPage({
  fixedEventId,
  allowEdit = false,
}: {
  fixedEventId?: string;
  allowEdit?: boolean;
}) {
  const queryClient = useQueryClient();
  const { profile, settings, hasPermission } = useAuth();
  const { pushToast } = useToast();
  const canEdit = allowEdit || hasPermission('can_edit_bookings');
  const canViewFinancials = hasPermission('can_view_financials');
  const symbol = settings?.currency_symbol ?? '₹';
  const code = settings?.currency_code ?? 'INR';

  const [modalOpen, setModalOpen] = useState(false);
  const [eventId, setEventId] = useState(fixedEventId ?? '');
  const [vehicleType, setVehicleType] = useState('DCM / Catering Van');
  const [vehicleNumber, setVehicleNumber] = useState('');
  const [driverName, setDriverName] = useState('');
  const [driverPhone, setDriverPhone] = useState('');
  const [routeSummary, setRouteSummary] = useState('');
  const [pickupTime, setPickupTime] = useState('07:00');
  const [cost, setCost] = useState(0);

  const { data: bookings = [] } = useQuery({
    queryKey: ['transport_bookings', fixedEventId ?? 'all'],
    queryFn: () => fetchTransportBookings(fixedEventId),
  });
  const { data: events = [] } = useQuery({
    queryKey: ['events'],
    queryFn: () => fetchEvents(),
    enabled: !fixedEventId,
  });

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!profile) return;
    try {
      await createTransportBooking({
        event_id: fixedEventId || eventId || events[0]?.id,
        vehicle_type: vehicleType,
        vehicle_number: vehicleNumber,
        driver_name: driverName,
        driver_phone: driverPhone,
        route_summary: routeSummary,
        pickup_time: pickupTime,
        transport_cost: cost,
        created_by: profile.id,
      });
      await queryClient.invalidateQueries({ queryKey: ['transport_bookings'] });
      setModalOpen(false);
      setRouteSummary('');
      pushToast({ kind: 'success', title: 'Transport scheduled' });
    } catch (err) {
      pushToast({
        kind: 'error',
        title: 'Could not schedule transport',
        description: getErrorMessage(err),
      });
    }
  };

  return (
    <div className="space-y-4">
      {canEdit && (
        <div className="flex justify-end">
          <Button
            size="sm"
            icon={<Plus className="h-4 w-4" />}
            onClick={() => {
              setEventId(fixedEventId ?? events[0]?.id ?? '');
              setModalOpen(true);
            }}
          >
            Schedule Transport
          </Button>
        </div>
      )}

      <Card>
        <CardContent className="p-0 overflow-x-auto">
          {bookings.length === 0 ? (
            <p className="p-8 text-center text-xs text-slate-500">No transport dispatches scheduled.</p>
          ) : (
            <table className="w-full text-left text-sm">
              <thead className="border-b border-slate-100 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/40 text-xs uppercase text-slate-500">
                <tr>
                  <th className="px-5 py-3">Event</th>
                  <th className="px-5 py-3">Vehicle &amp; Driver</th>
                  <th className="px-5 py-3">Route &amp; Pickup</th>
                  {canViewFinancials && <th className="px-5 py-3 text-right">Cost</th>}
                  <th className="px-5 py-3">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {bookings.map((b) => (
                  <tr key={b.id}>
                    <td className="px-5 py-3 text-xs">
                      <p className="font-semibold">{b.event?.booking_ref ?? 'Event'}</p>
                      <p className="text-slate-500">{formatDate(b.event?.event_date)}</p>
                    </td>
                    <td className="px-5 py-3 text-xs">
                      <p className="font-semibold">
                        {b.vehicle_type} {b.vehicle_number ? `(${b.vehicle_number})` : ''}
                      </p>
                      <p className="text-slate-500">
                        {b.driver_name ?? '—'} {b.driver_phone ? `· ${b.driver_phone}` : ''}
                      </p>
                    </td>
                    <td className="px-5 py-3 text-xs">
                      <p>{b.route_summary}</p>
                      <p className="text-slate-500">Pickup: {formatTime(b.pickup_time)}</p>
                    </td>
                    {canViewFinancials && (
                      <td className="px-5 py-3 text-right font-mono-num text-xs">
                        {formatCurrency(b.transport_cost, symbol, code)}
                      </td>
                    )}
                    <td className="px-5 py-3">
                      <Badge tone="blue">{b.status}</Badge>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </CardContent>
      </Card>

      <Modal open={modalOpen} onClose={() => setModalOpen(false)} title="Schedule Event Transport">
        <form onSubmit={(e) => void handleSave(e)} className="space-y-4">
          {!fixedEventId && (
            <Select label="Event" value={eventId} onChange={(e) => setEventId(e.target.value)}>
              {events.map((ev) => (
                <option key={ev.id} value={ev.id}>
                  {ev.booking_ref} · {ev.title}
                </option>
              ))}
            </Select>
          )}
          <div className="grid grid-cols-2 gap-3">
            <Input
              label="Vehicle Type"
              required
              value={vehicleType}
              onChange={(e) => setVehicleType(e.target.value)}
            />
            <Input
              label="Vehicle Number"
              value={vehicleNumber}
              onChange={(e) => setVehicleNumber(e.target.value)}
            />
            <Input
              label="Driver Name"
              value={driverName}
              onChange={(e) => setDriverName(e.target.value)}
            />
            <Input
              label="Driver Phone"
              value={driverPhone}
              onChange={(e) => setDriverPhone(e.target.value)}
            />
          </div>
          <Input
            label="Route Summary"
            required
            placeholder="e.g., Central Kitchen -> Venue -> Return"
            value={routeSummary}
            onChange={(e) => setRouteSummary(e.target.value)}
          />
          <div className="grid grid-cols-2 gap-3">
            <Input
              label="Pickup Time"
              type="time"
              value={pickupTime}
              onChange={(e) => setPickupTime(e.target.value)}
            />
            <Input
              label="Transport Cost"
              type="number"
              min={0}
              value={cost}
              onChange={(e) => setCost(Number(e.target.value))}
            />
          </div>
          <div className="flex justify-end gap-2">
            <Button variant="ghost" onClick={() => setModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit">Save Transport</Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
