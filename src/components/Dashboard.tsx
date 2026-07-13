import {
  TrendingUp, CheckCircle2, Clock, Wallet,
  Plus, CalendarPlus, Layers, Target, Calendar, ArrowRight,
} from 'lucide-react';
import type { Store } from '../store';
import {
  computeMonthSummary,
  computeAllWeekSummaries,
  formatCurrency,
  formatDate,
  getBillsOfWeek,
  sortBillsByPriority,
} from '../utils';
import { getIcon } from '../icons';
import { weekStatusLabels } from '../store';

interface DashboardProps {
  store: Store;
  onAddWeeks: () => void;
  onGoWeek: (weekId: string) => void;
}

const statusColors: Record<string, string> = {
  planejada: 'bg-slate-100 text-slate-500 dark:bg-slate-700 dark:text-slate-300',
  recebida: 'bg-blue-50 text-blue-600 dark:bg-blue-500/10 dark:text-blue-400',
  parcialmente_paga: 'bg-amber-50 text-amber-600 dark:bg-amber-500/10 dark:text-amber-400',
  concluida: 'bg-emerald-50 text-emerald-600 dark:bg-emerald-500/10 dark:text-emerald-400',
};

export function Dashboard({ store, onAddWeeks, onGoWeek }: DashboardProps) {
  const { data } = store;
  const monthId = data.currentMonthId;

  if (!monthId) {
    return (
      <div className="flex flex-col items-center justify-center py-20 text-center">
        <CalendarPlus size={48} className="mb-4 text-slate-300 dark:text-slate-600" />
        <h3 className="text-lg font-semibold text-slate-700 dark:text-slate-300">Nenhum mês selecionado</h3>
        <p className="mt-1 text-sm text-slate-500">Crie ou selecione um mês para começar.</p>
      </div>
    );
  }

  const month = data.months.find((m) => m.id === monthId);
  if (!month) return null;

  const summary = computeMonthSummary(data, monthId);
  const weeks = data.weeks.filter((w) => w.monthId === monthId).sort((a, b) => a.order - b.order);

  if (weeks.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center py-20 text-center">
        <Layers size={48} className="mb-4 text-slate-300 dark:text-slate-600" />
        <h3 className="text-lg font-semibold text-slate-700 dark:text-slate-300">
          {month.name} não possui semanas
        </h3>
        <p className="mt-1 text-sm text-slate-500">Crie semanas para organizar suas contas.</p>
        <button
          onClick={onAddWeeks}
          className="mt-6 flex items-center gap-2 rounded-lg bg-blue-600 px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-blue-700"
        >
          <Plus size={18} /> Criar semanas
        </button>
      </div>
    );
  }

  const summaries = computeAllWeekSummaries(data, monthId);

  // Active week = first non-completed week
  const activeSummary = summaries.find((s) => s.status !== 'concluida') ?? summaries[summaries.length - 1];
  const activeWeek = activeSummary.week;
  const allCompleted = summaries.every((s) => s.status === 'concluida');

  const cards = [
    { label: 'Valor planejado do mês', value: formatCurrency(summary.totalBills), icon: Wallet, color: 'text-blue-600 dark:text-blue-400', bg: 'bg-blue-50 dark:bg-blue-500/10' },
    { label: 'Valor recebido', value: formatCurrency(summary.totalReceived), icon: TrendingUp, color: 'text-emerald-600 dark:text-emerald-400', bg: 'bg-emerald-50 dark:bg-emerald-500/10' },
    { label: 'Total Gasto', value: formatCurrency(summary.totalGasto), icon: CheckCircle2, color: 'text-slate-600 dark:text-slate-400', bg: 'bg-slate-100 dark:bg-slate-700' },
    { label: 'Valor pendente', value: formatCurrency(summary.pendingTotal), icon: Clock, color: 'text-amber-600 dark:text-amber-400', bg: 'bg-amber-50 dark:bg-amber-500/10' },
    { label: 'Saldo disponível', value: formatCurrency(summary.accumulatedBalance), icon: Target, color: summary.accumulatedBalance >= 0 ? 'text-teal-600 dark:text-teal-400' : 'text-red-600 dark:text-red-400', bg: 'bg-teal-50 dark:bg-teal-500/10' },
  ];

  const activeBills = sortBillsByPriority(getBillsOfWeek(data, activeWeek.id));

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-bold text-slate-900 dark:text-white">{month.name}</h2>
        <p className="text-sm text-slate-500">Visão geral do seu planejamento financeiro</p>
      </div>

      {/* Summary cards - 5 indicators only */}
      <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 sm:gap-3 lg:grid-cols-5">
        {cards.map((c) => {
          const Icon = c.icon;
          return (
            <div
              key={c.label}
              className="rounded-xl border border-slate-200 bg-white p-3 shadow-sm transition-all hover:shadow-md dark:border-slate-700 dark:bg-slate-800 sm:p-4"
            >
              <div className={`mb-2 inline-flex rounded-lg p-1.5 sm:mb-3 sm:p-2 ${c.bg}`}>
                <Icon size={16} className={c.color} />
              </div>
              <p className="text-xs font-medium text-slate-500 dark:text-slate-400">{c.label}</p>
              <p className="mt-0.5 text-base font-bold text-slate-900 dark:text-white sm:text-lg">{c.value}</p>
            </div>
          );
        })}
      </div>

      {/* Active Week card */}
      {allCompleted ? (
        <div className="flex flex-col items-center justify-center rounded-xl border border-emerald-200 bg-emerald-50/30 py-12 text-center dark:border-emerald-500/30 dark:bg-emerald-500/5">
          <CheckCircle2 size={48} className="mb-3 text-emerald-500" />
          <h3 className="text-lg font-semibold text-slate-700 dark:text-slate-300">Todas as semanas foram concluídas</h3>
          <p className="mt-1 text-sm text-slate-500">Seu planejamento mensal está finalizado.</p>
        </div>
      ) : (
        <div className="rounded-xl border border-slate-200 bg-white dark:border-slate-700 dark:bg-slate-800">
          {/* Active week header */}
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 p-4 dark:border-slate-700">
            <div>
              <div className="flex items-center gap-2">
                <h3 className="text-lg font-bold text-slate-900 dark:text-white">Semana Ativa</h3>
                <span className={`rounded-full px-2.5 py-1 text-xs font-medium ${statusColors[activeSummary.status]}`}>
                  {weekStatusLabels[activeSummary.status]}
                </span>
              </div>
              <p className="mt-0.5 text-sm font-semibold text-blue-600 dark:text-blue-400">{activeWeek.name}</p>
            </div>
            <button
              onClick={() => onGoWeek(activeWeek.id)}
              className="flex items-center gap-1.5 rounded-lg bg-blue-600 px-3 py-2 text-sm font-semibold text-white transition-colors hover:bg-blue-700"
            >
              Gerenciar <ArrowRight size={14} />
            </button>
          </div>

          {/* Week dates */}
          <div className="flex flex-wrap items-center gap-x-4 gap-y-1 border-b border-slate-100 p-4 text-sm dark:border-slate-700">
            {activeWeek.startDate && (
              <div className="flex items-center gap-1.5 text-slate-500">
                <Calendar size={14} />
                <span>Período: {formatDate(activeWeek.startDate)} → {activeWeek.endDate ? formatDate(activeWeek.endDate) : ''}</span>
              </div>
            )}
            {activeWeek.expectedReceiptDate && (
              <div className="flex items-center gap-1.5 text-blue-500">
                <Wallet size={14} />
                <span>Recebimento: {formatDate(activeWeek.expectedReceiptDate)}</span>
              </div>
            )}
          </div>

          {/* Week financial summary */}
          <div className="grid grid-cols-2 gap-3 p-4 sm:grid-cols-4">
            <div className="rounded-lg bg-slate-50 p-3 dark:bg-slate-700/50">
              <p className="text-xs text-slate-400">Planejado</p>
              <p className="font-bold text-slate-900 dark:text-white">{formatCurrency(activeSummary.totalBills)}</p>
            </div>
            <div className="rounded-lg bg-emerald-50 p-3 dark:bg-emerald-500/10">
              <p className="text-xs text-slate-400">Recebido</p>
              <p className="font-bold text-emerald-600 dark:text-emerald-400">{formatCurrency(activeSummary.totalReceived)}</p>
            </div>
            <div className="rounded-lg bg-slate-50 p-3 dark:bg-slate-700/50">
              <p className="text-xs text-slate-400">Pago</p>
              <p className="font-bold text-slate-900 dark:text-white">{formatCurrency(activeSummary.paidTotal)}</p>
            </div>
            {activeSummary.isReceived ? (
              <div className={`rounded-lg p-3 ${activeSummary.balance >= 0 ? 'bg-emerald-50 dark:bg-emerald-500/10' : 'bg-red-50 dark:bg-red-500/10'}`}>
                <p className="text-xs text-slate-400">Saldo disponível</p>
                <p className={`font-bold ${activeSummary.balance >= 0 ? 'text-emerald-600 dark:text-emerald-400' : 'text-red-600 dark:text-red-400'}`}>
                  {formatCurrency(activeSummary.balance)}
                </p>
              </div>
            ) : (
              <div className="rounded-lg bg-amber-50 p-3 dark:bg-amber-500/10">
                <p className="text-xs text-slate-400">Necessário arrecadar</p>
                <p className="font-bold text-amber-600 dark:text-amber-400">{formatCurrency(activeSummary.neededToRaise)}</p>
              </div>
            )}
          </div>

          {/* Bills preview */}
          <div className="border-t border-slate-100 p-4 dark:border-slate-700">
            <div className="mb-2 flex items-center justify-between">
              <p className="text-sm font-semibold text-slate-700 dark:text-slate-300">
                Contas ({activeBills.length})
              </p>
              <p className="text-xs text-slate-400">
                {activeSummary.paidCount}/{activeSummary.billsCount} pagas
              </p>
            </div>
            {activeBills.length === 0 ? (
              <p className="py-4 text-center text-sm text-slate-400">Nenhuma conta nesta semana.</p>
            ) : (
              <div className="space-y-1.5">
                {activeBills.slice(0, 5).map((bill) => {
                  const cat = data.categories.find((c) => c.id === bill.categoryId);
                  const Icon = getIcon(bill.icon);
                  const accentColor = cat?.color ?? '#3b82f6';
                  return (
                    <div
                      key={bill.id}
                      className={`flex items-center gap-2.5 rounded-xl border p-2.5 transition-all ${
                        bill.paid
                          ? 'border-emerald-300 bg-emerald-500 dark:border-emerald-500 dark:bg-emerald-600'
                          : 'border-slate-100 bg-white dark:border-slate-700 dark:bg-slate-700/50'
                      }`}
                    >
                      <div
                        className={`flex h-7 w-7 flex-shrink-0 items-center justify-center rounded ${bill.paid ? 'bg-white/20' : ''}`}
                        style={bill.paid ? undefined : { backgroundColor: `${accentColor}15` }}
                      >
                        <Icon size={14} style={{ color: bill.paid ? 'white' : accentColor }} />
                      </div>
                      <span className={`min-w-0 flex-1 truncate text-sm font-medium ${bill.paid ? 'text-white line-through decoration-white/60' : 'text-slate-900 dark:text-white'}`}>
                        {bill.name}
                      </span>
                      {bill.paid && <CheckCircle2 size={15} className="flex-shrink-0 text-white" />}
                      <span className={`flex-shrink-0 text-sm font-bold ${bill.paid ? 'text-white' : 'text-slate-900 dark:text-white'}`}>
                        {formatCurrency(bill.amount)}
                      </span>
                    </div>
                  );
                })}
                {activeBills.length > 5 && (
                  <button
                    onClick={() => onGoWeek(activeWeek.id)}
                    className="w-full py-1.5 text-center text-xs font-medium text-blue-600 hover:text-blue-700 dark:text-blue-400"
                  >
                    Ver todas as {activeBills.length} contas →
                  </button>
                )}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
