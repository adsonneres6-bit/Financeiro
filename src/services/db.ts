import { supabase } from '../lib/supabase';
import type {
  Category,
  MasterBill,
  Month,
  Week,
  Bill,
  Income,
  VariableExpense,
  HistoryEntry,
  HistoryEventType,
  Operator,
  Priority,
} from '../types';

/* ──────────────────────────────────────────────────────────
   Logging helpers
   ────────────────────────────────────────────────────────── */

type Row = Record<string, any>;

function dbLog(table: string, op: string, params?: unknown) {
  console.debug(`[DB] ${op} → ${table}`, params !== undefined ? params : '');
}

function dbError(table: string, op: string, error: any, params?: unknown): never {
  const msg = error?.message ?? String(error);
  const code = error?.code ?? error?.status ?? 'unknown';
  const details = error?.details ?? '';
  const hint = error?.hint ?? '';
  console.error(
    `[DB ERROR] ${op} → ${table}\n` +
    `  code: ${code}\n` +
    `  message: ${msg}\n` +
    (details ? `  details: ${details}\n` : '') +
    (hint ? `  hint: ${hint}\n` : '') +
    `  params: ${JSON.stringify(params ?? null, null, 2)}`,
    error,
  );
  throw new Error(`[${table}/${op}] ${msg}${code !== 'unknown' ? ` (code: ${code})` : ''}`);
}

/* ──────────────────────────────────────────────────────────
   Snake-case ↔ camelCase mappers
   ────────────────────────────────────────────────────────── */

function mapCategory(r: Row): Category {
  return {
    id: r.id,
    name: r.name,
    color: r.color,
    icon: r.icon,
    createdAt: r.created_at,
  };
}

function mapMasterBill(r: Row): MasterBill {
  return {
    id: r.id,
    name: r.name,
    description: r.description ?? null,
    amount: Number(r.amount),
    categoryId: r.category_id ?? null,
    dueDate: r.due_date ?? null,
    note: r.note ?? null,
    icon: r.icon,
    recurring: r.recurring,
    priority: r.priority,
    active: r.active,
    createdAt: r.created_at,
    updatedAt: r.updated_at,
  };
}

function mapMonth(r: Row): Month {
  return {
    id: r.id,
    month: r.month,
    year: r.year,
    name: r.name,
    createdAt: r.created_at,
  };
}

function mapWeek(r: Row): Week {
  return {
    id: r.id,
    monthId: r.month_id,
    name: r.name,
    order: r.order,
    startDate: r.start_date ?? null,
    endDate: r.end_date ?? null,
    expectedReceiptDate: r.expected_receipt_date ?? null,
    status: r.status,
    completedAt: r.completed_at ?? null,
    createdAt: r.created_at,
  };
}

function mapBill(r: Row): Bill {
  return {
    id: r.id,
    monthId: r.month_id,
    weekId: r.week_id ?? null,
    masterBillId: r.master_bill_id ?? null,
    name: r.name,
    description: r.description ?? null,
    amount: Number(r.amount),
    categoryId: r.category_id ?? null,
    dueDate: r.due_date ?? null,
    note: r.note ?? null,
    icon: r.icon,
    priority: r.priority,
    recurring: r.recurring,
    active: r.active ?? true,
    paid: r.paid,
    paidAt: r.paid_at ?? null,
    createdAt: r.created_at,
  };
}

function mapIncome(r: Row): Income {
  return {
    id: r.id,
    monthId: r.month_id,
    weekId: r.week_id ?? null,
    name: r.description,
    amount: Number(r.amount),
    date: r.receipt_date ?? r.created_at,
    note: r.note ?? null,
    createdAt: r.created_at,
  };
}

function mapVariableExpense(r: Row): VariableExpense {
  return {
    id: r.id,
    monthId: r.month_id ?? '',
    name: r.description,
    amount: Number(r.amount),
    date: r.expense_date ?? r.created_at,
    createdAt: r.created_at,
    createdByName: r.created_by_name ?? null,
    updatedByName: r.updated_by_name ?? null,
  };
}

function mapHistory(r: Row): HistoryEntry {
  return {
    id: r.id,
    eventType: r.event_type,
    description: r.description,
    eventTime: r.event_time,
    monthId: r.month_id ?? null,
    weekId: r.week_id ?? null,
    billId: r.bill_id ?? null,
    incomeId: r.income_id ?? null,
    expenseId: r.expense_id ?? null,
    operatorId: r.operator_id ?? null,
    operatorName: r.operator_name ?? '',
  };
}

