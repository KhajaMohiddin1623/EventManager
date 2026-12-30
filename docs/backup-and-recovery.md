# MOIN EVENTS — Backup & Recovery Procedure

## 1. Source of Truth
The cloud **Supabase PostgreSQL** database and **Supabase Storage** buckets (`staff-photos`, `event-documents`) are the primary source of truth for all MOIN EVENTS business records.

## 2. Application-Level Downloadable Backups (Authorized Owner / Manager Only)
Authorized users with the `can_export_backups` permission (and always the **Owner**) can export a timestamped JSON snapshot of all business tables from **Settings & Administration -> Business Backups**:
- Includes: `business_settings`, `event_types`, `customers`, `events`, `catalog_categories`, `vendors_partners`, `catalog_items`, `event_services`, `event_schedule_items`, `event_templates`, `inventory_categories`, `inventory_items`, `stock_movements`, `recipes`, `recipe_ingredients`, `menus`, `menu_dishes`, `event_menus`, `event_ingredient_plans`, `staff_members`, `staff_allocations`, `salary_ledger`, `vadakam_requests`, `staff_payouts`, `event_tasks`, `partner_assignments`, `transport_bookings`, `expenses`, `customer_payments`, `event_documents` (including Storage file path references), and `event_closure_items`.
- Store downloaded backup files in an encrypted or access-restricted location (never commit backups to public git repositories).

## 3. Full PostgreSQL Physical Backup (`pg_dump`)
For complete disaster recovery including schema, triggers, RLS policies, and sequences:
```bash
# Replace with your Supabase Direct Connection String from Project Settings -> Database
pg_dump "postgresql://postgres:<PASSWORD>@db.<PROJECT-REF>.supabase.co:5432/postgres" \
  --format=custom \
  --no-owner \
  --no-acl \
  --file="moin-events-backup-$(date +%F).dump"
```

## 4. Restore Procedure
1. Provision a clean Supabase project or target database.
2. Apply all SQL migrations in chronological order (`supabase/migrations/0001_*.sql` through `0006_*.sql`) or restore a `.dump` via `pg_restore`:
   ```bash
   pg_restore --clean --if-exists --no-owner --no-acl \
     --dbname="postgresql://postgres:<PASSWORD>@db.<PROJECT-REF>.supabase.co:5432/postgres" \
     moin-events-backup-YYYY-MM-DD.dump
   ```
3. Verify `profiles` rows match `auth.users` IDs and confirm Row Level Security (`ALTER TABLE ... ENABLE ROW LEVEL SECURITY`) is active on all tables.
4. Restore Storage bucket objects (`staff-photos`, `event-documents`) if migrating projects.
