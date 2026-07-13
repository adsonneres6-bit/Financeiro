/*
# Create Financial System Database Schema

## Overview
Creates the complete database structure for a financial planning system (Fluxo Financeiro).
This is a SINGLE-TENANT application with NO authentication — no user tables, no user_id columns,
no auth.uid() policies. All data is shared across the single instance.

## Enums
- `priority_type`: 'alta', 'media', 'baixa' — bill priority levels
- `week_status_type`: 'planejada', 'recebida', 'parcialmente_paga', 'concluida' — week lifecycle
- `bill_status_type`: 'pendente', 'paga', 'cancelada' — individual bill payment status
- `history_event_type`: event categories for the audit log

## Tables

### 1. categories
Master list of bill categories (Casa, Veículo, Cartões, etc.).
- id (uuid PK), name, color, icon, created_at

### 2. master_bills (Cadastro Mestre de Contas)
Template/master records for all bills. Recurring bills are copied from here into each month.
- id (uuid PK), name, description, amount, category_id (FK), due_date, note, icon,
  recurring, priority, active, created_at, updated_at
- Trigger: auto-updates `updated_at` on row change.

### 3. months
Stores each planning month (e.g., Julho/2026).
- id (uuid PK), month (1-12), year, name, created_at
- Unique constraint on (month, year).

### 4. weeks
Each month has multiple weeks for planning.
- id (uuid PK), month_id (FK→months), name, order, start_date, end_date,
  expected_receipt_date, status, completed_at
- Unique constraint on (month_id, order).

### 5. month_bills (Planejamento das Contas)
Per-month copies of master bills. Allows overriding amount, priority, week assignment,
and payment status without affecting the master record.
- id (uuid PK), month_id (FK→months), week_id (FK→weeks, nullable),
  master_bill_id (FK→master_bills, nullable), amount, status, priority,
  paid, paid_at, due_date, note, created_at, updated_at
- Trigger: auto-updates `updated_at` on row change.

### 6. incomes (Recebimentos)
Income records, optionally linked to a week.
- id (uuid PK), month_id (FK→months), week_id (FK→weeks, nullable),
  description, amount, receipt_date, note, created_at

### 7. variable_expenses (Gastos Variáveis)
Variable expenses that reduce available balance. Not tied to a specific week.
- id (uuid PK), month_id (FK→months, nullable), description, amount, expense_date, created_at

### 8. history (Histórico)
Audit log of important system events.
- id (uuid PK), event_type, description, event_time
- Optional FKs: month_id, week_id, bill_id, income_id, expense_id for entity tracking.

## Indexes
- Foreign key columns (month_id, week_id, master_bill_id, category_id)
- (month, year) on months
- (month_id, order) on weeks
- expense_date on variable_expenses
- receipt_date on incomes
- event_type on history

## Security (RLS)
- RLS enabled on ALL tables.
- All policies use `TO anon, authenticated` with `USING (true)` / `WITH CHECK (true)`
  because this is a single-tenant no-auth app — the data is intentionally public/shared.
- 4 policies per table (SELECT, INSERT, UPDATE, DELETE).

## Triggers
- `set_updated_at()`: generic trigger function that sets `updated_at = now()` on UPDATE.
- Applied to master_bills and month_bills.

## Default Data
- Seeds 7 default categories (Casa, Veículo, Cartões, Lazer, Saúde, Mercado, Outros).
*/

-- ============================================================
-- ENUMS
-- ============================================================

DO $$ BEGIN
  CREATE TYPE priority_type AS ENUM ('alta', 'media', 'baixa');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE TYPE week_status_type AS ENUM ('planejada', 'recebida', 'parcialmente_paga', 'concluida');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE TYPE bill_status_type AS ENUM ('pendente', 'paga', 'cancelada');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE TYPE history_event_type AS ENUM (
    'conta_criada',
    'conta_alterada',
    'conta_movida',
    'conta_paga',
    'conta_desmarcada',
    'conta_cancelada',
    'conta_recorrente_recriada',
    'semana_criada',
    'semana_concluida',
    'semana_alterada',
    'recebimento_cadastrado',
    'recebimento_alterado',
    'gasto_variavel_cadastrado',
    'gasto_variavel_alterado',
    'mes_criado',
    'categoria_criada',
    'categoria_alterada'
  );
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

