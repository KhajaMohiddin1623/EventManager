-- =============================================================================
-- 0020_fix_presenter_enum_and_signup.sql
-- Fixes "Database error saving new user" when registering as Presenter by
-- guaranteeing 'presenter' and 'staff' exist in the user_role enum.
-- =============================================================================

ALTER TYPE user_role ADD VALUE IF NOT EXISTS 'presenter';
ALTER TYPE user_role ADD VALUE IF NOT EXISTS 'staff';

-- Quick verification query: should list owner, manager, presenter, staff
SELECT enumlabel AS role_name
FROM pg_enum
WHERE enumtypid = 'user_role'::regtype
ORDER BY enumsortorder;