/* ──────────────────────────────────────────────────────────
   Generic fetch helper
   ────────────────────────────────────────────────────────── */

async function fetchAll<T>(table: string, mapper: (r: Row) => T): Promise<T[]> {
  dbLog(table, 'SELECT *');
  const { data, error } = await supabase.from(table).select('*');
  if (error) dbError(table, 'SELECT *', error);
  console.debug(`[DB] SELECT * ← ${table}: ${(data as Row[]).length} rows`);
  return (data as Row[]).map(mapper);
}

/* ──────────────────────────────────────────────────────────
   Categories
   ────────────────────────────────────────────────────────── */

export async function fetchCategories(): Promise<Category[]> {
  return fetchAll('categories', mapCategory);
}

export async function insertCategory(input: { name: string; color: string; icon: string }): Promise<Category> {
  dbLog('categories', 'INSERT', input);
  const { data, error } = await supabase.from('categories').insert(input).select('*').single();
  if (error) dbError('categories', 'INSERT', error, input);
  return mapCategory(data as Row);
}

export async function updateCategory(id: string, patch: { name?: string; color?: string; icon?: string }): Promise<void> {
  dbLog('categories', 'UPDATE', { id, ...patch });
  const { error } = await supabase.from('categories').update(patch).eq('id', id);
  if (error) dbError('categories', 'UPDATE', error, { id, ...patch });
}

export async function deleteCategory(id: string): Promise<void> {
  dbLog('categories', 'DELETE', { id });
  const { error } = await supabase.from('categories').delete().eq('id', id);
  if (error) dbError('categories', 'DELETE', error, { id });
}

/* ──────────────────────────────────────────────────────────
   Months
   ────────────────────────────────────────────────────────── */

export async function fetchMonths(): Promise<Month[]> {
  return fetchAll('months', mapMonth);
}

export async function insertMonth(input: { month: number; year: number; name: string }): Promise<Month> {
  dbLog('months', 'INSERT', input);
  const { data, error } = await supabase.from('months').insert(input).select('*').single();
  if (error) dbError('months', 'INSERT', error, input);
  return mapMonth(data as Row);
}

export async function deleteMonth(id: string): Promise<void> {
  dbLog('months', 'DELETE', { id });
  const { error } = await supabase.from('months').delete().eq('id', id);
  if (error) dbError('months', 'DELETE', error, { id });
}

/* ──────────────────────────────────────────────────────────
   Weeks
   ────────────────────────────────────────────────────────── */

export async function fetchWeeks(): Promise<Week[]> {
  return fetchAll('weeks', mapWeek);
}

export async function insertWeeks(
  weeks: Array<{ monthId: string; name: string; order: number; startDate?: string; endDate?: string; expectedReceiptDate?: string }>,
): Promise<Week[]> {
  const rows = weeks.map((w) => ({
    month_id: w.monthId,
    name: w.name,
    order: w.order,
    start_date: w.startDate || null,
    end_date: w.endDate || null,
    expected_receipt_date: w.expectedReceiptDate || null,
  }));
  dbLog('weeks', 'INSERT (batch)', rows);
  const { data, error } = await supabase.from('weeks').insert(rows).select('*');
  if (error) dbError('weeks', 'INSERT (batch)', error, rows);
  return (data as Row[]).map(mapWeek);
}

export async function updateWeek(
  id: string,
  patch: { name?: string; startDate?: string | null; endDate?: string | null; expectedReceiptDate?: string | null },
): Promise<void> {
  const snake: Record<string, unknown> = {};
  if ('name' in patch) snake.name = patch.name;
  if ('startDate' in patch) snake.start_date = patch.startDate ?? null;
  if ('endDate' in patch) snake.end_date = patch.endDate ?? null;
  if ('expectedReceiptDate' in patch) snake.expected_receipt_date = patch.expectedReceiptDate ?? null;
  dbLog('weeks', 'UPDATE', { id, ...snake });
  const { error } = await supabase.from('weeks').update(snake).eq('id', id);
  if (error) dbError('weeks', 'UPDATE', error, { id, ...snake });
}

