-- Enums
DO $$ BEGIN CREATE TYPE priority_type AS ENUM ('alta', 'media', 'baixa'); EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN CREATE TYPE week_status_type AS ENUM ('planejada', 'recebida', 'parcialmente_paga', 'concluida'); EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN CREATE TYPE bill_status_type AS ENUM ('pendente', 'paga', 'cancelada'); EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN
  CREATE TYPE history_event_type AS ENUM (
    'conta_criada','conta_alterada','conta_movida','conta_paga','conta_desmarcada',
    'conta_cancelada','conta_recorrente_recriada','semana_criada','semana_concluida',
    'semana_alterada','recebimento_cadastrado','recebimento_alterado',
    'gasto_variavel_cadastrado','gasto_variavel_alterado','mes_criado',
    'categoria_criada','categoria_alterada'
  );
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

-- updated_at trigger
CREATE OR REPLACE FUNCTION set_updated_at() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN NEW.updated_at = now(); RETURN NEW; END; $$;

-- categories
CREATE TABLE IF NOT EXISTS categories (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  color text NOT NULL DEFAULT '#64748b',
  icon text NOT NULL DEFAULT 'Package',
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT categories_name_not_empty CHECK (length(trim(name)) > 0)
);
ALTER TABLE categories ENABLE ROW LEVEL SECURITY;
CREATE POLICY "sel_cat" ON categories FOR SELECT TO anon, authenticated USING (true);
CREATE POLICY "ins_cat" ON categories FOR INSERT TO anon, authenticated WITH CHECK (true);
CREATE POLICY "upd_cat" ON categories FOR UPDATE TO anon, authenticated USING (true) WITH CHECK (true);
CREATE POLICY "del_cat" ON categories FOR DELETE TO anon, authenticated USING (true);

-- master_bills
CREATE TABLE IF NOT EXISTS master_bills (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  description text DEFAULT '',
  amount numeric(12,2) NOT NULL DEFAULT 0,
  category_id uuid REFERENCES categories(id) ON DELETE SET NULL,
  due_date date,
  note text DEFAULT '',
  icon text NOT NULL DEFAULT 'Package',
  recurring boolean NOT NULL DEFAULT false,
  priority priority_type NOT NULL DEFAULT 'media',
  active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT master_bills_name_not_empty CHECK (length(trim(name)) > 0),
  CONSTRAINT master_bills_amount_nonneg CHECK (amount >= 0)
);
ALTER TABLE master_bills ENABLE ROW LEVEL SECURITY;
CREATE POLICY "sel_mb" ON master_bills FOR SELECT TO anon, authenticated USING (true);
CREATE POLICY "ins_mb" ON master_bills FOR INSERT TO anon, authenticated WITH CHECK (true);
CREATE POLICY "upd_mb" ON master_bills FOR UPDATE TO anon, authenticated USING (true) WITH CHECK (true);
CREATE POLICY "del_mb" ON master_bills FOR DELETE TO anon, authenticated USING (true);
DROP TRIGGER IF EXISTS trg_master_bills_updated_at ON master_bills;
CREATE TRIGGER trg_master_bills_updated_at BEFORE UPDATE ON master_bills FOR EACH ROW EXECUTE FUNCTION set_updated_at();

-- months
CREATE TABLE IF NOT EXISTS months (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  month integer NOT NULL,
  year integer NOT NULL,
  name text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT months_month_valid CHECK (month >= 1 AND month <= 12),
  CONSTRAINT months_year_positive CHECK (year >= 2000),
  CONSTRAINT months_name_not_empty CHECK (length(trim(name)) > 0)
);
CREATE UNIQUE INDEX IF NOT EXISTS idx_months_month_year ON months (month, year);
ALTER TABLE months ENABLE ROW LEVEL SECURITY;
CREATE POLICY "sel_mo" ON months FOR SELECT TO anon, authenticated USING (true);
CREATE POLICY "ins_mo" ON months FOR INSERT TO anon, authenticated WITH CHECK (true);
CREATE POLICY "upd_mo" ON months FOR UPDATE TO anon, authenticated USING (true) WITH CHECK (true);
CREATE POLICY "del_mo" ON months FOR DELETE TO anon, authenticated USING (true);

