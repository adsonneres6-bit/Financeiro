import { useState } from 'react';
import { Plus, Search, Trash2, Edit3, TrendingDown, User } from 'lucide-react';
import type { Store } from '../store';
import type { VariableExpense } from '../types';
import { formatCurrency, formatDate, formatDateTime, isoToDateInput, dateInputToISO } from '../utils';
import { Modal, ConfirmDialog } from './Modal';
import { TextField } from './Fields';

export function ExpensesView({ store }: { store: Store }) {
  const { data, addVariableExpense, updateVariableExpense, deleteVariableExpense } = store;
  const monthId = data.currentMonthId;
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<VariableExpense | null>(null);
  const [search, setSearch] = useState('');
  const [deleteTarget, setDeleteTarget] = useState<VariableExpense | null>(null);

  const [name, setName] = useState('');
  const [amount, setAmount] = useState('');
  const [date, setDate] = useState(isoToDateInput(new Date().toISOString()));

  if (!monthId) return null;

  let expenses = data.variableExpenses.filter((e) => e.monthId === monthId);
  if (search) {
    const q = search.toLowerCase();
    expenses = expenses.filter((e) => e.name.toLowerCase().includes(q));
  }
  expenses = [...expenses].sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());

  const openForm = (exp?: VariableExpense) => {
    if (exp) {
      setEditing(exp);
      setName(exp.name);
      setAmount(String(exp.amount));
      setDate(isoToDateInput(exp.date));
    } else {
      setEditing(null);
      setName('');
      setAmount('');
      setDate(isoToDateInput(new Date().toISOString()));
    }
    setFormOpen(true);
  };

  const handleSave = () => {
    if (!name.trim() || !amount) return;
    const payload = {
      name: name.trim(),
      amount: parseFloat(amount),
      date: dateInputToISO(date),
      monthId,
    };
    if (editing) updateVariableExpense(editing.id, payload);
    else addVariableExpense(payload);
    setFormOpen(false);
  };

  const total = expenses.reduce((s, e) => s + e.amount, 0);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-2xl font-bold text-slate-900 dark:text-white">Gastos Extras</h2>
          <p className="text-sm text-slate-500">Total: {formatCurrency(total)}</p>
        </div>
        <button
          onClick={() => openForm()}
          className="flex items-center gap-1.5 rounded-lg bg-amber-600 px-3 py-2 text-sm font-semibold text-white transition-colors hover:bg-amber-700"
        >
          <Plus size={16} /> Novo gasto extra
        </button>
      </div>

      <div className="relative">
        <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
        <input
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Buscar gastos extras..."
          className="w-full rounded-lg border border-slate-300 bg-white py-2 pl-9 pr-3 text-sm text-slate-900 placeholder-slate-400 focus:border-blue-500 focus:outline-none dark:border-slate-600 dark:bg-slate-800 dark:text-white"
        />
      </div>

      {expenses.length === 0 ? (
        <p className="py-8 text-center text-sm text-slate-400">Nenhum gasto extra registrado.</p>
      ) : (
        <div className="space-y-2">
          {expenses.map((exp) => (
            <div
              key={exp.id}
              className="flex items-start gap-3 rounded-xl border border-amber-200 bg-amber-50/50 p-3.5 dark:border-amber-500/30 dark:bg-amber-500/5"
            >
              <div className="flex h-9 w-9 flex-shrink-0 items-center justify-center rounded-lg bg-amber-100 dark:bg-amber-500/20">
                <TrendingDown size={18} className="text-amber-600 dark:text-amber-400" />
              </div>
              <div className="min-w-0 flex-1">
                <p className="font-semibold text-slate-900 dark:text-white">{exp.name}</p>
                <div className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-slate-400">
                  <span>{formatDate(exp.date)}</span>
                  {exp.createdByName && (
                    <>
                      <span>·</span>
                      <span className="inline-flex items-center gap-1">
                        <User size={10} /> Cadastrado por: {exp.createdByName}
                      </span>
                      <span>· {formatDateTime(exp.createdAt)}</span>
                    </>
                  )}
                  {exp.updatedByName && (
                    <>
                      <span>·</span>
                      <span className="inline-flex items-center gap-1">
                        <User size={10} /> Alterado por: {exp.updatedByName}
                      </span>
                    </>
                  )}
                </div>
              </div>
              <span className="flex-shrink-0 font-bold text-amber-600 dark:text-amber-400">
                -{formatCurrency(exp.amount)}
              </span>
              <button onClick={() => openForm(exp)} className="rounded p-1.5 text-slate-400 transition-colors hover:text-blue-600">
                <Edit3 size={16} />
              </button>
              <button onClick={() => setDeleteTarget(exp)} className="rounded p-1.5 text-slate-400 transition-colors hover:text-red-600">
                <Trash2 size={16} />
              </button>
            </div>
          ))}
        </div>
      )}

      <Modal open={formOpen} onClose={() => setFormOpen(false)} title={editing ? 'Editar gasto extra' : 'Novo gasto extra'} size="sm">
        <div className="space-y-4">
          <TextField label="Descrição" value={name} onChange={(e) => setName(e.target.value)} placeholder="Ex: Gasolina" autoFocus />
          <div className="grid grid-cols-2 gap-4">
            <TextField label="Valor (R$)" type="number" step="0.01" value={amount} onChange={(e) => setAmount(e.target.value)} />
            <TextField label="Data" type="date" value={date} onChange={(e) => setDate(e.target.value)} />
          </div>
          <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end sm:gap-3">
            <button
              onClick={() => setFormOpen(false)}
              className="rounded-lg px-4 py-2 text-sm font-medium text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800"
            >
              Cancelar
            </button>
            <button
              onClick={handleSave}
              className="rounded-lg bg-amber-600 px-4 py-2 text-sm font-semibold text-white hover:bg-amber-700"
            >
              {editing ? 'Salvar' : 'Adicionar'}
            </button>
          </div>
        </div>
      </Modal>

      <ConfirmDialog
        open={!!deleteTarget}
        title="Excluir gasto extra"
        message={`Deseja excluir "${deleteTarget?.name}"? Esta ação não pode ser desfeita.`}
        confirmLabel="Excluir"
        danger
        onConfirm={() => { if (deleteTarget) deleteVariableExpense(deleteTarget.id); setDeleteTarget(null); }}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
}