-- ============================================================
-- TRIGGER FUNCTION: auto-update updated_at
-- ============================================================

CREATE OR REPLACE FUNCTION set_updated_at()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$;

-- ============================================================
-- 1. CATEGORIES
-- ============================================================

CREATE TABLE IF NOT EXISTS categories (
  id          uuid        PRIMARY KEY DEFAULT gen_random_uuid(),
  name        text        NOT NULL,
  color       text        NOT NULL DEFAULT '#64748b',
  icon        text        NOT NULL DEFAULT 'Package',
  created_at  timestamptz NOT NULL DEFAULT now(),

  CONSTRAINT categories_name_not_empty CHECK (length(trim(name)) > 0),
  CONSTRAINT categories_color_not_empty CHECK (length(trim(color)) > 0)
);

ALTER TABLE categories ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "anon_select_categories" ON categories;
CREATE POLICY "anon_select_categories" ON categories FOR SELECT
  TO anon, authenticated USING (true);

DROP POLICY IF EXISTS "anon_insert_categories" ON categories;
CREATE POLICY "anon_insert_categories" ON categories FOR INSERT
  TO anon, authenticated WITH CHECK (true);

DROP POLICY IF EXISTS "anon_update_categories" ON categories;
CREATE POLICY "anon_update_categories" ON categories FOR UPDATE
  TO anon, authenticated USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS "anon_delete_categories" ON categories;
CREATE POLICY "anon_delete_categories" ON categories FOR DELETE
  TO anon, authenticated USING (true);

-- ============================================================
-- 2. MASTER_BILLS (Cadastro Mestre de Contas)
-- ============================================================

CREATE TABLE IF NOT EXISTS master_bills (
  id           uuid           PRIMARY KEY DEFAULT gen_random_uuid(),
  name         text           NOT NULL,
  description  text           DEFAULT '',
  amount       numeric(12,2)  NOT NULL DEFAULT 0,
  category_id  uuid           REFERENCES categories(id) ON DELETE SET NULL,
  due_date     date,
  note         text           DEFAULT '',
  icon         text           NOT NULL DEFAULT 'Package',
  recurring    boolean        NOT NULL DEFAULT false,
  priority     priority_type  NOT NULL DEFAULT 'media',
  active       boolean        NOT NULL DEFAULT true,
  created_at   timestamptz    NOT NULL DEFAULT now(),
  updated_at   timestamptz    NOT NULL DEFAULT now(),

  CONSTRAINT master_bills_name_not_empty CHECK (length(trim(name)) > 0),
  CONSTRAINT master_bills_amount_nonneg CHECK (amount >= 0)
);

ALTER TABLE master_bills ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "anon_select_master_bills" ON master_bills;
CREATE POLICY "anon_select_master_bills" ON master_bills FOR SELECT
  TO anon, authenticated USING (true);

DROP POLICY IF EXISTS "anon_insert_master_bills" ON master_bills;
CREATE POLICY "anon_insert_master_bills" ON master_bills FOR INSERT
  TO anon, authenticated WITH CHECK (true);

DROP POLICY IF EXISTS "anon_update_master_bills" ON master_bills;
CREATE POLICY "anon_update_master_bills" ON master_bills FOR UPDATE
  TO anon, authenticated USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS "anon_delete_master_bills" ON master_bills;
CREATE POLICY "anon_delete_master_bills" ON master_bills FOR DELETE
  TO anon, authenticated USING (true);

DROP TRIGGER IF EXISTS trg_master_bills_updated_at ON master_bills;
CREATE TRIGGER trg_master_bills_updated_at
  BEFORE UPDATE ON master_bills
  FOR EACH ROW EXECUTE FUNCTION set_updated_at();

-- ============================================================
-- 3. MONTHS
-- ============================================================

