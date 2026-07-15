import { useCallback, useEffect, useRef, useState } from 'react';
import type {
  AppData,
  Bill,
  Category,
  Income,
  Operator,
  Priority,
  VariableExpense,
  Week,
} from './types';
import { newMonthName, dateInputToISO } from './utils';
import * as db from './services/db';

export interface WeekInput {
  name: string;
  startDate?: string;
  endDate?: string;
  expectedReceiptDate?: string;
}

const emptyData: AppData = {
  months: [],
  weeks: [],
  bills: [],
  incomes: [],
  variableExpenses: [],
  categories: [],
  currentMonthId: null,
  theme: 'dark',
};

export function useStore(operator: Operator | null) {
  const [data, setData] = useState<AppData>(emptyData);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const settingsTimer = useRef<number | null>(null);

  const opRef = useRef<Operator | null>(operator);
  opRef.current = operator;

  /* ── Load all data from Supabase on mount ── */
  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const settings = db.loadSettings();
        const [categories, months, weeks, bills, incomes, variableExpenses] = await Promise.all([
          db.fetchCategories(),
          db.fetchMonths(),
          db.fetchWeeks(),
          db.fetchBills(),
          db.fetchIncomes(),
          db.fetchVariableExpenses(),
        ]);
        if (cancelled) return;
        setData({
          categories,
          months,
          weeks,
          bills,
          incomes,
          variableExpenses,
          currentMonthId: settings.currentMonthId ?? months[0]?.id ?? null,
          theme: settings.theme,
        });
        setLoading(false);
      } catch (err) {
        if (cancelled) return;
        setError(err instanceof Error ? err.message : 'Erro ao carregar dados');
        setLoading(false);
      }
    })();
    return () => { cancelled = true; };
  }, []);

  /* ── Persist settings (theme + currentMonthId) to localStorage ── */
  const persistSettings = useCallback((d: AppData) => {
    if (settingsTimer.current) window.clearTimeout(settingsTimer.current);
    settingsTimer.current = window.setTimeout(() => {
      db.saveSettings({ theme: d.theme, currentMonthId: d.currentMonthId });
    }, 150);
  }, []);

  const patchData = useCallback((fn: (d: AppData) => AppData) => {
    setData((prev) => {
      const next = fn(prev);
      persistSettings(next);
      return next;
    });
  }, [persistSettings]);

  /* ── Theme ── */
  const setTheme = useCallback(
    (theme: AppData['theme']) => patchData((d) => ({ ...d, theme })),
    [patchData],
  );

  const toggleTheme = useCallback(
    () => patchData((d) => ({ ...d, theme: d.theme === 'dark' ? 'light' : 'dark' })),
    [patchData],
  );

  /* ── Months ── */
  const createMonth = useCallback(
    async (year: number, month: number) => {
      try {
        const newMonth = await db.insertMonth({ month, year, name: newMonthName(year, month) });
        const recurringBills = data.bills.filter(
          (b) => b.recurring && b.monthId === data.months[data.months.length - 1]?.id,
        );
        const newBills: Bill[] = [];
        if (recurringBills.length > 0) {
          const inputs = recurringBills.map((b) => ({
            monthId: newMonth.id,
            weekId: null,
            masterBillId: b.masterBillId,
            name: b.name,
            description: b.description ?? undefined,
            amount: b.amount,
            categoryId: b.categoryId,
            dueDate: b.dueDate ?? undefined,
            note: b.note ?? undefined,
            icon: b.icon,
            priority: b.priority,
            recurring: true,
            active: b.active,
          }));
          const inserted = await db.insertBills(inputs);
          newBills.push(...inserted);
          await db.insertHistory({
            eventType: 'conta_recorrente_recriada',
            description: `${inserted.length} conta(s) recorrente(s) recriada(s) automaticamente para ${newMonth.name}`,
            monthId: newMonth.id,
            operatorId: opRef.current?.id ?? null, operatorName: opRef.current?.name ?? '',
          });
        }
        await db.insertHistory({
          eventType: 'mes_criado',
          description: `Mês ${newMonth.name} criado`,
          monthId: newMonth.id,
            operatorId: opRef.current?.id ?? null, operatorName: opRef.current?.name ?? '',
          });
        patchData((d) => ({
          ...d,
          months: [...d.months, newMonth],
          bills: [...d.bills, ...newBills],
          currentMonthId: newMonth.id,
        }));
        return newMonth.id;
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Erro ao criar mês');
        return null;
      }
    },
    [data.bills, data.months, patchData],
  );

  const setCurrentMonth = useCallback(
    (monthId: string) => patchData((d) => ({ ...d, currentMonthId: monthId })),
    [patchData],
  );

  const deleteMonth = useCallback(
    async (monthId: string) => {
      try {
        await db.deleteMonth(monthId);
        patchData((d) => ({
          ...d,
          months: d.months.filter((m) => m.id !== monthId),
          weeks: d.weeks.filter((w) => w.monthId !== monthId),
          bills: d.bills.filter((b) => b.monthId !== monthId),
          incomes: d.incomes.filter((i) => i.monthId !== monthId),
          variableExpenses: d.variableExpenses.filter((e) => e.monthId !== monthId),
          currentMonthId:
            d.currentMonthId === monthId
              ? d.months.find((m) => m.id !== monthId)?.id ?? null
              : d.currentMonthId,
        }));
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Erro ao excluir mês');
      }
    },
    [patchData],
  );

  /* ── Weeks ── */
  const addWeeksWithDetails = useCallback(
    async (monthId: string, weekInputs: WeekInput[]) => {
      try {
        const existing = data.weeks.filter((w) => w.monthId === monthId);
        const maxOrder = existing.reduce((m, w) => Math.max(m, w.order), 0);
        const toInsert = weekInputs.map((input, i) => ({
          monthId,
          name: input.name || `Semana ${maxOrder + i + 1}`,
          order: maxOrder + i + 1,
          startDate: input.startDate ? dateInputToISO(input.startDate) : undefined,
          endDate: input.endDate ? dateInputToISO(input.endDate) : undefined,
          expectedReceiptDate: input.expectedReceiptDate ? dateInputToISO(input.expectedReceiptDate) : undefined,
        }));
        const newWeeks = await db.insertWeeks(toInsert);
        await db.insertHistory({
          eventType: 'semana_criada',
          description: `${newWeeks.length} semana(s) criada(s)`,
          monthId,
            operatorId: opRef.current?.id ?? null, operatorName: opRef.current?.name ?? '',
          });
        patchData((d) => ({ ...d, weeks: [...d.weeks, ...newWeeks] }));
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Erro ao criar semanas');
      }
    },
    [data.weeks, patchData],
  );

  const updateWeek = useCallback(
    async (weekId: string, patch: Partial<Week>) => {
      try {
        await db.updateWeek(weekId, patch);
        await db.insertHistory({
          eventType: 'semana_alterada',
          description: `Semana alterada`,
          weekId,
            operatorId: opRef.current?.id ?? null, operatorName: opRef.current?.name ?? '',
          });
        patchData((d) => ({
          ...d,
          weeks: d.weeks.map((w) => (w.id === weekId ? { ...w, ...patch } : w)),
        }));
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Erro ao atualizar semana');
      }
    },
    [patchData],
  );

  const deleteWeek = useCallback(
    async (weekId: string) => {
      try {
        await db.deleteWeek(weekId);
        patchData((d) => ({
          ...d,
          weeks: d.weeks.filter((w) => w.id !== weekId),
          bills: d.bills.map((b) =>
            b.weekId === weekId ? { ...b, weekId: null, paid: false, paidAt: null } : b,
          ),
          incomes: d.incomes.filter((i) => i.weekId !== weekId),
        }));
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Erro ao excluir semana');
      }
    },
    [patchData],
  );

  /* ── Bills ── */
  const addBill = useCallback(
    async (input: Omit<Bill, 'id' | 'createdAt' | 'paid' | 'paidAt'>) => {
      try {
        const newBill = await db.insertBill({
          monthId: input.monthId,
          weekId: input.weekId,
          masterBillId: input.masterBillId,
          name: input.name,
          description: input.description ?? undefined,
          amount: input.amount,
          categoryId: input.categoryId,
          dueDate: input.dueDate ?? undefined,
          note: input.note ?? undefined,
          icon: input.icon,
          priority: input.priority,
          recurring: input.recurring,
          active: input.active,
        });
        await db.insertHistory({
          eventType: 'conta_criada',
          description: `Conta "${newBill.name}" criada`,
          monthId: newBill.monthId,
          billId: newBill.id,
            operatorId: opRef.current?.id ?? null, operatorName: opRef.current?.name ?? '',
          });
        patchData((d) => ({ ...d, bills: [...d.bills, newBill] }));
        return newBill.id;
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Erro ao criar conta');
        return null;
      }
    },
    [patchData],
  );

  const updateBill = useCallback(
    async (billId: string, patch: Partial<Bill>) => {
      try {
        await db.updateBill(billId, patch);
        await db.insertHistory({
          eventType: 'conta_alterada',
          description: `Conta alterada: ${Object.keys(patch).join(', ')}`,
          billId,
            operatorId: opRef.current?.id ?? null, operatorName: opRef.current?.name ?? '',
          });
        patchData((d) => ({
          ...d,
          bills: d.bills.map((b) => (b.id === billId ? { ...b, ...patch } : b)),
        }));
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Erro ao atualizar conta');
      }
    },
    [patchData],
  );

  const moveBill = useCallback(
    async (billId: string, weekId: string | null) => {
      try {
        await db.updateBill(billId, { weekId });
        const bill = data.bills.find((b) => b.id === billId);
        const fromLabel = bill?.weekId
          ? data.weeks.find((w) => w.id === bill.weekId)?.name ?? 'semana'
          : 'Contas Pendentes';
        const toLabel = weekId
          ? data.weeks.find((w) => w.id === weekId)?.name ?? 'semana'
          : 'Contas Pendentes';
        await db.insertHistory({
          eventType: 'conta_movida',
          description: `Conta movida de ${fromLabel} para ${toLabel}`,
          billId,
          weekId: weekId ?? undefined,
            operatorId: opRef.current?.id ?? null, operatorName: opRef.current?.name ?? '',
          });
        patchData((d) => ({
          ...d,
          bills: d.bills.map((b) => (b.id === billId ? { ...b, weekId } : b)),
        }));
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Erro ao mover conta');
      }
    },
    [data.bills, data.weeks, patchData],
  );

  const toggleBillPaid = useCallback(
    async (billId: string) => {
      try {
        const bill = data.bills.find((b) => b.id === billId);
        if (!bill) return;
        const newPaid = !bill.paid;
        const newPaidAt = newPaid ? new Date().toISOString() : null;
        await db.updateBill(billId, { paid: newPaid, paidAt: newPaidAt });
        await db.insertHistory({
          eventType: newPaid ? 'conta_paga' : 'conta_desmarcada',
          description: newPaid ? `Conta "${bill.name}" marcada como paga` : `Conta "${bill.name}" desmarcada como paga`,
          billId,
            operatorId: opRef.current?.id ?? null, operatorName: opRef.current?.name ?? '',
          });
        patchData((d) => ({
          ...d,
          bills: d.bills.map((b) =>
            b.id === billId ? { ...b, paid: newPaid, paidAt: newPaidAt } : b,
          ),
        }));
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Erro ao atualizar pagamento');
      }
    },
    [data.bills, patchData],
  );

  const deleteBill = useCallback(
    async (billId: string) => {
      try {
        await db.deleteBill(billId);
        patchData((d) => ({ ...d, bills: d.bills.filter((b) => b.id !== billId) }));
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Erro ao excluir conta');
      }
    },
    [patchData],
  );

  /* ── Incomes ── */
  const addIncome = useCallback(
    async (input: Omit<Income, 'id' | 'createdAt'>) => {
      try {
        const newIncome = await db.insertIncome({
          monthId: input.monthId,
          weekId: input.weekId,
          name: input.name,
          amount: input.amount,
          date: input.date,
          note: input.note ?? undefined,
        });
        await db.insertHistory({
          eventType: 'recebimento_cadastrado',
          description: `Recebimento "${newIncome.name}" cadastrado`,
          monthId: newIncome.monthId,
          incomeId: newIncome.id,
            operatorId: opRef.current?.id ?? null, operatorName: opRef.current?.name ?? '',
          });
        patchData((d) => ({ ...d, incomes: [...d.incomes, newIncome] }));
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Erro ao criar recebimento');
      }
    },
    [patchData],
  );

  const updateIncome = useCallback(
    async (incomeId: string, patch: Partial<Income>) => {
      try {
        await db.updateIncome(incomeId, patch);
        await db.insertHistory({
          eventType: 'recebimento_alterado',
          description: `Recebimento alterado`,
          incomeId,
            operatorId: opRef.current?.id ?? null, operatorName: opRef.current?.name ?? '',
          });
        patchData((d) => ({
          ...d,
          incomes: d.incomes.map((i) => (i.id === incomeId ? { ...i, ...patch } : i)),
        }));
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Erro ao atualizar recebimento');
      }
    },
    [patchData],
  );

  const deleteIncome = useCallback(
    async (incomeId: string) => {
      try {
        await db.deleteIncome(incomeId);
        patchData((d) => ({ ...d, incomes: d.incomes.filter((i) => i.id !== incomeId) }));
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Erro ao excluir recebimento');
      }
    },
    [patchData],
  );

  /* ── Variable Expenses ── */
  const addVariableExpense = useCallback(
    async (input: Omit<VariableExpense, 'id' | 'createdAt'>) => {
      try {
        const newExp = await db.insertVariableExpense({
          monthId: input.monthId,
          name: input.name,
          amount: input.amount,
          date: input.date,
          operatorId: opRef.current?.id ?? null,
          operatorName: opRef.current?.name ?? null,
        });
        await db.insertHistory({
          eventType: 'gasto_variavel_cadastrado',
          description: `Gasto extra "${newExp.name}" cadastrado`,
          monthId: newExp.monthId || undefined,
          expenseId: newExp.id,
            operatorId: opRef.current?.id ?? null, operatorName: opRef.current?.name ?? '',
          });
        patchData((d) => ({ ...d, variableExpenses: [...d.variableExpenses, newExp] }));
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Erro ao criar gasto extra');
      }
    },
    [patchData],
  );

  const updateVariableExpense = useCallback(
    async (expenseId: string, patch: Partial<VariableExpense>) => {
      try {
        await db.updateVariableExpense(expenseId, {
          ...patch,
          operatorId: opRef.current?.id ?? null,
          operatorName: opRef.current?.name ?? null,
        });
        await db.insertHistory({
          eventType: 'gasto_variavel_alterado',
          description: `Gasto extra alterado`,
          expenseId,
            operatorId: opRef.current?.id ?? null, operatorName: opRef.current?.name ?? '',
          });
        patchData((d) => ({
          ...d,
          variableExpenses: d.variableExpenses.map((e) => (e.id === expenseId ? { ...e, ...patch } : e)),
        }));
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Erro ao atualizar gasto extra');
      }
    },
    [patchData],
  );

  const deleteVariableExpense = useCallback(
    async (expenseId: string) => {
      try {
        const exp = data.variableExpenses.find((e) => e.id === expenseId);
        await db.deleteVariableExpense(expenseId);
        await db.insertHistory({
          eventType: 'gasto_variavel_excluido',
          description: `Gasto extra "${exp?.name ?? ''}" excluído`,
          monthId: exp?.monthId || undefined,
          expenseId,
            operatorId: opRef.current?.id ?? null, operatorName: opRef.current?.name ?? '',
          });
        patchData((d) => ({ ...d, variableExpenses: d.variableExpenses.filter((e) => e.id !== expenseId) }));
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Erro ao excluir gasto extra');
      }
    },
    [patchData, data.variableExpenses],
  );

  /* ── Categories ── */
  const addCategory = useCallback(
    async (input: Omit<Category, 'id' | 'createdAt'>) => {
      try {
        const newCat = await db.insertCategory({ name: input.name, color: input.color, icon: input.icon });
        await db.insertHistory({
          eventType: 'categoria_criada',
          description: `Categoria "${newCat.name}" criada`,
            operatorId: opRef.current?.id ?? null, operatorName: opRef.current?.name ?? '',
          });
        patchData((d) => ({ ...d, categories: [...d.categories, newCat] }));
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Erro ao criar categoria');
      }
    },
    [patchData],
  );

  const updateCategory = useCallback(
    async (catId: string, patch: Partial<Category>) => {
      try {
        await db.updateCategory(catId, { name: patch.name, color: patch.color, icon: patch.icon });
        await db.insertHistory({
          eventType: 'categoria_alterada',
          description: `Categoria alterada`,
            operatorId: opRef.current?.id ?? null, operatorName: opRef.current?.name ?? '',
          });
        patchData((d) => ({
          ...d,
          categories: d.categories.map((c) => (c.id === catId ? { ...c, ...patch } : c)),
        }));
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Erro ao atualizar categoria');
      }
    },
    [patchData],
  );

  const deleteCategory = useCallback(
    async (catId: string) => {
      try {
        await db.deleteCategory(catId);
        patchData((d) => ({ ...d, categories: d.categories.filter((c) => c.id !== catId) }));
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Erro ao excluir categoria');
      }
    },
    [patchData],
  );

  return {
    data,
    loading,
    error,
    setTheme,
    toggleTheme,
    createMonth,
    setCurrentMonth,
    deleteMonth,
    addWeeksWithDetails,
    updateWeek,
    deleteWeek,
    addBill,
    updateBill,
    moveBill,
    toggleBillPaid,
    deleteBill,
    addIncome,
    updateIncome,
    deleteIncome,
    addVariableExpense,
    updateVariableExpense,
    deleteVariableExpense,
    addCategory,
    updateCategory,
    deleteCategory,
  };
}

export type Store = ReturnType<typeof useStore>;

export const priorityLabels: Record<Priority, string> = {
  alta: 'Alta',
  media: 'Média',
  baixa: 'Baixa',
};

export const weekStatusLabels: Record<string, string> = {
  planejada: 'Planejada',
  recebida: 'Recebida',
  parcialmente_paga: 'Parcialmente Paga',
  concluida: 'Concluída',
};
