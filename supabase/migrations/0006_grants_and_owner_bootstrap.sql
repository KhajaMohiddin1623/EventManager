-- MOIN EVENTS — Migration 0006
-- Explicit PostgreSQL Grants for authenticated role (RLS remains enforced) + Owner profile backfill

-- 1. Ensure authenticated role can access public schema, tables, sequences, and RPC functions
--    (RLS policies on every table still enforce Owner/Manager/Active checks!)
GRANT USAGE ON SCHEMA public TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA public TO authenticated;
GRANT USAGE, SELECT ON ALL SEQUENCES IN SCHEMA public TO authenticated;
GRANT EXECUTE ON ALL FUNCTIONS IN SCHEMA public TO authenticated;

-- Restrict anon from accessing internal business tables directly
REVOKE ALL ON ALL TABLES IN SCHEMA public FROM anon;

-- Ensure future tables/sequences/functions in public also grant to authenticated
ALTER DEFAULT PRIVILEGES IN SCHEMA public
  GRANT SELECT, INSERT, UPDATE, DELETE ON TABLES TO authenticated;
ALTER DEFAULT PRIVILEGES IN SCHEMA public
  GRANT USAGE, SELECT ON SEQUENCES TO authenticated;
ALTER DEFAULT PRIVILEGES IN SCHEMA public
  GRANT EXECUTE ON FUNCTIONS TO authenticated;

-- 2. Backfill profiles in case the first Owner auth user was created before migration 0001 ran
INSERT INTO public.profiles (id, full_name, email, role, is_active)
SELECT
  u.id,
  COALESCE(NULLIF(trim(u.raw_user_meta_data ->> 'full_name'), ''), split_part(COALESCE(u.email, 'owner'), '@', 1)),
  COALESCE(u.email, ''),
  CASE
    WHEN NOT EXISTS (SELECT 1 FROM public.profiles WHERE role = 'owner')
      AND u.id = (SELECT id FROM auth.users ORDER BY created_at ASC LIMIT 1)
    THEN 'owner'::user_role
    ELSE 'manager'::user_role
  END,
  CASE
    WHEN NOT EXISTS (SELECT 1 FROM public.profiles WHERE role = 'owner')
      AND u.id = (SELECT id FROM auth.users ORDER BY created_at ASC LIMIT 1)
    THEN true
    ELSE false
  END
FROM auth.users u
WHERE NOT EXISTS (SELECT 1 FROM public.profiles p WHERE p.id = u.id);