CREATE TABLE IF NOT EXISTS months (
  id          uuid        PRIMARY KEY DEFAULT gen_random_uuid(),
  month       integer     NOT NULL,
  year        integer     NOT NULL,
  name        text        NOT NULL,
  created_at  timestamptz NOT NULL DEFAULT now(),

  CONSTRAINT months_month_valid CHECK (month >= 1 AND month <= 12),
  CONSTRAINT months_year_positive CHECK (year >= 2000),
  CONSTRAINT months_name_not_empty CHECK (length(trim(name)) > 0)
);

CREATE UNIQUE INDEX IF NOT EXISTS idx_months_month_year ON months (month, year);

ALTER TABLE months ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "anon_select_months" ON months;
CREATE POLICY "anon_select_months" ON months FOR SELECT
  TO anon, authenticated USING (true);

DROP POLICY IF EXISTS "anon_insert_months" ON months;
CREATE POLICY "anon_insert_months" ON months FOR INSERT
  TO anon, authenticated WITH CHECK (true);

DROP POLICY IF EXISTS "anon_update_months" ON months;
CREATE POLICY "anon_update_months" ON months FOR UPDATE
  TO anon, authenticated USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS "anon_delete_months" ON months;
CREATE POLICY "anon_delete_months" ON months FOR DELETE
  TO anon, authenticated USING (true);

-- ============================================================
-- 4. WEEKS
-- ============================================================

CREATE TABLE IF NOT EXISTS weeks (
  id                    uuid               PRIMARY KEY DEFAULT gen_random_uuid(),
  month_id              uuid               NOT NULL REFERENCES months(id) ON DELETE CASCADE,
  name                  text               NOT NULL,
  "order"               integer            NOT NULL,
  start_date            date,
  end_date              date,
  expected_receipt_date date,
  status                week_status_type   NOT NULL DEFAULT 'planejada',
  completed_at          timestamptz,
  created_at            timestamptz         NOT NULL DEFAULT now(),

  CONSTRAINT weeks_name_not_empty CHECK (length(trim(name)) > 0),
  CONSTRAINT weeks_order_positive CHECK ("order" >= 1),
  CONSTRAINT weeks_date_order CHECK (
    start_date IS NULL OR end_date IS NULL OR start_date <= end_date
  )
);

CREATE UNIQUE INDEX IF NOT EXISTS idx_weeks_month_order ON weeks (month_id, "order");
CREATE INDEX IF NOT EXISTS idx_weeks_month_id ON weeks (month_id);

ALTER TABLE weeks ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "anon_select_weeks" ON weeks;
CREATE POLICY "anon_select_weeks" ON weeks FOR SELECT
  TO anon, authenticated USING (true);

DROP POLICY IF EXISTS "anon_insert_weeks" ON weeks;
CREATE POLICY "anon_insert_weeks" ON weeks FOR INSERT
  TO anon, authenticated WITH CHECK (true);

DROP POLICY IF EXISTS "anon_update_weeks" ON weeks;
CREATE POLICY "anon_update_weeks" ON weeks FOR UPDATE
  TO anon, authenticated USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS "anon_delete_weeks" ON weeks;
CREATE POLICY "anon_delete_weeks" ON weeks FOR DELETE
  TO anon, authenticated USING (true);

-- ============================================================
-- 5. MONTH_BILLS (Planejamento das Contas)
-- ============================================================

CREATE TABLE IF NOT EXISTS month_bills (
  id             uuid              PRIMARY KEY DEFAULT gen_random_uuid(),
  month_id       uuid              NOT NULL REFERENCES months(id) ON DELETE CASCADE,
  week_id        uuid              REFERENCES weeks(id) ON DELETE SET NULL,
  master_bill_id uuid              REFERENCES master_bills(id) ON DELETE SET NULL,
  amount         numeric(12,2)     NOT NULL DEFAULT 0,
  status         bill_status_type  NOT NULL DEFAULT 'pendente',
  priority       priority_type     NOT NULL DEFAULT 'media',
  paid           boolean           NOT NULL DEFAULT false,
  paid_at        timestamptz,
  due_date       date,
  note           text              DEFAULT '',
  created_at     timestamptz       NOT NULL DEFAULT now(),
  updated_at     timestamptz       NOT NULL DEFAULT now(),

  CONSTRAINT month_bills_amount_nonneg CHECK (amount >= 0),
  CONSTRAINT month_bills_paid_consistent CHECK (
    (paid = true AND status = 'paga') OR
    (paid = false AND status != 'paga')
  )
);