export async function deleteWeek(id: string): Promise<void> {
  dbLog('weeks', 'DELETE', { id });
  const { error } = await supabase.from('weeks').delete().eq('id', id);
  if (error) dbError('weeks', 'DELETE', error, { id });
}

/* ──────────────────────────────────────────────────────────
   Master Bills
   ────────────────────────────────────────────────────────── */

export async function fetchMasterBills(): Promise<MasterBill[]> {
  return fetchAll('master_bills', mapMasterBill);
}

export async function insertMasterBill(input: {
  name: string; description?: string; amount: number; categoryId?: string | null;
  dueDate?: string; note?: string; icon: string; recurring: boolean; priority: Priority; active: boolean;
}): Promise<MasterBill> {
  const row = {
    name: input.name, description: input.description || '', amount: input.amount,
    category_id: input.categoryId ?? null, due_date: input.dueDate || null,
    note: input.note || '', icon: input.icon, recurring: input.recurring,
    priority: input.priority, active: input.active,
  };
  dbLog('master_bills', 'INSERT', row);
  const { data, error } = await supabase.from('master_bills').insert(row).select('*').single();
  if (error) dbError('master_bills', 'INSERT', error, row);
  return mapMasterBill(data as Row);
}

export async function updateMasterBill(id: string, patch: Partial<{
  name: string; description: string; amount: number; categoryId: string | null;
  dueDate: string | null; note: string; icon: string; recurring: boolean; priority: Priority; active: boolean;
}>): Promise<void> {
  const snake: Record<string, unknown> = {};
  if ('name' in patch) snake.name = patch.name;
  if ('description' in patch) snake.description = patch.description;
  if ('amount' in patch) snake.amount = patch.amount;
  if ('categoryId' in patch) snake.category_id = patch.categoryId;
  if ('dueDate' in patch) snake.due_date = patch.dueDate;
  if ('note' in patch) snake.note = patch.note;
  if ('icon' in patch) snake.icon = patch.icon;
  if ('recurring' in patch) snake.recurring = patch.recurring;
  if ('priority' in patch) snake.priority = patch.priority;
  if ('active' in patch) snake.active = patch.active;
  dbLog('master_bills', 'UPDATE', { id, ...snake });
  const { error } = await supabase.from('master_bills').update(snake).eq('id', id);
  if (error) dbError('master_bills', 'UPDATE', error, { id, ...snake });
}

export async function deleteMasterBill(id: string): Promise<void> {
  dbLog('master_bills', 'DELETE', { id });
  const { error } = await supabase.from('master_bills').delete().eq('id', id);
  if (error) dbError('master_bills', 'DELETE', error, { id });
}

/* ──────────────────────────────────────────────────────────
   Month Bills
   ────────────────────────────────────────────────────────── */

export async function fetchBills(): Promise<Bill[]> {
  return fetchAll('month_bills', mapBill);
}

export async function insertBill(input: {
  monthId: string; weekId?: string | null; masterBillId?: string | null; name: string;
  description?: string; amount: number; categoryId?: string | null; dueDate?: string;
  note?: string; icon: string; priority: Priority; recurring: boolean; active: boolean;
}): Promise<Bill> {
  const row = {
    month_id: input.monthId, week_id: input.weekId ?? null, master_bill_id: input.masterBillId ?? null,
    name: input.name, description: input.description || '', amount: input.amount,
    category_id: input.categoryId ?? null, due_date: input.dueDate || null,
    note: input.note || '', icon: input.icon, priority: input.priority,
    recurring: input.recurring, active: input.active, paid: false, status: 'pendente',
  };
  dbLog('month_bills', 'INSERT', row);
  const { data, error } = await supabase.from('month_bills').insert(row).select('*').single();
  if (error) dbError('month_bills', 'INSERT', error, row);
  return mapBill(data as Row);
}

