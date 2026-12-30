import { useMemo, useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Check, Layers, Plus, Search, Trash2 } from 'lucide-react';
import {
  addEventService,
  fetchCatalogItems,
  fetchEventSchedule,
  fetchEventServices,
  removeEventService,
  saveEventAsTemplate,
  updateEventService,
} from '../../../services/catalogService';
import type { CatalogItem, EventRecord, FulfillmentStatus } from '../../../types/database';
import { useAuth } from '../../../contexts/AuthContext';
import { formatCurrency, getErrorMessage } from '../../../lib/formatters';
import { resolveCatalogItemImage } from '../../../lib/visualAssets';
import { Card, CardContent, CardHeader } from '../../../components/ui/Card';
import { Input } from '../../../components/ui/Input';
import { Button } from '../../../components/ui/Button';
import { Badge } from '../../../components/ui/Badge';
import { Modal } from '../../../components/ui/Modal';
import { useToast } from '../../../components/ui/Toast';

export function EventServicesTab({
  event,
  allowEdit = false,
}: {
  event: EventRecord;
  allowEdit?: boolean;
}) {
  const queryClient = useQueryClient();
  const { profile, settings, hasPermission } = useAuth();
  const { pushToast } = useToast();

  const canEdit = allowEdit || hasPermission('can_edit_bookings');
  const canViewFinancials = hasPermission('can_view_financials');
  const symbol = settings?.currency_symbol ?? '₹';
  const code = settings?.currency_code ?? 'INR';

  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('all');
  const [busyItemId, setBusyItemId] = useState<string | null>(null);
  const [tplModalOpen, setTplModalOpen] = useState(false);
  const [templateName, setTemplateName] = useState(`${event.event_type_name} Standard`);

  const { data: services = [] } = useQuery({
    queryKey: ['event_services', event.id],
    queryFn: () => fetchEventServices(event.id),
  });

  const { data: catalogItems = [] } = useQuery({
    queryKey: ['catalog_items'],
    queryFn: fetchCatalogItems,
  });

  const { data: schedule = [] } = useQuery({
    queryKey: ['event_schedule', event.id],
    queryFn: () => fetchEventSchedule(event.id),
  });

  const activeCatalog = useMemo(
    () => catalogItems.filter((c) => c.is_active && c.is_available),
    [catalogItems]
  );

  const categories = useMemo(
    () =>
      Array.from(
        new Set(activeCatalog.map((c) => c.category?.name ?? 'Service').filter(Boolean))
      ).sort(),
    [activeCatalog]
  );

  const filteredCatalog = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return activeCatalog.filter((c) => {
      const cat = c.category?.name ?? 'Service';
      if (selectedCategory !== 'all' && cat !== selectedCategory) return false;
      if (!q) return true;
      return (
        c.name.toLowerCase().includes(q) ||
        cat.toLowerCase().includes(q) ||
        (c.customer_description ?? '').toLowerCase().includes(q)
      );
    });
  }, [activeCatalog, searchQuery, selectedCategory]);

  const serviceByCatalogId = useMemo(() => {
    const map = new Map<string, string>();
    for (const svc of services) {
      if (svc.catalog_item_id) map.set(svc.catalog_item_id, svc.id);
    }
    return map;
  }, [services]);

  const handleToggleCatalogItem = async (item: CatalogItem) => {
    const existingId = serviceByCatalogId.get(item.id);
    setBusyItemId(item.id);
    try {
      if (existingId) {
        await removeEventService(existingId);
        await Promise.all([
          queryClient.invalidateQueries({ queryKey: ['event_services', event.id] }),
          queryClient.invalidateQueries({ queryKey: ['event', event.id] }),
          queryClient.invalidateQueries({ queryKey: ['events'] }),
        ]);
        pushToast({ kind: 'info', title: `${item.name} removed from booking` });
      } else {
        const useGuest = item.pricing_method === 'per_person';
        await addEventService({
          event_id: event.id,
          catalog_item_id: item.id,
          category_name: item.category?.name ?? 'Service',
          item_name: item.name,
          customer_description: item.customer_description,
          pricing_method: item.pricing_method,
          unit_label: item.unit_label,
          quantity: useGuest ? event.guest_count : 1,
          use_guest_count: useGuest,
          unit_selling_price: item.selling_price,
          unit_internal_cost: item.internal_cost,
          fulfillment_type: item.fulfillment_type,
          partner_id: item.default_partner_id,
        });
        await Promise.all([
          queryClient.invalidateQueries({ queryKey: ['event_services', event.id] }),
          queryClient.invalidateQueries({ queryKey: ['event', event.id] }),
          queryClient.invalidateQueries({ queryKey: ['events'] }),
        ]);
        pushToast({ kind: 'success', title: `${item.name} added to booking` });
      }
    } catch (err) {
      pushToast({
        kind: 'error',
        title: existingId ? 'Failed to remove service' : 'Failed to add service',
        description: getErrorMessage(err),
      });
    } finally {
      setBusyItemId(null);
    }
  };

  const handleSaveTemplate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!profile) return;
    try {
      await saveEventAsTemplate({
        name: templateName,
        event,
        services,
        schedule,
        actorId: profile.id,
      });
      await queryClient.invalidateQueries({ queryKey: ['event_templates'] });
      setTplModalOpen(false);
      pushToast({ kind: 'success', title: 'Saved as reusable template' });
    } catch (err) {
      pushToast({
        kind: 'error',
        title: 'Could not save template',
        description: getErrorMessage(err),
      });
    }
  };

  return (
    <div className="space-y-4">
      <Card>
        <CardHeader
          title="Event Services & Package Builder"
          subtitle="Selling totals and internal cost estimates recalculate automatically in PostgreSQL."
          action={
            hasPermission('can_create_bookings') && (
              <Button
                variant="outline"
                size="sm"
                icon={<Layers className="h-3.5 w-3.5" />}
                onClick={() => setTplModalOpen(true)}
              >
                Save as Reusable Template
              </Button>
            )
          }
        />
        <CardContent className="space-y-4">
          {canEdit && (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center gap-3">
                <div className="relative flex-1 min-w-[220px]">
                  <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
                  <Input
                    placeholder="Search stages, decor, dishes, lighting..."
                    className="pl-9"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                  />
                </div>
              </div>

              {categories.length > 0 && (
                <div className="flex flex-wrap gap-1.5">
                  <button
                    type="button"
                    onClick={() => setSelectedCategory('all')}
                    className={`rounded-full px-3 py-1 text-xs font-medium transition-colors cursor-pointer ${
                      selectedCategory === 'all'
                        ? 'bg-amber-700 text-white'
                        : 'bg-[var(--bg-subtle)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                    }`}
                  >
                    All ({activeCatalog.length})
                  </button>
                  {categories.map((cat) => (
                    <button
                      key={cat}
                      type="button"
                      onClick={() => setSelectedCategory(cat)}
                      className={`rounded-full px-3 py-1 text-xs font-medium transition-colors cursor-pointer ${
                        selectedCategory === cat
                          ? 'bg-amber-700 text-white'
                          : 'bg-[var(--bg-subtle)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                      }`}
                    >
                      {cat}
                    </button>
                  ))}
                </div>
              )}

              {filteredCatalog.length === 0 ? (
                <p className="py-6 text-center text-xs text-[var(--text-muted)]">
                  No catalog services match your search.
                </p>
              ) : (
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
                  {filteredCatalog.map((item) => {
                    const isAdded = serviceByCatalogId.has(item.id);
                    const isBusy = busyItemId === item.id;

                    return (
                      <div
                        key={item.id}
                        className={`group flex flex-col justify-between overflow-hidden rounded-2xl border bg-[var(--bg-surface)] transition-all hover:shadow-md ${
                          isAdded
                            ? 'border-emerald-500/70 ring-1 ring-emerald-500/30'
                            : 'border-[var(--border-subtle)]'
                        }`}
                      >
                        <div>
                          <div className="relative h-32 w-full overflow-hidden bg-stone-900">
                            <img
                              src={resolveCatalogItemImage(item)}
                              alt={item.name}
                              className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
                            />
                            <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/20 to-transparent" />
                            <div className="absolute top-2 left-2 flex flex-wrap gap-1">
                              <Badge tone="amber">{item.category?.name ?? 'Service'}</Badge>
                            </div>
                            <div className="absolute top-2 right-2">
                              {isAdded ? (
                                <Badge tone="emerald">
                                  <Check className="h-3 w-3" /> Added
                                </Badge>
                              ) : (
                                <Badge tone={item.fulfillment_type === 'in_house' ? 'emerald' : 'purple'}>
                                  {item.fulfillment_type === 'in_house' ? 'In-House' : 'Partner'}
                                </Badge>
                              )}
                            </div>
                            <h4 className="absolute bottom-2 left-3 right-3 font-editorial text-sm font-bold text-white truncate">
                              {item.name}
                            </h4>
                          </div>

                          {item.customer_description && (
                            <p className="line-clamp-2 px-3 pt-2.5 text-xs text-[var(--text-muted)]">
                              {item.customer_description}
                            </p>
                          )}
                        </div>

                        <div className="mt-2 flex items-center justify-between gap-2 border-t border-[var(--border-subtle)] px-3 py-2.5">
                          <div>
                            <p className="font-mono-num text-sm font-bold text-[var(--text-primary)]">
                              {formatCurrency(item.selling_price, symbol, code)}
                              <span className="text-[10px] font-normal text-[var(--text-muted)]">
                                {' '}/ {item.unit_label}
                              </span>
                            </p>
                          </div>
                          <Button
                            size="sm"
                            variant={isAdded ? 'outline' : 'primary'}
                            loading={isBusy}
                            icon={
                              isAdded ? (
                                <Check className="h-3.5 w-3.5 text-emerald-600" />
                              ) : (
                                <Plus className="h-3.5 w-3.5" />
                              )
                            }
                            onClick={() => void handleToggleCatalogItem(item)}
                          >
                            {isAdded ? 'Added' : 'Add'}
                          </Button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {services.length === 0 ? (
            <p className="py-6 text-center text-xs text-slate-500">
              No services added yet. Select items above or use the Event Builder.
            </p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-slate-100 dark:border-slate-800 text-xs uppercase text-slate-500">
                  <tr>
                    <th className="py-2.5 pr-4">Service</th>
                    <th className="py-2.5 pr-4">Fulfillment</th>
                    <th className="py-2.5 pr-4">Qty</th>
                    <th className="py-2.5 pr-4 text-right">Unit Price</th>
                    <th className="py-2.5 pr-4 text-right">Line Selling</th>
                    {canViewFinancials && <th className="py-2.5 pr-4 text-right">Internal Cost</th>}
                    <th className="py-2.5 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {services.map((svc) => (
                    <tr key={svc.id}>
                      <td className="py-3 pr-4">
                        <p className="font-semibold">{svc.item_name}</p>
                        <p className="text-xs text-slate-500">
                          {svc.category_name}
                          {svc.use_guest_count ? ' · Auto-scales with guest count' : ''}
                        </p>
                      </td>
                      <td className="py-3 pr-4 text-xs space-y-1">
                        <div>
                          <Badge tone={svc.fulfillment_type === 'in_house' ? 'emerald' : 'purple'}>
                            {svc.fulfillment_type === 'in_house'
                              ? 'In-House'
                              : svc.partner?.company_name ?? 'Partner Unassigned'}
                          </Badge>
                        </div>
                        {canEdit && (
                          <select
                            value={svc.fulfillment_status}
                            onChange={(e) => {
                              void updateEventService(svc.id, {
                                fulfillment_status: e.target.value as FulfillmentStatus,
                              }).then(() => {
                                void queryClient.invalidateQueries({ queryKey: ['event_services', event.id] });
                                void queryClient.invalidateQueries({ queryKey: ['event', event.id] });
                              });
                            }}
                            className="rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-2 py-0.5 text-[11px]"
                          >
                            <option value="unassigned">Unassigned</option>
                            <option value="requested">Requested</option>
                            <option value="confirmed">Confirmed</option>
                            <option value="completed">Completed</option>
                            <option value="cancelled">Cancelled</option>
                          </select>
                        )}
                      </td>
                      <td className="py-3 pr-4">
                        <input
                          type="number"
                          min={1}
                          disabled={!canEdit}
                          defaultValue={svc.quantity}
                          onBlur={(e) => {
                            const val = Math.max(1, Number(e.target.value));
                            if (val !== svc.quantity) {
                              void updateEventService(svc.id, { quantity: val }).then(() => {
                                void queryClient.invalidateQueries({ queryKey: ['event_services', event.id] });
                                void queryClient.invalidateQueries({ queryKey: ['event', event.id] });
                              });
                            }
                          }}
                          className="w-20 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-2 py-1 font-mono-num text-xs"
                        />
                      </td>
                      <td className="py-3 pr-4 text-right font-mono-num text-xs">
                        {formatCurrency(svc.unit_selling_price, symbol, code)}
                      </td>
                      <td className="py-3 pr-4 text-right font-mono-num text-xs font-semibold">
                        {formatCurrency(svc.line_selling_total, symbol, code)}
                      </td>
                      {canViewFinancials && (
                        <td className="py-3 pr-4 text-right font-mono-num text-xs text-slate-500">
                          {formatCurrency(svc.line_internal_cost, symbol, code)}
                        </td>
                      )}
                      <td className="py-3 text-right">
                        {canEdit && (
                          <button
                            type="button"
                            onClick={() => {
                              void removeEventService(svc.id).then(() => {
                                void queryClient.invalidateQueries({ queryKey: ['event_services', event.id] });
                                void queryClient.invalidateQueries({ queryKey: ['event', event.id] });
                              });
                            }}
                            className="text-slate-400 hover:text-rose-600 cursor-pointer"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </CardContent>
      </Card>

      <Modal
        open={tplModalOpen}
        onClose={() => setTplModalOpen(false)}
        title="Save Event Plan as Reusable Template"
        subtitle="Saves services, schedule structure, and defaults without copying customer or financial payments."
      >
        <form onSubmit={(e) => void handleSaveTemplate(e)} className="space-y-4">
          <Input
            label="Template Name"
            required
            value={templateName}
            onChange={(e) => setTemplateName(e.target.value)}
          />
          <div className="flex justify-end gap-2">
            <Button variant="ghost" onClick={() => setTplModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit">Save Template</Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
