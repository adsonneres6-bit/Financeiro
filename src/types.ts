export type Priority = 'alta' | 'media' | 'baixa';
export type Theme = 'light' | 'dark';
export type WeekStatus = 'planejada' | 'recebida' | 'parcialmente_paga' | 'concluida';
export type BillStatus = 'pendente' | 'paga' | 'cancelada';

export type HistoryEventType =
  | 'conta_criada'
  | 'conta_alterada'
  | 'conta_movida'
  | 'conta_paga'
  | 'conta_desmarcada'
  | 'conta_cancelada'
  | 'conta_recorrente_recriada'
  | 'semana_criada'
  | 'semana_concluida'
  | 'semana_alterada'
  | 'recebimento_cadastrado'
  | 'recebimento_alterado'
  | 'gasto_variavel_cadastrado'
  | 'gasto_variavel_alterado'
  | 'gasto_variavel_excluido'
  | 'mes_criado'
  | 'categoria_criada'
  | 'categoria_alterada';

export interface Category {
  id: string;
  name: string;
  color: string;
  icon: string;
  createdAt: string;
}

export interface MasterBill {
  id: string;
  name: string;
  description: string | null;
  amount: number;
  categoryId: string | null;
  dueDate: string | null;
  note: string | null;
  icon: string;
  recurring: boolean;
  priority: Priority;
  active: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface Month {
  id: string;
  month: number;
  year: number;
  name: string;
  createdAt: string;
}

export interface Week {
  id: string;
  monthId: string;
  name: string;
  order: number;
  startDate: string | null;
  endDate: string | null;
  expectedReceiptDate: string | null;
  status: WeekStatus;
  completedAt: string | null;
  createdAt: string;
}

export interface Bill {
  id: string;
  monthId: string;
  weekId: string | null;
  masterBillId: string | null;
  name: string;
  description: string | null;
  amount: number;
  categoryId: string | null;
  dueDate: string | null;
  note: string | null;
  icon: string;
  priority: Priority;
  recurring: boolean;
  active: boolean;
  paid: boolean;
  paidAt: string | null;
  createdAt: string;
}

export interface Income {
  id: string;
  monthId: string;
  weekId: string | null;
  name: string;
  amount: number;
  date: string;
  note: string | null;
  createdAt: string;
}

export interface VariableExpense {
  id: string;
  monthId: string;
  name: string;
  amount: number;
  date: string;
  createdAt: string;
  createdByName?: string | null;
  updatedByName?: string | null;
}

export interface Operator {
  id: string;
  name: string;
  phone: string;
  active: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface HistoryEntry {
  id: string;
  eventType: HistoryEventType;
  description: string;
  eventTime: string;
  monthId: string | null;
  weekId: string | null;
  billId: string | null;
  incomeId: string | null;
  expenseId: string | null;
  operatorId: string | null;
  operatorName: string;
}

export interface WeekSummary {
  week: Week;
  totalBills: number;
  totalReceived: number;
  totalVariable: number;
  balance: number;
  paidTotal: number;
  pendingTotal: number;
  billsCount: number;
  paidCount: number;
  pendingCount: number;
  status: WeekStatus;
  accumulatedBalance: number;
  isReceived: boolean;
  neededToRaise: number;
}

export interface MonthSummary {
  totalBills: number;
  totalReceived: number;
  totalVariable: number;
  totalGasto: number;
  accumulatedBalance: number;
  paidTotal: number;
  pendingTotal: number;
  billsCount: number;
  paidCount: number;
  pendingCount: number;
  totalNeededToRaise: number;
}

export interface AppData {
  months: Month[];
  weeks: Week[];
  bills: Bill[];
  incomes: Income[];
  variableExpenses: VariableExpense[];
  categories: Category[];
  currentMonthId: string | null;
  theme: Theme;
}
