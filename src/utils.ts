import type {
  AppData,
  Bill,
  Month,
  MonthSummary,
  Week,
  WeekSummary,
} from './types';
import { priorityOrder } from './storage';

export function formatCurrency(value: number): string {
  const hasDecimals = value % 1 !== 0;
  const abs = Math.abs(value);
  const formatted = new Intl.NumberFormat('pt-BR', {
    style: 'currency',
    currency: 'BRL',
    minimumFractionDigits: hasDecimals ? 2 : 0,
    maximumFractionDigits: hasDecimals ? 2 : 0,
  }).format(abs);
  const sign = value < 0 ? '-' : '';
  return formatted.replace('R$', 'R$ ' + sign);
}

export function dateInputToISO(dateStr: string): string {
  if (!dateStr) return '';
  const [y, m, d] = dateStr.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, d, 12, 0, 0)).toISOString();
}

/**
 * Converts an ISO timestamp back to a date-only string (YYYY-MM-DD)
 * using the UTC date components to preserve the original day.
 */
export function isoToDateInput(iso: string): string {
  if (!iso) return '';
  const d = new Date(iso);
  const y = d.getUTCFullYear();
  const m = String(d.getUTCMonth() + 1).padStart(2, '0');
  const day = String(d.getUTCDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function formatDate(iso: string): string {
  if (!iso) return '-';
  const d = new Date(iso);
  return d.toLocaleDateString('pt-BR', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    timeZone: 'UTC',
  });
}

export function formatDateTime(iso: string): string {
  if (!iso) return '-';
  const d = new Date(iso);
  return d.toLocaleString('pt-BR', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function getWeeksOfMonth(data: AppData, monthId: string): Week[] {
  return data.weeks
    .filter((w) => w.monthId === monthId)
    .sort((a, b) => a.order - b.order);
}

export function getBillsOfWeek(data: AppData, weekId: string): Bill[] {
  return data.bills.filter((b) => b.weekId === weekId);
}

export function getUnplannedBills(data: AppData, monthId: string): Bill[] {
  return data.bills.filter((b) => b.monthId === monthId && b.weekId === null);
}

export function getIncomesOfWeek(data: AppData, weekId: string) {
  return data.incomes.filter((i) => i.weekId === weekId);
}

export function getVariableExpensesOfMonth(data: AppData, monthId: string) {
  return data.variableExpenses.filter((e) => e.monthId === monthId);
}

export function sortBillsByPriority(bills: Bill[]): Bill[] {
  return [...bills].sort((a, b) => priorityOrder[a.priority] - priorityOrder[b.priority]);
}

/**
 * Finds the week whose [startDate, endDate] range contains the given date.
 * Falls back to the first week if no match.
 */
export function findWeekByDate(weeks: Week[], dateISO: string): Week | null {
  if (weeks.length === 0) return null;
  const target = new Date(dateISO).getTime();
  for (const w of weeks) {
    if (w.startDate && w.endDate) {
      const start = new Date(w.startDate).getTime();
      const end = new Date(w.endDate).getTime();
      if (target >= start && target <= end + 24 * 60 * 60 * 1000) return w;
    }
  }
  // If no range matches, return the first week as fallback
  return weeks[0];
}

function isWeekReceived(week: Week, totalReceived: number): boolean {
  if (totalReceived > 0) return true;
  if (week.expectedReceiptDate) {
    const receiptDate = new Date(week.expectedReceiptDate);
    receiptDate.setUTCHours(23, 59, 59, 999);
    const today = new Date();
    today.setUTCHours(0, 0, 0, 0);
    return receiptDate <= today;
  }
  return false;
}

/**
 * Available balance for a specific month:
 * total incomes received - total bills paid - total variable expenses,
 * scoped to the given monthId.
 */
export function computeAvailableBalance(data: AppData, monthId: string): number {
  const totalIncomes = data.incomes
    .filter((i) => i.monthId === monthId)
    .reduce((s, i) => s + i.amount, 0);
  const totalPaidBills = data.bills
    .filter((b) => b.paid && b.monthId === monthId)
    .reduce((s, b) => s + b.amount, 0);
  const totalVariableExpenses = data.variableExpenses
    .filter((e) => e.monthId === monthId)
    .reduce((s, e) => s + e.amount, 0);
  return totalIncomes - totalPaidBills - totalVariableExpenses;
}

/**
 * Returns true if a bill was paid before its week's expected receipt date.
 * Uses the bill's paidAt timestamp vs the week's expectedReceiptDate so the
 * "Paga antecipadamente" status is permanent — it never reverts when the
 * week's receipt date arrives.
 */
export function isBillPaidEarly(data: AppData, bill: Bill): boolean {
  if (!bill.paid || !bill.paidAt || !bill.weekId) return false;
  const week = data.weeks.find((w) => w.id === bill.weekId);
  if (!week || !week.expectedReceiptDate) return false;
  return new Date(bill.paidAt) < new Date(week.expectedReceiptDate);
}

export function computeWeekSummary(
  data: AppData,
  week: Week,
  _priorAccumulated: number,
): WeekSummary {
  const bills = getBillsOfWeek(data, week.id);
  const incomes = getIncomesOfWeek(data, week.id);

  const totalBills = bills.reduce((s, b) => s + b.amount, 0);
  const totalReceived = incomes.reduce((s, i) => s + i.amount, 0);
  // Variable expenses are month-level — not assigned to any week
  const totalVariable = 0;

  const paidBills = bills.filter((b) => b.paid);
  const paidTotal = paidBills.reduce((s, b) => s + b.amount, 0);
  const pendingTotal = totalBills - paidTotal;

  const received = isWeekReceived(week, totalReceived);

  let status: WeekSummary['status'];
  if (bills.length > 0 && paidBills.length === bills.length) {
    status = 'concluida';
  } else if (paidBills.length > 0) {
    status = 'parcialmente_paga';
  } else if (received) {
    status = 'recebida';
  } else {
    status = 'planejada';
  }

  let balance: number;
  let accumulatedBalance: number;
  let neededToRaise: number;

  if (received) {
    balance = totalReceived - paidTotal;
    accumulatedBalance = computeAvailableBalance(data, week.monthId);
    neededToRaise = Math.max(0, totalBills - totalReceived);
  } else {
    balance = 0;
    accumulatedBalance = computeAvailableBalance(data, week.monthId);
    neededToRaise = totalBills;
  }

  return {
    week,
    totalBills,
    totalReceived,
    totalVariable,
    balance,
    paidTotal,
    pendingTotal,
    billsCount: bills.length,
    paidCount: paidBills.length,
    pendingCount: bills.length - paidBills.length,
    status,
    accumulatedBalance,
    isReceived: received,
    neededToRaise,
  };
}

export function computeAllWeekSummaries(data: AppData, monthId: string): WeekSummary[] {
  const weeks = getWeeksOfMonth(data, monthId);
  const summaries: WeekSummary[] = [];
  let accumulated = 0;
  for (const week of weeks) {
    const summary = computeWeekSummary(data, week, accumulated);
    summaries.push(summary);
    accumulated = summary.accumulatedBalance;
  }
  return summaries;
}

export function computeMonthSummary(data: AppData, monthId: string): MonthSummary {
  const bills = data.bills.filter((b) => b.monthId === monthId);
  const incomes = data.incomes.filter((i) => i.monthId === monthId);
  const variable = getVariableExpensesOfMonth(data, monthId);

  const totalBills = bills.reduce((s, b) => s + b.amount, 0);
  const totalReceived = incomes.reduce((s, i) => s + i.amount, 0);
  const totalVariable = variable.reduce((s, e) => s + e.amount, 0);

  const paidBills = bills.filter((b) => b.paid);
  const paidTotal = paidBills.reduce((s, b) => s + b.amount, 0);

  const totalGasto = paidTotal + totalVariable;

  // Saldo Disponível global = todos os recebimentos - todas as contas pagas - todos os gastos extras
  const accumulatedBalance = computeAvailableBalance(data, monthId);

  const summaries = computeAllWeekSummaries(data, monthId);
  const totalNeededToRaise = summaries
    .filter((s) => !s.isReceived)
    .reduce((sum, s) => sum + s.neededToRaise, 0);

  return {
    totalBills,
    totalReceived,
    totalVariable,
    totalGasto,
    accumulatedBalance,
    paidTotal,
    pendingTotal: totalBills - paidTotal,
    billsCount: bills.length,
    paidCount: paidBills.length,
    pendingCount: bills.length - paidBills.length,
    totalNeededToRaise,
  };
}

export function monthLabel(month: Month): string {
  return month.name;
}

export function newMonthName(year: number, month: number): string {
  const names = [
    'Janeiro', 'Fevereiro', 'Março', 'Abril', 'Maio', 'Junho',
    'Julho', 'Agosto', 'Setembro', 'Outubro', 'Novembro', 'Dezembro',
  ];
  return `${names[month - 1]}/${year}`;
}

export interface CoverageResult {
  covered: Bill[];
  uncovered: Bill[];
  totalAvailable: number;
  totalNeeded: number;
}

export function computeCoverage(
  bills: Bill[],
  available: number,
): CoverageResult {
  const sorted = sortBillsByPriority(bills);
  let remaining = available;
  const covered: Bill[] = [];
  const uncovered: Bill[] = [];
  for (const bill of sorted) {
    if (remaining >= bill.amount) {
      covered.push(bill);
      remaining -= bill.amount;
    } else {
      uncovered.push(bill);
    }
  }
  return {
    covered,
    uncovered,
    totalAvailable: available,
    totalNeeded: bills.reduce((s, b) => s + b.amount, 0),
  };
}

export interface Suggestion {
  id: string;
  type: 'warning' | 'info' | 'success' | 'danger';
  title: string;
  message: string;
}

export function generateSuggestions(data: AppData, monthId: string): Suggestion[] {
  const suggestions: Suggestion[] = [];
  const summaries = computeAllWeekSummaries(data, monthId);
  const unplanned = getUnplannedBills(data, monthId);

  // Only check coverage for RECEIVED weeks (after receipt date)
  for (const s of summaries) {
    if (!s.isReceived) continue;
    const bills = getBillsOfWeek(data, s.week.id);
    const coverage = computeCoverage(bills, s.totalReceived);
    if (coverage.uncovered.length > 0) {
      const highPriorityUncovered = coverage.uncovered.filter(
        (b) => b.priority === 'alta',
      );
      if (highPriorityUncovered.length > 0) {
        suggestions.push({
          id: `cov-hp-${s.week.id}`,
          type: 'danger',
          title: `Contas de alta prioridade sem cobertura em ${s.week.name}`,
          message: `Com R$ ${s.totalReceived.toFixed(2)} recebidos, as seguintes contas de alta prioridade não têm cobertura: ${highPriorityUncovered.map((b) => b.name).join(', ')}.`,
        });
      } else {
        suggestions.push({
          id: `cov-${s.week.id}`,
          type: 'warning',
          title: `Contas sem cobertura em ${s.week.name}`,
          message: `${coverage.uncovered.length} conta(s) não possuem cobertura financeira: ${coverage.uncovered.map((b) => b.name).join(', ')}.`,
        });
      }
    }
    if (s.accumulatedBalance > 0 && s.pendingCount === 0) {
      const nextWeeks = summaries.filter((ns) => ns.week.order > s.week.order);
      if (nextWeeks.length > 0) {
        const nextPending = nextWeeks.find((ns) => ns.pendingCount > 0);
        if (nextPending) {
          suggestions.push({
            id: `anticipate-${s.week.id}`,
            type: 'info',
            title: 'Saldo disponível para antecipar contas',
            message: `Você tem R$ ${s.accumulatedBalance.toFixed(2)} acumulado em ${s.week.name}. É possível antecipar contas pendentes em ${nextPending.week.name}.`,
          });
        }
      }
    }
  }

  if (unplanned.length > 0) {
    suggestions.push({
      id: 'unplanned',
      type: 'info',
      title: 'Contas pendentes de planejamento',
      message: `${unplanned.length} conta(s) ainda não foram atribuídas a nenhuma semana. Acesse o Planejamento para distribuí-las.`,
    });
  }

  const recurringUnplanned = unplanned.filter((b) => b.recurring);
  if (recurringUnplanned.length > 0) {
    suggestions.push({
      id: 'recurring-unplanned',
      type: 'warning',
      title: 'Contas recorrentes não planejadas',
      message: `${recurringUnplanned.length} conta(s) recorrente(s) ainda não foram planejadas para este mês.`,
    });
  }

  // Only check overdue for received weeks
  for (const s of summaries) {
    if (s.isReceived && s.pendingCount > 0 && s.week.order < summaries[summaries.length - 1].week.order) {
      const olderWeeks = summaries.filter(
        (ns) => ns.week.order < s.week.order && ns.isReceived && ns.pendingCount > 0,
      );
      for (const ow of olderWeeks) {
        suggestions.push({
          id: `overdue-${ow.week.id}-${s.week.id}`,
          type: 'warning',
          title: 'Contas pendentes há várias semanas',
          message: `Existem contas pendentes em ${ow.week.name} que ainda não foram quitadas.`,
        });
      }
      break;
    }
  }

  if (suggestions.length === 0) {
    suggestions.push({
      id: 'all-good',
      type: 'success',
      title: 'Tudo em dia',
      message: 'Não há pendências financeiras no momento. Seu planejamento está equilibrado.',
    });
  }

  return suggestions;
}