CREATE INDEX IF NOT EXISTS idx_month_bills_month_id ON month_bills (month_id);
CREATE INDEX IF NOT EXISTS idx_month_bills_week_id ON month_bills (week_id);
CREATE INDEX IF NOT EXISTS idx_month_bills_master_bill_id ON month_bills (master_bill_id);
CREATE INDEX IF NOT EXISTS idx_month_bills_status ON month_bills (status);

ALTER TABLE month_bills ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "anon_select_month_bills" ON month_bills;
CREATE POLICY "anon_select_month_bills" ON month_bills FOR SELECT
  TO anon, authenticated USING (true);

DROP POLICY IF EXISTS "anon_insert_month_bills" ON month_bills;
CREATE POLICY "anon_insert_month_bills" ON month_bills FOR INSERT
  TO anon, authenticated WITH CHECK (true);

DROP POLICY IF EXISTS "anon_update_month_bills" ON month_bills;
CREATE POLICY "anon_update_month_bills" ON month_bills FOR UPDATE
  TO anon, authenticated USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS "anon_delete_month_bills" ON month_bills;
CREATE POLICY "anon_delete_month_bills" ON month_bills FOR DELETE
  TO anon, authenticated USING (true);

DROP TRIGGER IF EXISTS trg_month_bills_updated_at ON month_bills;
CREATE TRIGGER trg_month_bills_updated_at
  BEFORE UPDATE ON month_bills
  FOR EACH ROW EXECUTE FUNCTION set_updated_at();

-- ============================================================
-- 6. INCOMES (Recebimentos)
-- ============================================================

CREATE TABLE IF NOT EXISTS incomes (
  id            uuid           PRIMARY KEY DEFAULT gen_random_uuid(),
  month_id      uuid           NOT NULL REFERENCES months(id) ON DELETE CASCADE,
  week_id       uuid           REFERENCES weeks(id) ON DELETE SET NULL,
  description   text           NOT NULL,
  amount        numeric(12,2)  NOT NULL DEFAULT 0,
  receipt_date  date,
  note          text           DEFAULT '',
  created_at    timestamptz    NOT NULL DEFAULT now(),

  CONSTRAINT incomes_description_not_empty CHECK (length(trim(description)) > 0),
  CONSTRAINT incomes_amount_positive CHECK (amount >= 0)
);

CREATE INDEX IF NOT EXISTS idx_incomes_month_id ON incomes (month_id);
CREATE INDEX IF NOT EXISTS idx_incomes_week_id ON incomes (week_id);
CREATE INDEX IF NOT EXISTS idx_incomes_receipt_date ON incomes (receipt_date);

ALTER TABLE incomes ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "anon_select_incomes" ON incomes;
CREATE POLICY "anon_select_incomes" ON incomes FOR SELECT
  TO anon, authenticated USING (true);

DROP POLICY IF EXISTS "anon_insert_incomes" ON incomes;
CREATE POLICY "anon_insert_incomes" ON incomes FOR INSERT
  TO anon, authenticated WITH CHECK (true);

DROP POLICY IF EXISTS "anon_update_incomes" ON incomes;
CREATE POLICY "anon_update_incomes" ON incomes FOR UPDATE
  TO anon, authenticated USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS "anon_delete_incomes" ON incomes;
CREATE POLICY "anon_delete_incomes" ON incomes FOR DELETE
  TO anon, authenticated USING (true);

-- ============================================================
-- 7. VARIABLE_EXPENSES (Gastos Variáveis)
-- ============================================================

