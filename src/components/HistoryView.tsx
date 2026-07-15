import { useState, useEffect } from 'react';
import { ChevronDown, ChevronRight, Calendar, Trash2, TrendingDown, History as HistoryIcon } from 'lucide-react';
import type { Store } from '../store';
import type { Month, HistoryEntry } from '../types';
import {
  computeAllWeekSummaries,
  formatCurrency,
  formatDate,
  formatDateTime,
  getBillsOfWeek,
  getIncomesOfWeek,
  getVariableExpensesOfMonth,
  sortBillsByPriority,
} from '../utils';
import { getIcon } from '../icons';
import { priorityLabels, weekStatusLabels } from '../store';
import { ConfirmDialog } from './Modal';
import * as db from '../services/db';

const statusColors: Record<string, string> = {
  planejada: 'bg-slate-100 text-slate-500 dark:bg-slate-700 dark:text-slate-300',
  recebida: 'bg-blue-50 text-blue-600 dark:bg-blue-500/10 dark:text-blue-400',
  parcialmente_paga: 'bg-amber-50 text-amber-600 dark:bg-amber-500/10 dark:text-amber-400',
  concluida: 'bg-emerald-50 text-emerald-600 dark:bg-emerald-500/10 dark:text-emerald-400',
};

const eventLabels: Record<string, string> = {
  conta_criada: 'Conta criada',
  conta_alterada: 'Conta alterada',
  conta_movida: 'Conta movida',
  conta_paga: 'Conta paga',
  conta_desmarcada: 'Conta desmarcada',
  conta_cancelada: 'Conta cancelada',
  conta_recorrente_recriada: 'Conta recorrente recriada',
  semana_criada: 'Semana criada',
  semana_concluida: 'Semana concluída',
  semana_alterada: 'Semana alterada',
  recebimento_cadastrado: 'Recebimento cadastrado',
  recebimento_alterado: 'Recebimento alterado',
  gasto_variavel_cadastrado: 'Gasto extra cadastrado',
  gasto_variavel_alterado: 'Gasto extra alterado',
  gasto_variavel_excluido: 'Gasto extra excluído',
  mes_criado: 'Mês criado',
  categoria_criada: 'Categoria criada',
  categoria_alterada: 'Categoria alterada',
};

const eventIconColors: Record<string, string> = {
  conta_criada: 'text-blue-500',
  conta_alterada: 'text-amber-500',
  conta_movida: 'text-purple-500',
  conta_paga: 'text-emerald-500',
  conta_desmarcada: 'text-slate-500',
  conta_cancelada: 'text-red-500',
  conta_recorrente_recriada: 'text-blue-500',
  semana_criada: 'text-blue-500',
  semana_concluida: 'text-emerald-500',
  semana_alterada: 'text-amber-500',
  recebimento_cadastrado: 'text-emerald-500',
  recebimento_alterado: 'text-amber-500',
  gasto_variavel_cadastrado: 'text-amber-500',
  gasto_variavel_alterado: 'text-amber-500',
  mes_criado: 'text-blue-500',
  categoria_criada: 'text-blue-500',
  categoria_alterada: 'text-amber-500',
};