-- weeks
CREATE TABLE IF NOT EXISTS weeks (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  month_id uuid NOT NULL REFERENCES months(id) ON DELETE CASCADE,
  name text NOT NULL,
  "order" integer NOT NULL,
  start_date date,
  end_date date,
  expected_receipt_date date,
  status week_status_type NOT NULL DEFAULT 'planejada',
  completed_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT weeks_name_not_empty CHECK (length(trim(name)) > 0),
  CONSTRAINT weeks_order_positive CHECK ("order" >= 1),
  CONSTRAINT weeks_date_order CHECK (start_date IS NULL OR end_date IS NULL OR start_date <= end_date)
);
CREATE UNIQUE INDEX IF NOT EXISTS idx_weeks_month_order ON weeks (month_id, "order");
CREATE INDEX IF NOT EXISTS idx_weeks_month_id ON weeks (month_id);
ALTER TABLE weeks ENABLE ROW LEVEL SECURITY;
CREATE POLICY "sel_wk" ON weeks FOR SELECT TO anon, authenticated USING (true);
CREATE POLICY "ins_wk" ON weeks FOR INSERT TO anon, authenticated WITH CHECK (true);
CREATE POLICY "upd_wk" ON weeks FOR UPDATE TO anon, authenticated USING (true) WITH CHECK (true);
CREATE POLICY "del_wk" ON weeks FOR DELETE TO anon, authenticated USING (true);

-- month_bills
CREATE TABLE IF NOT EXISTS month_bills (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  month_id uuid NOT NULL REFERENCES months(id) ON DELETE CASCADE,
  week_id uuid REFERENCES weeks(id) ON DELETE SET NULL,
  master_bill_id uuid REFERENCES master_bills(id) ON DELETE SET NULL,
  name text NOT NULL DEFAULT '',
  description text DEFAULT '',
  amount numeric(12,2) NOT NULL DEFAULT 0,
  category_id uuid REFERENCES categories(id) ON DELETE SET NULL,
  due_date date,
  note text DEFAULT '',
  icon text NOT NULL DEFAULT 'Package',
  priority priority_type NOT NULL DEFAULT 'media',
  recurring boolean NOT NULL DEFAULT false,
  active boolean NOT NULL DEFAULT true,
  paid boolean NOT NULL DEFAULT false,
  paid_at timestamptz,
  status bill_status_type NOT NULL DEFAULT 'pendente',
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT month_bills_amount_nonneg CHECK (amount >= 0)
);
CREATE INDEX IF NOT EXISTS idx_month_bills_month_id ON month_bills (month_id);
CREATE INDEX IF NOT EXISTS idx_month_bills_week_id ON month_bills (week_id);
CREATE INDEX IF NOT EXISTS idx_month_bills_master_bill_id ON month_bills (master_bill_id);
ALTER TABLE month_bills ENABLE ROW LEVEL SECURITY;
CREATE POLICY "sel_bi" ON month_bills FOR SELECT TO anon, authenticated USING (true);
CREATE POLICY "ins_bi" ON month_bills FOR INSERT TO anon, authenticated WITH CHECK (true);
CREATE POLICY "upd_bi" ON month_bills FOR UPDATE TO anon, authenticated USING (true) WITH CHECK (true);
CREATE POLICY "del_bi" ON month_bills FOR DELETE TO anon, authenticated USING (true);
DROP TRIGGER IF EXISTS trg_month_bills_updated_at ON month_bills;
CREATE TRIGGER trg_month_bills_updated_at BEFORE UPDATE ON month_bills FOR EACH ROW EXECUTE FUNCTION set_updated_at();