CREATE TABLE IF NOT EXISTS variable_expenses (
  id            uuid           PRIMARY KEY DEFAULT gen_random_uuid(),
  month_id      uuid           REFERENCES months(id) ON DELETE CASCADE,
  description   text           NOT NULL,
  amount        numeric(12,2)  NOT NULL DEFAULT 0,
  expense_date   date           NOT NULL,
  created_at    timestamptz    NOT NULL DEFAULT now(),

  CONSTRAINT variable_expenses_description_not_empty CHECK (length(trim(description)) > 0),
  CONSTRAINT variable_expenses_amount_positive CHECK (amount >= 0)
);

CREATE INDEX IF NOT EXISTS idx_variable_expenses_month_id ON variable_expenses (month_id);
CREATE INDEX IF NOT EXISTS idx_variable_expenses_expense_date ON variable_expenses (expense_date);

ALTER TABLE variable_expenses ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "anon_select_variable_expenses" ON variable_expenses;
CREATE POLICY "anon_select_variable_expenses" ON variable_expenses FOR SELECT
  TO anon, authenticated USING (true);

DROP POLICY IF EXISTS "anon_insert_variable_expenses" ON variable_expenses;
CREATE POLICY "anon_insert_variable_expenses" ON variable_expenses FOR INSERT
  TO anon, authenticated WITH CHECK (true);

DROP POLICY IF EXISTS "anon_update_variable_expenses" ON variable_expenses;
CREATE POLICY "anon_update_variable_expenses" ON variable_expenses FOR UPDATE
  TO anon, authenticated USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS "anon_delete_variable_expenses" ON variable_expenses;
CREATE POLICY "anon_delete_variable_expenses" ON variable_expenses FOR DELETE
  TO anon, authenticated USING (true);

-- ============================================================
-- 8. HISTORY (Histórico de Eventos)
-- ============================================================

CREATE TABLE IF NOT EXISTS history (
  id            uuid               PRIMARY KEY DEFAULT gen_random_uuid(),
  event_type    history_event_type NOT NULL,
  description   text               NOT NULL,
  event_time    timestamptz        NOT NULL DEFAULT now(),
  month_id      uuid               REFERENCES months(id) ON DELETE SET NULL,
  week_id       uuid               REFERENCES weeks(id) ON DELETE SET NULL,
  bill_id       uuid               REFERENCES month_bills(id) ON DELETE SET NULL,
  income_id     uuid               REFERENCES incomes(id) ON DELETE SET NULL,
  expense_id    uuid               REFERENCES variable_expenses(id) ON DELETE SET NULL,

  CONSTRAINT history_description_not_empty CHECK (length(trim(description)) > 0)
);

CREATE INDEX IF NOT EXISTS idx_history_event_type ON history (event_type);
CREATE INDEX IF NOT EXISTS idx_history_event_time ON history (event_time DESC);
CREATE INDEX IF NOT EXISTS idx_history_month_id ON history (month_id);

ALTER TABLE history ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "anon_select_history" ON history;
CREATE POLICY "anon_select_history" ON history FOR SELECT
  TO anon, authenticated USING (true);

DROP POLICY IF EXISTS "anon_insert_history" ON history;
CREATE POLICY "anon_insert_history" ON history FOR INSERT
  TO anon, authenticated WITH CHECK (true);

DROP POLICY IF EXISTS "anon_update_history" ON history;
CREATE POLICY "anon_update_history" ON history FOR UPDATE
  TO anon, authenticated USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS "anon_delete_history" ON history;
CREATE POLICY "anon_delete_history" ON history FOR DELETE
  TO anon, authenticated USING (true);

-- ============================================================
-- SEED DEFAULT CATEGORIES
-- ============================================================

INSERT INTO categories (name, color, icon)
VALUES
  ('Casa',      '#3b82f6', 'Home'),
  ('Veículo',   '#10b981', 'Car'),
  ('Cartões',   '#8b5cf6', 'CreditCard'),
  ('Lazer',     '#f59e0b', 'Gamepad2'),
  ('Saúde',     '#ef4444', 'HeartPulse'),
  ('Mercado',   '#14b8a6', 'ShoppingCart'),
  ('Outros',    '#64748b', 'Package')
ON CONFLICT DO NOTHING;
