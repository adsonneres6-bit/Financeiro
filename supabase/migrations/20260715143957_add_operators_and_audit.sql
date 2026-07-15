-- Operators table: identifies who performed each action
CREATE TABLE IF NOT EXISTS operators (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  phone text NOT NULL UNIQUE,
  active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT operators_name_not_empty CHECK (length(trim(name)) > 0),
  CONSTRAINT operators_phone_not_empty CHECK (length(trim(phone)) > 0)
);

ALTER TABLE operators ENABLE ROW LEVEL SECURITY;
CREATE POLICY "sel_op" ON operators FOR SELECT TO anon, authenticated USING (true);
CREATE POLICY "ins_op" ON operators FOR INSERT TO anon, authenticated WITH CHECK (true);
CREATE POLICY "upd_op" ON operators FOR UPDATE TO anon, authenticated USING (true) WITH CHECK (true);
CREATE POLICY "del_op" ON operators FOR DELETE TO anon, authenticated USING (true);

DROP TRIGGER IF EXISTS trg_operators_updated_at ON operators;
CREATE TRIGGER trg_operators_updated_at BEFORE UPDATE ON operators FOR EACH ROW EXECUTE FUNCTION set_updated_at();

-- Seed the two authorized operators
INSERT INTO operators (name, phone) VALUES
  ('Esposa', '11912280324'),
  ('Esposo', '11910110819')
ON CONFLICT (phone) DO NOTHING;

-- Add operator tracking to history table
ALTER TABLE history ADD COLUMN IF NOT EXISTS operator_id uuid REFERENCES operators(id) ON DELETE SET NULL;
ALTER TABLE history ADD COLUMN IF NOT EXISTS operator_name text DEFAULT '';
CREATE INDEX IF NOT EXISTS idx_history_operator_id ON history (operator_id);

-- Add operator tracking to month_bills
ALTER TABLE month_bills ADD COLUMN IF NOT EXISTS created_by uuid REFERENCES operators(id) ON DELETE SET NULL;
ALTER TABLE month_bills ADD COLUMN IF NOT EXISTS updated_by uuid REFERENCES operators(id) ON DELETE SET NULL;
ALTER TABLE month_bills ADD COLUMN IF NOT EXISTS paid_by uuid REFERENCES operators(id) ON DELETE SET NULL;

-- Add operator tracking to incomes
ALTER TABLE incomes ADD COLUMN IF NOT EXISTS registered_by uuid REFERENCES operators(id) ON DELETE SET NULL;

-- Add operator tracking to variable_expenses
ALTER TABLE variable_expenses ADD COLUMN IF NOT EXISTS registered_by uuid REFERENCES operators(id) ON DELETE SET NULL;

-- Add operator tracking to weeks
ALTER TABLE weeks ADD COLUMN IF NOT EXISTS completed_by uuid REFERENCES operators(id) ON DELETE SET NULL;
