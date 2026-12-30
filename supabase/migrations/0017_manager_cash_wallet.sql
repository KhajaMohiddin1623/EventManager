-- =============================================================================
-- 0017_manager_cash_wallet.sql
-- Manager personal cash-in-hand advances & spend tracking ledger.
-- - Owner can give cash advances to managers and inspect every spend entry.
-- - Manager can ONLY see their own cash advances and log/view/delete where
--   they spent money (zero access to whole-business P&L or other managers).
-- =============================================================================

CREATE TABLE IF NOT EXISTS manager_cash_advances (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  manager_id uuid NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  amount numeric(12,2) NOT NULL CHECK (amount > 0),
  given_date date NOT NULL DEFAULT CURRENT_DATE,
  notes text,
  given_by uuid REFERENCES profiles(id),
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_manager_cash_advances_manager
  ON manager_cash_advances (manager_id, given_date DESC);

CREATE TABLE IF NOT EXISTS manager_spend_logs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  manager_id uuid NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  event_id uuid REFERENCES events(id) ON DELETE SET NULL,
  amount numeric(12,2) NOT NULL CHECK (amount > 0),
  spent_date date NOT NULL DEFAULT CURRENT_DATE,
  category text NOT NULL DEFAULT 'Misc',
  where_spent text NOT NULL,
  notes text,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_manager_spend_logs_manager
  ON manager_spend_logs (manager_id, spent_date DESC);

ALTER TABLE manager_cash_advances ENABLE ROW LEVEL SECURITY;
ALTER TABLE manager_spend_logs ENABLE ROW LEVEL SECURITY;

-- Cash Advances RLS
DROP POLICY IF EXISTS "Owner manages cash advances" ON manager_cash_advances;
CREATE POLICY "Owner manages cash advances"
  ON manager_cash_advances FOR ALL
  USING (is_owner())
  WITH CHECK (is_owner());

DROP POLICY IF EXISTS "Manager views own cash advances" ON manager_cash_advances;
CREATE POLICY "Manager views own cash advances"
  ON manager_cash_advances FOR SELECT
  USING (manager_id = auth.uid() AND current_user_is_active());

-- Spend Logs RLS
DROP POLICY IF EXISTS "Owner manages all spend logs" ON manager_spend_logs;
CREATE POLICY "Owner manages all spend logs"
  ON manager_spend_logs FOR ALL
  USING (is_owner())
  WITH CHECK (is_owner());

DROP POLICY IF EXISTS "Manager views own spend logs" ON manager_spend_logs;
CREATE POLICY "Manager views own spend logs"
  ON manager_spend_logs FOR SELECT
  USING (manager_id = auth.uid() AND current_user_is_active());

DROP POLICY IF EXISTS "Manager inserts own spend logs" ON manager_spend_logs;
CREATE POLICY "Manager inserts own spend logs"
  ON manager_spend_logs FOR INSERT
  WITH CHECK (manager_id = auth.uid() AND current_user_is_active());

DROP POLICY IF EXISTS "Manager deletes own spend logs" ON manager_spend_logs;
CREATE POLICY "Manager deletes own spend logs"
  ON manager_spend_logs FOR DELETE
  USING (manager_id = auth.uid() AND current_user_is_active());

GRANT SELECT, INSERT, UPDATE, DELETE ON manager_cash_advances TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON manager_spend_logs TO authenticated;