export async function insertBills(inputs: Array<{
  monthId: string; weekId?: string | null; masterBillId?: string | null; name: string;
  description?: string; amount: number; categoryId?: string | null; dueDate?: string;
  note?: string; icon: string; priority: Priority; recurring: boolean; active: boolean;
}>): Promise<Bill[]> {
  const rows = inputs.map((input) => ({
    month_id: input.monthId, week_id: input.weekId ?? null, master_bill_id: input.masterBillId ?? null,
    name: input.name, description: input.description || '', amount: input.amount,
    category_id: input.categoryId ?? null, due_date: input.dueDate || null,
    note: input.note || '', icon: input.icon, priority: input.priority,
    recurring: input.recurring, active: input.active, paid: false, status: 'pendente',
  }));
  dbLog('month_bills', 'INSERT (batch)', rows);
  const { data, error } = await supabase.from('month_bills').insert(rows).select('*');
  if (error) dbError('month_bills', 'INSERT (batch)', error, rows);
  return (data as Row[]).map(mapBill);
}

export async function updateBill(id: string, patch: Partial<{
  weekId: string | null; name: string; description: string | null; amount: number;
  categoryId: string | null; dueDate: string | null; note: string | null; icon: string;
  priority: Priority; recurring: boolean; active: boolean; paid: boolean; paidAt: string | null;
}>): Promise<void> {
  const snake: Record<string, unknown> = {};
  if ('weekId' in patch) snake.week_id = patch.weekId;
  if ('name' in patch) snake.name = patch.name;
  if ('description' in patch) snake.description = patch.description;
  if ('amount' in patch) snake.amount = patch.amount;
  if ('categoryId' in patch) snake.category_id = patch.categoryId;
  if ('dueDate' in patch) snake.due_date = patch.dueDate;
  if ('note' in patch) snake.note = patch.note;
  if ('icon' in patch) snake.icon = patch.icon;
  if ('priority' in patch) snake.priority = patch.priority;
  if ('recurring' in patch) snake.recurring = patch.recurring;
  if ('active' in patch) snake.active = patch.active;
  if ('paid' in patch) {
    snake.paid = patch.paid;
    snake.status = patch.paid ? 'paga' : 'pendente';
    snake.paid_at = patch.paid ? (patch.paidAt ?? new Date().toISOString()) : null;
  }
  dbLog('month_bills', 'UPDATE', { id, ...snake });
  const { error } = await supabase.from('month_bills').update(snake).eq('id', id);
  if (error) dbError('month_bills', 'UPDATE', error, { id, ...snake });
}

export async function deleteBill(id: string): Promise<void> {
  dbLog('month_bills', 'DELETE', { id });
  const { error } = await supabase.from('month_bills').delete().eq('id', id);
  if (error) dbError('month_bills', 'DELETE', error, { id });
}

/* ──────────────────────────────────────────────────────────
   Incomes
   ────────────────────────────────────────────────────────── */

export async function fetchIncomes(): Promise<Income[]> {
  return fetchAll('incomes', mapIncome);
}

export async function insertIncome(input: {
  monthId: string; weekId?: string | null; name: string; amount: number; date: string; note?: string;
}): Promise<Income> {
  const row = {
    month_id: input.monthId, week_id: input.weekId ?? null, description: input.name,
    amount: input.amount, receipt_date: input.date, note: input.note || '',
  };
  dbLog('incomes', 'INSERT', row);
  const { data, error } = await supabase.from('incomes').insert(row).select('*').single();
  if (error) dbError('incomes', 'INSERT', error, row);
  return mapIncome(data as Row);
}

export async function updateIncome(id: string, patch: Partial<{
  weekId: string | null; name: string; amount: number; date: string; note: string | null;
}>): Promise<void> {
  const snake: Record<string, unknown> = {};
  if ('weekId' in patch) snake.week_id = patch.weekId;
  if ('name' in patch) snake.description = patch.name;
  if ('amount' in patch) snake.amount = patch.amount;
  if ('date' in patch) snake.receipt_date = patch.date;
  if ('note' in patch) snake.note = patch.note;
  dbLog('incomes', 'UPDATE', { id, ...snake });
  const { error } = await supabase.from('incomes').update(snake).eq('id', id);
  if (error) dbError('incomes', 'UPDATE', error, { id, ...snake });
}

export async function deleteIncome(id: string): Promise<void> {
  dbLog('incomes', 'DELETE', { id });
  const { error } = await supabase.from('incomes').delete().eq('id', id);
  if (error) dbError('incomes', 'DELETE', error, { id });
}

/* ──────────────────────────────────────────────────────────
   Variable Expenses
   ────────────────────────────────────────────────────────── */

