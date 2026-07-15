import { useState } from 'react';
import { Search, CheckCircle2, Circle, Inbox, Calendar, Wallet,
  AlertCircle, Clock, ArrowRight, Zap } from 'lucide-react';
import type { Store } from '../store';
import type { Bill } from '../types';
import { formatCurrency, formatDate, sortBillsByPriority, getWeeksOfMonth, computeAllWeekSummaries, computeAvailableBalance, isBillPaidEarly } from '../utils';
import { getIcon } from '../icons';
import { priorityLabels, weekStatusLabels } from '../store';
import { Modal } from './Modal';
import { SelectField } from './Fields';

interface BillsViewProps {
  store: Store;
}

const statusColors: Record<string, string> = {
  planejada: 'bg-slate-100 text-slate-500 dark:bg-slate-700 dark:text-slate-300',
  recebida: 'bg-blue-50 text-blue-600 dark:bg-blue-500/10 dark:text-blue-400',
  parcialmente_paga: 'bg-amber-50 text-amber-600 dark:bg-amber-500/10 dark:text-amber-400',
  concluida: 'bg-emerald-50 text-emerald-600 dark:bg-emerald-500/10 dark:text-emerald-400',
};

export function BillsView({ store }: BillsViewProps) {
  const { data, toggleBillPaid } = store;
  const monthId = data.currentMonthId;
  const weeks = monthId ? getWeeksOfMonth(data, monthId) : [];
  const summaries = monthId ? computeAllWeekSummaries(data, monthId) : [];
  const activeSummary = summaries.find((s) => s.status !== 'concluida') ?? summaries[summaries.length - 1];

  const [filterWeekId, setFilterWeekId] = useState<string>(() => activeSummary?.week.id ?? '');
  const [search, setSearch] = useState('');
  const [filterPriority, setFilterPriority] = useState('');
  const [filterStatus, setFilterStatus] = useState('');
  const [insufficientBill, setInsufficientBill] = useState<Bill | null>(null);

  if (!monthId) return null;

  const selectedSummary = filterWeekId
    ? summaries.find((s) => s.week.id === filterWeekId)
    : null;
  const selectedWeek = filterWeekId ? data.weeks.find((w) => w.id === filterWeekId) : null;

  let bills = filterWeekId
    ? data.bills.filter((b) => b.weekId === filterWeekId && b.monthId === monthId)
    : data.bills.filter((b) => !b.weekId && b.monthId === monthId);

  if (search) {
    const q = search.toLowerCase();
    bills = bills.filter((b) => b.name.toLowerCase().includes(q));
  }
  if (filterPriority) bills = bills.filter((b) => b.priority === filterPriority);
  if (filterStatus === 'paga') bills = bills.filter((b) => b.paid);
  if (filterStatus === 'pendente') bills = bills.filter((b) => !b.paid);

  bills = sortBillsByPriority(bills);

  // Global available balance — single source of truth
  const availableBalance = computeAvailableBalance(data, monthId);

  const handlePayBill = (bill: Bill) => {
    if (bill.paid) {
      toggleBillPaid(bill.id);
      return;
    }
    if (availableBalance >= bill.amount) {
      toggleBillPaid(bill.id);
    } else {
      setInsufficientBill(bill);
    }
  };

  const availableBalanceDisplay = availableBalance < 0 ? 0 : availableBalance;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-2xl font-bold text-slate-900 dark:text-white">Contas</h2>
          <p className="text-sm text-slate-500">Pague contas de qualquer semana com o saldo disponível</p>
        </div>
        {/* Global balance card */}
        <div className="flex items-center gap-2 rounded-xl border border-teal-200 bg-teal-50 px-3 py-2 dark:border-teal-500/30 dark:bg-teal-500/10">
          <Wallet size={18} className="text-teal-600 dark:text-teal-400" />
          <div>
            <p className="text-xs text-slate-500 dark:text-slate-400">Saldo disponível</p>
            <p className={`text-sm font-bold ${availableBalance >= 0 ? 'text-teal-600 dark:text-teal-400' : 'text-red-600 dark:text-red-400'}`}>
              {formatCurrency(availableBalanceDisplay)}
            </p>
          </div>
        </div>
      </div>

      {/* Week selector */}
      <div className="flex flex-wrap items-center gap-2">
        <button
          onClick={() => setFilterWeekId('')}
          className={`rounded-full px-3 py-1.5 text-sm font-medium transition-colors ${
            filterWeekId === ''
              ? 'bg-slate-700 text-white dark:bg-slate-300 dark:text-slate-900'
              : 'border border-slate-300 text-slate-600 hover:bg-slate-100 dark:border-slate-600 dark:text-slate-300 dark:hover:bg-slate-800'
          }`}
        >
          Pendentes de Planejamento
        </button>
        {weeks.map((w) => {
          const isActive = activeSummary?.week.id === w.id;
          return (
            <button
              key={w.id}
              onClick={() => setFilterWeekId(w.id)}
              className={`flex items-center gap-1.5 rounded-full px-3 py-1.5 text-sm font-medium transition-colors ${
                filterWeekId === w.id
                  ? 'bg-blue-600 text-white'
                  : 'border border-slate-300 text-slate-600 hover:bg-slate-100 dark:border-slate-600 dark:text-slate-300 dark:hover:bg-slate-800'
              }`}
            >
              {isActive && <span className="inline-block h-1.5 w-1.5 rounded-full bg-current opacity-70" />}
              {w.name}
            </button>
          );
        })}
      </div>

      {/* Selected week context card */}
      {selectedWeek && selectedSummary && (
        <div className="rounded-xl border border-slate-200 bg-white dark:border-slate-700 dark:bg-slate-800">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 px-4 py-3 dark:border-slate-700">
            <div className="flex items-center gap-2">
              {activeSummary?.week.id === selectedWeek.id && (
                <span className="rounded-full bg-blue-600 px-2.5 py-0.5 text-xs font-bold uppercase tracking-wide text-white">
                  Semana Ativa
                </span>
              )}
              <h3 className="text-base font-bold text-slate-900 dark:text-white">{selectedWeek.name}</h3>
              <span className={`rounded-full px-2 py-0.5 text-xs font-medium ${statusColors[selectedSummary.status]}`}>
                {weekStatusLabels[selectedSummary.status]}
              </span>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-x-5 gap-y-1 border-b border-slate-100 px-4 py-2.5 text-sm dark:border-slate-700">
            {selectedWeek.startDate && selectedWeek.endDate && (
              <div className="flex items-center gap-1.5 text-slate-500">
                <Calendar size={14} />
                <span>Período: {formatDate(selectedWeek.startDate)} → {formatDate(selectedWeek.endDate)}</span>
              </div>
            )}
            {selectedWeek.expectedReceiptDate && (
              <div className="flex items-center gap-1.5 text-blue-500">
                <Wallet size={14} />
                <span>Recebimento: {formatDate(selectedWeek.expectedReceiptDate)}</span>
              </div>
            )}
          </div>

          <div className="grid grid-cols-2 gap-3 p-4 sm:grid-cols-4">
            <div className="rounded-lg bg-slate-50 p-3 dark:bg-slate-700/50">
              <p className="text-xs text-slate-400">Planejado</p>
              <p className="font-bold text-slate-900 dark:text-white">{formatCurrency(selectedSummary.totalBills)}</p>
            </div>
            <div className="rounded-lg bg-emerald-50 p-3 dark:bg-emerald-500/10">
              <p className="text-xs text-slate-400">Recebido</p>
              <p className="font-bold text-emerald-600 dark:text-emerald-400">{formatCurrency(selectedSummary.totalReceived)}</p>
            </div>
            <div className="rounded-lg bg-slate-50 p-3 dark:bg-slate-700/50">
              <p className="text-xs text-slate-400">Pago</p>
              <p className="font-bold text-slate-900 dark:text-white">{formatCurrency(selectedSummary.paidTotal)}</p>
            </div>
            <div className={`rounded-lg p-3 ${availableBalance >= 0 ? 'bg-teal-50 dark:bg-teal-500/10' : 'bg-red-50 dark:bg-red-500/10'}`}>
              <p className="text-xs text-slate-400">Saldo disponível</p>
              <p className={`font-bold ${availableBalance >= 0 ? 'text-teal-600 dark:text-teal-400' : 'text-red-600 dark:text-red-400'}`}>
                {formatCurrency(availableBalanceDisplay)}
              </p>
            </div> 
          </div>
        </div>
      )}

      {/* Search + filters */}
      <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
        <div className="relative">
          <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Buscar conta..."
            className="w-full rounded-lg border border-slate-300 bg-white py-2 pl-9 pr-3 text-sm text-slate-900 placeholder-slate-400 focus:border-blue-500 focus:outline-none dark:border-slate-600 dark:bg-slate-800 dark:text-white"
          />
        </div>
        <SelectField value={filterPriority} onChange={(e) => setFilterPriority(e.target.value)}>
          <option value="">Todas prioridades</option>
          <option value="alta">Alta</option>
          <option value="media">Média</option>
          <option value="baixa">Baixa</option>
        </SelectField>
        <SelectField value={filterStatus} onChange={(e) => setFilterStatus(e.target.value)}>
          <option value="">Todos status</option>
          <option value="paga">Paga</option>
          <option value="pendente">Pendente</option>
        </SelectField>
      </div>

      {/* Bills list */}
      {bills.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-12 text-center">
          <Inbox size={32} className="mb-2 text-slate-300 dark:text-slate-600" />
          <p className="text-sm text-slate-400">Nenhuma conta encontrada.</p>
        </div>
      ) : (
        <div className="space-y-2">
          {bills.map((bill) => {
            const cat = data.categories.find((c) => c.id === bill.categoryId);
            const Icon = getIcon(bill.icon);
            const accentColor = cat?.color ?? '#3b82f6';
            const paidEarly = isBillPaidEarly(data, bill);

            return (
              <div
                key={bill.id}
                className={`flex items-center gap-2 rounded-xl border p-3 transition-all sm:gap-3 sm:p-3.5 ${
                  bill.paid
                    ? 'border-emerald-300 bg-emerald-500 dark:border-emerald-500 dark:bg-emerald-600'
                    : 'border-slate-200 bg-white dark:border-slate-700 dark:bg-slate-800'
                }`}
              >
                {/* Pay/unpay button — always enabled if balance is sufficient */}
                <button
                  onClick={() => handlePayBill(bill)}
                  className={`flex-shrink-0 transition-colors ${
                    bill.paid
                      ? 'text-white'
                      : availableBalance >= bill.amount
                      ? 'text-slate-300 hover:text-emerald-500 dark:text-slate-600 dark:hover:text-emerald-400'
                      : 'text-slate-300 dark:text-slate-600'
                  }`}
                  title={bill.paid ? 'Desmarcar pagamento' : availableBalance >= bill.amount ? 'Marcar como paga' : 'Saldo insuficiente'}
                >
                  {bill.paid ? <CheckCircle2 size={22} /> : <Circle size={22} />}
                </button>

                {/* Icon */}
                <div
                  className={`flex h-9 w-9 flex-shrink-0 items-center justify-center rounded-lg ${bill.paid ? 'bg-white/20' : ''}`}
                  style={bill.paid ? undefined : { backgroundColor: `${accentColor}15` }}
                >
                  <Icon size={18} style={{ color: bill.paid ? 'white' : accentColor }} />
                </div>

                {/* Info */}
                <div className="min-w-0 flex-1">
                  <p className={`truncate font-semibold ${bill.paid ? 'text-white line-through decoration-white/60' : 'text-slate-900 dark:text-white'}`}>
                    {bill.name}
                  </p>
                  <div className={`flex flex-wrap items-center gap-2 text-xs ${bill.paid ? 'text-emerald-100' : 'text-slate-400'}`}>
                    <span>{cat?.name ?? '—'}</span>
                    <span className={bill.paid ? '' : bill.priority === 'alta' ? 'text-red-500' : bill.priority === 'media' ? 'text-amber-500' : ''}>
                      · {priorityLabels[bill.priority]}
                    </span>
                    {paidEarly && (
                      <span className="flex items-center gap-0.5 rounded-full bg-white/20 px-1.5 py-0.5 text-[10px] font-semibold text-white">
                        <Zap size={10} /> Paga antecipadamente
                      </span>
                    )}
                  </div>
                </div>

                {/* Amount */}
                <span className={`flex-shrink-0 text-base font-bold ${bill.paid ? 'text-white' : 'text-slate-900 dark:text-white'}`}>
                  {formatCurrency(bill.amount)}
                </span>

                {/* Transfer button */}
                <button
                  onClick={() => setInsufficientBill(bill)}
                  className={`flex-shrink-0 rounded p-1.5 ${bill.paid ? 'text-emerald-100 hover:text-white' : 'text-slate-400 hover:text-blue-600'}`}
                  title="Transferir para outra semana"
                >
                  <ArrowRight size={16} />
                </button>
              </div>
            );
          })}
        </div>
      )}

      {/* Insufficient balance / transfer modal */}
      <Modal open={!!insufficientBill} onClose={() => setInsufficientBill(null)} title={insufficientBill?.paid ? 'Transferir conta' : 'Saldo insuficiente'} size="sm">
        {insufficientBill && (
          <div className="space-y-4">
            {!insufficientBill.paid && (
              <div className="flex items-start gap-3 rounded-lg border border-red-200 bg-red-50 p-3 dark:border-red-500/30 dark:bg-red-500/10">
                <AlertCircle size={20} className="mt-0.5 flex-shrink-0 text-red-600 dark:text-red-400" />
                <div>
                  <p className="text-sm font-semibold text-red-700 dark:text-red-400">
                    A conta <strong>{insufficientBill.name}</strong> não possui saldo suficiente para pagamento.
                  </p>
                  <p className="mt-1 text-xs text-red-600 dark:text-red-500">
                    Valor: {formatCurrency(insufficientBill.amount)} · Saldo disponível: {formatCurrency(availableBalanceDisplay)}
                  </p>
                </div>
              </div>
            )}
            <p className="text-sm text-slate-600 dark:text-slate-300">
              Escolha o destino desta conta:
            </p>
            <div className="space-y-2">
              <button
                onClick={() => { store.moveBill(insufficientBill.id, null); setInsufficientBill(null); }}
                className="flex w-full items-center gap-2 rounded-lg border border-slate-200 px-3 py-2.5 text-left text-sm font-medium text-slate-700 transition-colors hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
              >
                <Inbox size={16} className="flex-shrink-0 text-slate-400" />
                Retornar para Contas Pendentes de Planejamento
              </button>
              {weeks.filter((w) => w.id !== insufficientBill.weekId).map((w) => (
                <button
                  key={w.id}
                  onClick={() => { store.moveBill(insufficientBill.id, w.id); setInsufficientBill(null); }}
                  className="flex w-full items-center gap-2 rounded-lg border border-slate-200 px-3 py-2.5 text-left text-sm font-medium text-slate-700 transition-colors hover:bg-blue-50 hover:text-blue-600 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-blue-500/10"
                >
                  <ArrowRight size={16} className="flex-shrink-0 text-slate-400" />
                  Transferir para {w.name}
                </button>
              ))}
              {!insufficientBill.paid && (
                <button
                  onClick={() => setInsufficientBill(null)}
                  className="flex w-full items-center gap-2 rounded-lg border border-slate-300 px-3 py-2.5 text-left text-sm font-medium text-slate-600 transition-colors hover:bg-slate-100 dark:border-slate-600 dark:text-slate-300 dark:hover:bg-slate-700"
                >
                  <Clock size={16} className="flex-shrink-0 text-slate-400" />
                  Manter pendente nesta semana
                </button>
              )}
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