-- incomes
CREATE TABLE IF NOT EXISTS incomes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  month_id uuid NOT NULL REFERENCES months(id) ON DELETE CASCADE,
  week_id uuid REFERENCES weeks(id) ON DELETE SET NULL,
  description text NOT NULL,
  amount numeric(12,2) NOT NULL DEFAULT 0,
  receipt_date date,
  note text DEFAULT '',
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT incomes_description_not_empty CHECK (length(trim(description)) > 0),
  CONSTRAINT incomes_amount_positive CHECK (amount >= 0)
);
CREATE INDEX IF NOT EXISTS idx_incomes_month_id ON incomes (month_id);
CREATE INDEX IF NOT EXISTS idx_incomes_week_id ON incomes (week_id);
ALTER TABLE incomes ENABLE ROW LEVEL SECURITY;
CREATE POLICY "sel_in" ON incomes FOR SELECT TO anon, authenticated USING (true);
CREATE POLICY "ins_in" ON incomes FOR INSERT TO anon, authenticated WITH CHECK (true);
CREATE POLICY "upd_in" ON incomes FOR UPDATE TO anon, authenticated USING (true) WITH CHECK (true);
CREATE POLICY "del_in" ON incomes FOR DELETE TO anon, authenticated USING (true);

-- variable_expenses
CREATE TABLE IF NOT EXISTS variable_expenses (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  month_id uuid REFERENCES months(id) ON DELETE CASCADE,
  description text NOT NULL,
  amount numeric(12,2) NOT NULL DEFAULT 0,
  expense_date date NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT variable_expenses_description_not_empty CHECK (length(trim(description)) > 0),
  CONSTRAINT variable_expenses_amount_positive CHECK (amount >= 0)
);
CREATE INDEX IF NOT EXISTS idx_variable_expenses_month_id ON variable_expenses (month_id);
ALTER TABLE variable_expenses ENABLE ROW LEVEL SECURITY;
CREATE POLICY "sel_ve" ON variable_expenses FOR SELECT TO anon, authenticated USING (true);
CREATE POLICY "ins_ve" ON variable_expenses FOR INSERT TO anon, authenticated WITH CHECK (true);
CREATE POLICY "upd_ve" ON variable_expenses FOR UPDATE TO anon, authenticated USING (true) WITH CHECK (true);
CREATE POLICY "del_ve" ON variable_expenses FOR DELETE TO anon, authenticated USING (true);

-- history
CREATE TABLE IF NOT EXISTS history (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  event_type history_event_type NOT NULL,
  description text NOT NULL,
  event_time timestamptz NOT NULL DEFAULT now(),
  month_id uuid REFERENCES months(id) ON DELETE SET NULL,
  week_id uuid REFERENCES weeks(id) ON DELETE SET NULL,
  bill_id uuid REFERENCES month_bills(id) ON DELETE SET NULL,
  income_id uuid REFERENCES incomes(id) ON DELETE SET NULL,
  expense_id uuid REFERENCES variable_expenses(id) ON DELETE SET NULL,
  CONSTRAINT history_description_not_empty CHECK (length(trim(description)) > 0)
);
CREATE INDEX IF NOT EXISTS idx_history_event_time ON history (event_time DESC);
CREATE INDEX IF NOT EXISTS idx_history_month_id ON history (month_id);
ALTER TABLE history ENABLE ROW LEVEL SECURITY;
CREATE POLICY "sel_hi" ON history FOR SELECT TO anon, authenticated USING (true);
CREATE POLICY "ins_hi" ON history FOR INSERT TO anon, authenticated WITH CHECK (true);
CREATE POLICY "upd_hi" ON history FOR UPDATE TO anon, authenticated USING (true) WITH CHECK (true);
CREATE POLICY "del_hi" ON history FOR DELETE TO anon, authenticated USING (true);

-- Seed default categories
INSERT INTO categories (name, color, icon) VALUES
  ('Casa','#3b82f6','Home'),('Veículo','#10b981','Car'),('Cartões','#8b5cf6','CreditCard'),
  ('Lazer','#f59e0b','Gamepad2'),('Saúde','#ef4444','HeartPulse'),
  ('Mercado','#14b8a6','ShoppingCart'),('Outros','#64748b','Package')
ON CONFLICT DO NOTHING;
