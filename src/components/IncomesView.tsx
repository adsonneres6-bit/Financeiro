import { useState } from 'react';
import { Plus, Search, Trash2, TrendingUp } from 'lucide-react';
import type { Store } from '../store';
import type { Income } from '../types';
import { formatCurrency, formatDate, isoToDateInput, dateInputToISO, computeAllWeekSummaries } from '../utils';
import { Modal, ConfirmDialog } from './Modal';
import { TextField, TextAreaField, SelectField } from './Fields';
import { weekStatusLabels } from '../store';

interface IncomesViewProps {
  store: Store;
}

export function IncomesView({ store }: IncomesViewProps) {
  const { data, addIncome, deleteIncome } = store;
  const monthId = data.currentMonthId;
  const [formOpen, setFormOpen] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<Income | null>(null);
  const [search, setSearch] = useState('');
  const [filterWeek, setFilterWeek] = useState('');

  const [name, setName] = useState('');
  const [amount, setAmount] = useState('');
  const [date, setDate] = useState(isoToDateInput(new Date().toISOString()));
  const [note, setNote] = useState('');
  const [weekId, setWeekId] = useState<string>('');

  if (!monthId) return null;

  const allWeeks = data.weeks.filter((w) => w.monthId === monthId).sort((a, b) => a.order - b.order);
  const summaries = computeAllWeekSummaries(data, monthId);

  const availableWeeks = allWeeks.filter((w) => {
    const s = summaries.find((s) => s.week.id === w.id);
    return s?.status !== 'concluida';
  });

  let incomes = data.incomes.filter((i) => i.monthId === monthId);
  if (search) {
    const q = search.toLowerCase();
    incomes = incomes.filter((i) => i.name.toLowerCase().includes(q));
  }
  if (filterWeek === '__none__') {
    incomes = incomes.filter((i) => !i.weekId);
  } else if (filterWeek) {
    incomes = incomes.filter((i) => i.weekId === filterWeek);
  }

  // Sort by week order ascending, then by date ascending within the same week
  incomes = [...incomes].sort((a, b) => {
    const weekA = data.weeks.find((w) => w.id === a.weekId);
    const weekB = data.weeks.find((w) => w.id === b.weekId);
    const orderA = weekA?.order ?? 999;
    const orderB = weekB?.order ?? 999;
    if (orderA !== orderB) return orderA - orderB;
    return new Date(a.date).getTime() - new Date(b.date).getTime();
  });

  const openForm = () => {
    setName('Shopee');
    setAmount('');
    setNote('');
    const firstWeek = availableWeeks[0];
    const defaultWeekId = firstWeek?.id ?? '';
    setWeekId(defaultWeekId);
    // Auto-fill date from the selected week's expectedReceiptDate
    if (firstWeek?.expectedReceiptDate) {
      setDate(isoToDateInput(firstWeek.expectedReceiptDate));
    } else {
      setDate(isoToDateInput(new Date().toISOString()));
    }
    setFormOpen(true);
  };

  const handleWeekChange = (newWeekId: string) => {
    setWeekId(newWeekId);
    if (newWeekId) {
      const week = allWeeks.find((w) => w.id === newWeekId);
      if (week?.expectedReceiptDate) {
        setDate(isoToDateInput(week.expectedReceiptDate));
      }
    }
  };

  const handleSave = () => {
    if (!name.trim() || !amount) return;
    const payload = {
      name: name.trim(),
      amount: parseFloat(amount),
      note: note.trim() || null,
      date: dateInputToISO(date),
      weekId: weekId || null,
      monthId,
    };
    addIncome(payload);
    setFormOpen(false);
  };

  const total = incomes.reduce((s, i) => s + i.amount, 0);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-2xl font-bold text-slate-900 dark:text-white">Recebimentos</h2>
          <p className="text-sm text-slate-500">Total exibido: {formatCurrency(total)}</p>
        </div>
        <button
          onClick={openForm}
          className="flex items-center gap-1.5 rounded-lg bg-emerald-600 px-3 py-2 text-sm font-semibold text-white transition-colors hover:bg-emerald-700"
        >
          <Plus size={16} /> Adicionar recebimento
        </button>
      </div>

      {/* Week summary cards */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {summaries.map((s) => (
          <div key={s.week.id} className="rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-700 dark:bg-slate-800">
            <div className="mb-2 flex items-center justify-between">
              <p className="text-sm font-semibold text-slate-700 dark:text-slate-300">{s.week.name}</p>
              <span className={`rounded-full px-2 py-0.5 text-xs font-medium ${
                s.status === 'concluida' ? 'bg-emerald-50 text-emerald-600 dark:bg-emerald-500/10 dark:text-emerald-400'
                  : s.status === 'parcialmente_paga' ? 'bg-amber-50 text-amber-600 dark:bg-amber-500/10 dark:text-amber-400'
                  : s.status === 'recebida' ? 'bg-blue-50 text-blue-600 dark:bg-blue-500/10 dark:text-blue-400'
                  : 'bg-slate-100 text-slate-500 dark:bg-slate-700 dark:text-slate-300'
              }`}>
                {weekStatusLabels[s.status]}
              </span>
            </div>
            <div className="flex items-baseline gap-2">
              <TrendingUp size={16} className="text-emerald-500" />
              <span className="text-lg font-bold text-emerald-600 dark:text-emerald-400">{formatCurrency(s.totalReceived)}</span>
            </div>
            <p className="mt-1 text-xs text-slate-400">
              {s.week.expectedReceiptDate ? `Recebimento previsto: ${formatDate(s.week.expectedReceiptDate)}` : 'Sem data de recebimento'}
            </p>
          </div>
        ))}
      </div>

      {/* Filters */}
      <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
        <div className="relative">
          <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Buscar recebimentos..."
            className="w-full rounded-lg border border-slate-300 bg-white py-2 pl-9 pr-3 text-sm text-slate-900 dark:border-slate-600 dark:bg-slate-800 dark:text-white"
          />
        </div>
        <SelectField value={filterWeek} onChange={(e) => setFilterWeek(e.target.value)}>
          <option value="">Todas as semanas</option>
          <option value="__none__">Sem semana</option>
          {allWeeks.map((w) => <option key={w.id} value={w.id}>{w.name}</option>)}
        </SelectField>
      </div>

      {/* Incomes list */}
      {incomes.length === 0 ? (
        <p className="py-8 text-center text-sm text-slate-400">Nenhum recebimento registrado.</p>
      ) : (
        <div className="space-y-2">
          {incomes.map((inc) => {
            const week = inc.weekId ? data.weeks.find((w) => w.id === inc.weekId) : null;
            return (
              <div key={inc.id} className="flex flex-wrap items-center gap-3 rounded-lg border border-emerald-200 bg-emerald-50/50 p-3 dark:border-emerald-500/30 dark:bg-emerald-500/5">
                <div className="min-w-0 flex-1">
                  <p className="font-medium text-slate-900 dark:text-white">{inc.name}</p>
                  <div className="flex flex-wrap items-center gap-2 text-xs text-slate-400">
                    <span>{formatDate(inc.date)}</span>
                    <span>· {week ? week.name : 'Sem semana'}</span>
                    {inc.note && <span>· {inc.note}</span>}
                  </div>
                </div>
                <span className="font-semibold text-emerald-600 dark:text-emerald-400">+{formatCurrency(inc.amount)}</span>
                <button onClick={() => setDeleteTarget(inc)} className="rounded p-1.5 text-slate-400 hover:text-red-600">
                  <Trash2 size={16} />
                </button>
              </div>
            );
          })}
        </div>
      )}

      <Modal open={formOpen} onClose={() => setFormOpen(false)} title="Adicionar recebimento" size="md">
        <div className="space-y-4">
          <TextField label="Descrição" value={name} onChange={(e) => setName(e.target.value)} placeholder="Ex: Shopee" />
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <TextField label="Valor (R$)" type="number" step="0.01" value={amount} onChange={(e) => setAmount(e.target.value)} />
            <TextField label="Data" type="date" value={date} onChange={(e) => setDate(e.target.value)} />
          </div>
          <SelectField label="Semana" value={weekId} onChange={(e) => handleWeekChange(e.target.value)}>
            <option value="">Sem semana</option>
            {availableWeeks.map((w) => <option key={w.id} value={w.id}>{w.name}</option>)}
          </SelectField>
          <TextAreaField label="Observação (opcional)" value={note} onChange={(e) => setNote(e.target.value)} />
          <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end sm:gap-3">
            <button onClick={() => setFormOpen(false)} className="rounded-lg px-4 py-2 text-sm font-medium text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800">Cancelar</button>
            <button onClick={handleSave} className="rounded-lg bg-emerald-600 px-4 py-2 text-sm font-semibold text-white hover:bg-emerald-700">
              Adicionar
            </button>
          </div>
        </div>
      </Modal>

      <ConfirmDialog
        open={!!deleteTarget}
        title="Excluir recebimento"
        message={`Deseja excluir "${deleteTarget?.name}"? Esta ação não pode ser desfeita.`}
        confirmLabel="Excluir"
        danger
        onConfirm={() => { if (deleteTarget) deleteIncome(deleteTarget.id); setDeleteTarget(null); }}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
}