export function HistoryView({ store }: { store: Store }) {
  const { data, deleteMonth } = store;
  const [expandedMonth, setExpandedMonth] = useState<string | null>(null);
  const [expandedWeek, setExpandedWeek] = useState<string | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<Month | null>(null);
  const [tab, setTab] = useState<'months' | 'events'>('months');
  const [historyEntries, setHistoryEntries] = useState<HistoryEntry[]>([]);
  const [historyLoading, setHistoryLoading] = useState(false);

  useEffect(() => {
    if (tab !== 'events') return;
    setHistoryLoading(true);
    db.fetchHistory()
      .then((entries) => setHistoryEntries(entries))
      .catch(() => setHistoryEntries([]))
      .finally(() => setHistoryLoading(false));
  }, [tab, data.bills.length, data.incomes.length, data.variableExpenses.length]);

  const months = [...data.months].sort((a, b) => a.year - b.year || a.month - b.month);

  if (months.length === 0 && tab === 'months') {
    return (
      <div className="space-y-4">
        <div>
          <h2 className="text-2xl font-bold text-slate-900 dark:text-white">Histórico Financeiro</h2>
          <p className="text-sm text-slate-500">Todos os meses cadastrados</p>
        </div>
        <div className="flex flex-col items-center justify-center py-20 text-center">
          <Calendar size={48} className="mb-4 text-slate-300 dark:text-slate-600" />
          <h3 className="text-lg font-semibold text-slate-700 dark:text-slate-300">Nenhum mês cadastrado</h3>
          <p className="mt-1 text-sm text-slate-500">Seu histórico aparecerá aqui conforme você criar meses.</p>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div>
        <h2 className="text-2xl font-bold text-slate-900 dark:text-white">Histórico Financeiro</h2>
        <p className="text-sm text-slate-500">Todos os meses e eventos cadastrados</p>
      </div>

      {/* Tabs */}
      <div className="flex gap-2">
        <button
          onClick={() => setTab('months')}
          className={`rounded-lg px-3 py-1.5 text-sm font-medium transition-colors ${
            tab === 'months'
              ? 'bg-blue-600 text-white'
              : 'border border-slate-200 text-slate-600 hover:bg-slate-100 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800'
          }`}
        >
          Meses
        </button>
        <button
          onClick={() => setTab('events')}
          className={`rounded-lg px-3 py-1.5 text-sm font-medium transition-colors ${
            tab === 'events'
              ? 'bg-blue-600 text-white'
              : 'border border-slate-200 text-slate-600 hover:bg-slate-100 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800'
          }`}
        >
          Eventos
        </button>
      </div>

      {/* Month-based history */}
      {tab === 'months' && (
        <div className="space-y-3">
          {months.map((month) => {
            const isExpanded = expandedMonth === month.id;

            const totalBills = data.bills.filter((b) => b.monthId === month.id).reduce((s, b) => s + b.amount, 0);
            const totalReceived = data.incomes.filter((i) => i.monthId === month.id).reduce((s, i) => s + i.amount, 0);
            const totalPaid = data.bills.filter((b) => b.monthId === month.id && b.paid).reduce((s, b) => s + b.amount, 0);
            const varExpenses = getVariableExpensesOfMonth(data, month.id);
            const totalVariable = varExpenses.reduce((s, e) => s + e.amount, 0);
            const totalGasto = totalPaid + totalVariable;
            const saldo = totalReceived - totalGasto;

            const summaries = isExpanded ? computeAllWeekSummaries(data, month.id) : [];

            return (
              <div key={month.id} className="overflow-hidden rounded-xl border border-slate-200 bg-white dark:border-slate-700 dark:bg-slate-800">
                <div className="flex items-center justify-between p-4">
                  <button
                    onClick={() => setExpandedMonth(isExpanded ? null : month.id)}
                    className="flex items-center gap-2 text-left"
                  >
                    {isExpanded
                      ? <ChevronDown size={20} className="text-slate-400" />
                      : <ChevronRight size={20} className="text-slate-400" />}
                    <div>
                      <p className="font-semibold text-slate-900 dark:text-white">{month.name}</p>
                      <div className="flex flex-wrap gap-x-3 gap-y-0.5 text-xs text-slate-400">
                        <span className="whitespace-nowrap">Planejado: <strong className="text-slate-700 dark:text-slate-200">{formatCurrency(totalBills)}</strong></span>
                        <span className="whitespace-nowrap">Recebido: <strong className="text-emerald-600 dark:text-emerald-400">{formatCurrency(totalReceived)}</strong></span>
                        <span className="whitespace-nowrap">Total Gasto: <strong className="text-amber-600 dark:text-amber-400">{formatCurrency(totalGasto)}</strong></span>
                        <span className={`whitespace-nowrap ${saldo >= 0 ? 'text-teal-600 dark:text-teal-400' : 'text-red-600 dark:text-red-400'}`}>
                          Saldo: <strong>{formatCurrency(saldo)}</strong>
                        </span>
                      </div>
                    </div>
                  </button>
                  <button
                    onClick={() => setDeleteTarget(month)}
                    className="rounded p-1.5 text-slate-400 transition-colors hover:bg-red-50 hover:text-red-600 dark:hover:bg-red-500/10"
                  >
                    <Trash2 size={16} />
                  </button>
                </div>

                {isExpanded && (
                  <div className="border-t border-slate-100 dark:border-slate-700">
                    <div className="space-y-2 p-3">
                      {summaries.length === 0 ? (
                        <p className="p-2 text-sm text-slate-400">Nenhuma semana neste mês.</p>
                      ) : (
                        summaries.map((s) => {
                          const weekExpanded = expandedWeek === s.week.id;
                          const bills = sortBillsByPriority(getBillsOfWeek(data, s.week.id));
                          const incomes = getIncomesOfWeek(data, s.week.id);
                          return (
                            <div key={s.week.id} className="rounded-lg border border-slate-100 dark:border-slate-700">
                              <button
                                onClick={() => setExpandedWeek(weekExpanded ? null : s.week.id)}
                                className="flex w-full flex-wrap items-center justify-between gap-2 p-3 text-left hover:bg-slate-50 dark:hover:bg-slate-700/50"
                              >
                                <div className="flex items-center gap-2">
                                  {weekExpanded
                                    ? <ChevronDown size={16} className="text-slate-400" />
                                    : <ChevronRight size={16} className="text-slate-400" />}
                                  <span className="text-sm font-semibold text-slate-700 dark:text-slate-300">{s.week.name}</span>
                                  <span className={`rounded-full px-2 py-0.5 text-xs font-medium ${statusColors[s.status]}`}>
                                    {weekStatusLabels[s.status]}
                                  </span>
                                </div>
                                <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs">
                                  {s.week.startDate && (
                                    <span className="whitespace-nowrap text-slate-400">{formatDate(s.week.startDate)} → {s.week.endDate ? formatDate(s.week.endDate) : ''}</span>
                                  )}
                                  <span className="whitespace-nowrap text-slate-400">Contas: <strong className="text-slate-900 dark:text-white">{formatCurrency(s.totalBills)}</strong></span>
                                  <span className="whitespace-nowrap text-slate-400">Recebido: <strong className="text-emerald-600 dark:text-emerald-400">{formatCurrency(s.totalReceived)}</strong></span>
                                  {s.isReceived ? (
                                    <span className={`whitespace-nowrap ${s.balance >= 0 ? 'text-emerald-600 dark:text-emerald-400' : 'text-red-600 dark:text-red-400'}`}>
                                      Saldo: <strong>{formatCurrency(s.balance)}</strong>
                                    </span>
                                  ) : (
                                    <span className="whitespace-nowrap text-amber-600 dark:text-amber-400">
                                      Necessário: <strong>{formatCurrency(s.neededToRaise)}</strong>
                                    </span>
                                  )}
                                </div>
                              </button>

                              {weekExpanded && (
                                <div className="space-y-3 p-3 pt-0">
                                  <div>
                                    <p className="mb-1.5 text-xs font-semibold uppercase tracking-wide text-slate-400">Contas</p>
                                    <div className="space-y-1">
                                      {bills.length === 0 ? (
                                        <p className="text-xs text-slate-400">Sem contas.</p>
                                      ) : bills.map((b) => {
                                        const cat = data.categories.find((c) => c.id === b.categoryId);
                                        const Icon = getIcon(b.icon);
                                        const accentColor = cat?.color ?? '#3b82f6';
                                        return (
                                          <div key={b.id} className={`flex flex-wrap items-center gap-2 rounded-lg px-3 py-1.5 text-sm ${b.paid ? 'bg-emerald-50 dark:bg-emerald-500/10' : 'bg-slate-50 dark:bg-slate-700/50'}`}>
                                            <Icon size={14} className="flex-shrink-0" style={{ color: accentColor }} />
                                            <span className={`min-w-0 flex-1 truncate ${b.paid ? 'text-emerald-700 dark:text-emerald-300' : 'text-slate-700 dark:text-slate-200'}`}>
                                              {b.name}
                                            </span>
                                            <span className="text-xs text-slate-400">{cat?.name} · {priorityLabels[b.priority]}</span>
                                            <span className="ml-auto whitespace-nowrap font-medium text-slate-900 dark:text-white">{formatCurrency(b.amount)}</span>
                                            {b.paid && <span className="whitespace-nowrap text-xs font-semibold text-emerald-600 dark:text-emerald-400">Pago</span>}
                                          </div>
                                        );
                                      })}
                                    </div>
                                  </div>

                                  {incomes.length > 0 && (
                                    <div>
                                      <p className="mb-1.5 text-xs font-semibold uppercase tracking-wide text-slate-400">Entradas</p>
                                      <div className="space-y-1">
                                        {incomes.map((inc) => (
                                          <div key={inc.id} className="flex items-center justify-between rounded-lg bg-emerald-50 px-3 py-1.5 text-sm dark:bg-emerald-500/10">
                                            <span className="text-slate-700 dark:text-slate-200">{inc.name}</span>
                                            <span className="text-xs text-slate-400">{formatDate(inc.date)}</span>
                                            <span className="font-medium text-emerald-600 dark:text-emerald-400">+{formatCurrency(inc.amount)}</span>
                                          </div>
                                        ))}
                                      </div>
                                    </div>
                                  )}

                                  <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-slate-100 px-3 py-2 text-sm dark:bg-slate-700">
                                    {s.isReceived ? (
                                      <span className="text-slate-500">
                                        Saldo: <strong className={s.balance >= 0 ? 'text-emerald-600 dark:text-emerald-400' : 'text-red-600 dark:text-red-400'}>{formatCurrency(s.balance)}</strong>
                                      </span>
                                    ) : (
                                      <span className="text-slate-500">
                                        Necessário: <strong className="text-amber-600 dark:text-amber-400">{formatCurrency(s.neededToRaise)}</strong>
                                      </span>
                                    )}
                                    <span className="text-slate-500">
                                      Status: <strong>{s.paidCount}/{s.billsCount} pagas</strong>
                                    </span>
                                  </div>
                                </div>
                              )}
                            </div>
                          );
                        })
                      )}

                      {varExpenses.length > 0 && (
                        <div className="rounded-lg border border-amber-200 bg-amber-50/30 p-3 dark:border-amber-500/30 dark:bg-amber-500/5">
                          <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-amber-600 dark:text-amber-400">
                            Gastos Extras
                          </p>
                          <div className="space-y-1">
                            {[...varExpenses]
                              .sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime())
                              .map((exp) => (
                                <div key={exp.id} className="flex items-center gap-2 rounded-lg bg-white px-3 py-1.5 text-sm dark:bg-slate-800">
                                  <TrendingDown size={14} className="flex-shrink-0 text-amber-500" />
                                  <span className="min-w-0 flex-1 truncate text-slate-700 dark:text-slate-200">{exp.name}</span>
                                  <span className="text-xs text-slate-400">{formatDate(exp.date)}</span>
                                  <span className="font-medium text-amber-600 dark:text-amber-400">-{formatCurrency(exp.amount)}</span>
                                </div>
                              ))}
                          </div>
                          <div className="mt-2 flex justify-end">
                            <span className="text-xs font-semibold text-amber-600 dark:text-amber-400">
                              Total: -{formatCurrency(totalVariable)}
                            </span>
                          </div>
                        </div>
                      )}
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      {/* Event-based history */}
      {tab === 'events' && (
        <div className="space-y-2">
          {historyLoading ? (
            <div className="flex justify-center py-8">
              <div className="h-8 w-8 animate-spin rounded-full border-4 border-slate-200 border-t-blue-600 dark:border-slate-700 dark:border-t-blue-400" />
            </div>
          ) : historyEntries.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-12 text-center">
              <HistoryIcon size={32} className="mb-2 text-slate-300 dark:text-slate-600" />
              <p className="text-sm text-slate-400">Nenhum evento registrado ainda.</p>
            </div>
          ) : (
            historyEntries.map((entry) => (
              <div
                key={entry.id}
                className="flex items-start gap-3 rounded-lg border border-slate-200 bg-white p-3 dark:border-slate-700 dark:bg-slate-800"
              >
                <div className={`mt-0.5 flex-shrink-0 ${eventIconColors[entry.eventType] ?? 'text-slate-400'}`}>
                  <HistoryIcon size={16} />
                </div>
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-medium text-slate-900 dark:text-white">
                    {eventLabels[entry.eventType] ?? entry.eventType}
                  </p>
                  <p className="text-xs text-slate-400">{entry.description}</p>
                  {entry.operatorName && (
                    <p className="mt-0.5 text-xs font-medium text-slate-500 dark:text-slate-400">
                      Por: {entry.operatorName}
                    </p>
                  )}
                </div>
                <span className="flex-shrink-0 text-xs text-slate-400">
                  {formatDateTime(entry.eventTime)}
                </span>
              </div>
            ))
          )}
        </div>
      )}

      <ConfirmDialog
        open={!!deleteTarget}
        title="Excluir mês"
        message={`Deseja excluir "${deleteTarget?.name}"? Todas as semanas, contas, entradas e gastos deste mês serão removidos permanentemente.`}
        confirmLabel="Excluir"
        danger
        onConfirm={() => { if (deleteTarget) deleteMonth(deleteTarget.id); setDeleteTarget(null); }}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
}