export async function fetchVariableExpenses(): Promise<VariableExpense[]> {
  return fetchAll('variable_expenses', mapVariableExpense);
}

export async function insertVariableExpense(input: {
  monthId: string; name: string; amount: number; date: string;
  operatorId?: string | null; operatorName?: string | null;
}): Promise<VariableExpense> {
  const row: Record<string, unknown> = {
    month_id: input.monthId || null, description: input.name,
    amount: input.amount, expense_date: input.date,
  };
  if (input.operatorId) row.created_by = input.operatorId;
  if (input.operatorName) row.created_by_name = input.operatorName;
  dbLog('variable_expenses', 'INSERT', row);
  const { data, error } = await supabase.from('variable_expenses').insert(row).select('*').single();
  if (error) dbError('variable_expenses', 'INSERT', error, row);
  return mapVariableExpense(data as Row);
}

export async function updateVariableExpense(id: string, patch: Partial<{
  name: string; amount: number; date: string | null;
  operatorId?: string | null; operatorName?: string | null;
}>): Promise<void> {
  const snake: Record<string, unknown> = {};
  if ('name' in patch) snake.description = patch.name;
  if ('amount' in patch) snake.amount = patch.amount;
  if ('date' in patch) snake.expense_date = patch.date;
  if (patch.operatorId) snake.updated_by = patch.operatorId;
  if (patch.operatorName) snake.updated_by_name = patch.operatorName;
  dbLog('variable_expenses', 'UPDATE', { id, ...snake });
  const { error } = await supabase.from('variable_expenses').update(snake).eq('id', id);
  if (error) dbError('variable_expenses', 'UPDATE', error, { id, ...snake });
}

export async function deleteVariableExpense(id: string): Promise<void> {
  dbLog('variable_expenses', 'DELETE', { id });
  const { error } = await supabase.from('variable_expenses').delete().eq('id', id);
  if (error) dbError('variable_expenses', 'DELETE', error, { id });
}

/* ──────────────────────────────────────────────────────────
   History
   ────────────────────────────────────────────────────────── */

export async function fetchHistory(): Promise<HistoryEntry[]> {
  dbLog('history', 'SELECT * ORDER BY event_time DESC LIMIT 500');
  const { data, error } = await supabase.from('history').select('*').order('event_time', { ascending: false }).limit(500);
  if (error) dbError('history', 'SELECT *', error);
  return (data as Row[]).map(mapHistory);
}

export async function insertHistory(input: {
  eventType: HistoryEventType; description: string; monthId?: string | null;
  weekId?: string | null; billId?: string | null; incomeId?: string | null; expenseId?: string | null;
  operatorId?: string | null; operatorName?: string;
}): Promise<void> {
  const row = {
    event_type: input.eventType, description: input.description,
    month_id: input.monthId ?? null, week_id: input.weekId ?? null,
    bill_id: input.billId ?? null, income_id: input.incomeId ?? null,
    expense_id: input.expenseId ?? null,
    operator_id: input.operatorId ?? null,
    operator_name: input.operatorName ?? '',
  };
  const { error } = await supabase.from('history').insert(row);
  if (error) {
    console.warn('[DB] history INSERT failed (non-fatal):', error.message);
  }
}

/* ── Operators ── */

export async function fetchOperatorByPhone(phone: string): Promise<Operator | null> {
  const { data, error } = await supabase.from('operators').select('*').eq('phone', phone).maybeSingle();
  if (error) throw error;
  if (!data) return null;
  const r = data as Row;
  return {
    id: r.id, name: r.name, phone: r.phone, active: r.active,
    createdAt: r.created_at, updatedAt: r.updated_at,
  };
}

/* ──────────────────────────────────────────────────────────
   App Settings — theme + currentMonthId in localStorage
   ────────────────────────────────────────────────────────── */

const SETTINGS_KEY = 'fluxo-settings';

interface AppSettings {
  theme: 'light' | 'dark';
  currentMonthId: string | null;
}

export function loadSettings(): AppSettings {
  try {
    const raw = localStorage.getItem(SETTINGS_KEY);
    if (raw) return JSON.parse(raw) as AppSettings;
  } catch {
    // ignore
  }
  return { theme: 'dark', currentMonthId: null };
}

export function saveSettings(settings: AppSettings): void {
  try {
    localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings));
  } catch {
    // ignore
  }
}
