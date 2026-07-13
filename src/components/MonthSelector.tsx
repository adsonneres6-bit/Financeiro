import { useState } from 'react';
import { Calendar, Plus, ChevronDown } from 'lucide-react';
import type { Store } from '../store';
import { newMonthName } from '../utils';
import { Modal } from './Modal';
import { SelectField } from './Fields';

export function MonthSelector({ store }: { store: Store }) {
  const { data, setCurrentMonth, createMonth } = store;
  const [showCreate, setShowCreate] = useState(false);
  const [year, setYear] = useState(new Date().getFullYear());
  const [month, setMonth] = useState(new Date().getMonth() + 1);

  const sortedMonths = [...data.months].sort((a, b) => b.year - a.year || b.month - a.month);

  const handleCreate = () => {
    createMonth(year, month);
    setShowCreate(false);
  };

  return (
    <div className="flex items-center gap-1.5 sm:gap-2">
      <div className="relative min-w-0">
        <select
          value={data.currentMonthId ?? ''}
          onChange={(e) => setCurrentMonth(e.target.value)}
          className="w-full max-w-[40vw] appearance-none rounded-lg border border-slate-300 bg-white py-1.5 pl-8 pr-7 text-xs font-semibold text-slate-900 focus:border-blue-500 focus:outline-none dark:border-slate-600 dark:bg-slate-800 dark:text-white sm:max-w-none sm:py-2 sm:pl-9 sm:pr-8 sm:text-sm"
        >
          {sortedMonths.length === 0 && <option value="">Selecione um mês</option>}
          {sortedMonths.map((m) => (
            <option key={m.id} value={m.id}>{m.name}</option>
          ))}
        </select>
        <Calendar size={14} className="pointer-events-none absolute left-2 top-1/2 -translate-y-1/2 text-slate-400" />
        <ChevronDown size={12} className="pointer-events-none absolute right-2 top-1/2 -translate-y-1/2 text-slate-400" />
      </div>
      <button
        onClick={() => setShowCreate(true)}
        className="flex flex-shrink-0 items-center gap-1 rounded-lg bg-blue-600 px-2 py-1.5 text-xs font-semibold text-white transition-colors hover:bg-blue-700 sm:gap-1.5 sm:px-3 sm:py-2 sm:text-sm"
      >
        <Plus size={14} className="hidden sm:block" /> <Plus size={16} className="sm:hidden" /> <span className="hidden sm:inline">Novo mês</span>
      </button>

      <Modal open={showCreate} onClose={() => setShowCreate(false)} title="Criar novo mês" size="sm">
        <div className="space-y-4">
          <div className="grid grid-cols-2 gap-4">
            <SelectField label="Mês" value={month} onChange={(e) => setMonth(Number(e.target.value))}>
              {['Janeiro', 'Fevereiro', 'Março', 'Abril', 'Maio', 'Junho', 'Julho', 'Agosto', 'Setembro', 'Outubro', 'Novembro', 'Dezembro'].map((n, i) => (
                <option key={i} value={i + 1}>{n}</option>
              ))}
            </SelectField>
            <SelectField label="Ano" value={year} onChange={(e) => setYear(Number(e.target.value))}>
              {Array.from({ length: 5 }, (_, i) => new Date().getFullYear() - 1 + i).map((y) => (
                <option key={y} value={y}>{y}</option>
              ))}
            </SelectField>
          </div>
          <p className="text-sm text-slate-500">
            Mês a criar: <strong className="text-slate-900 dark:text-white">{newMonthName(year, month)}</strong>
          </p>
          {data.months.length > 0 && (
            <p className="text-xs text-slate-400">
              Contas recorrentes do último mês serão recriadas automaticamente.
            </p>
          )}
          <div className="flex justify-end gap-3">
            <button onClick={() => setShowCreate(false)} className="rounded-lg px-4 py-2 text-sm font-medium text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800">Cancelar</button>
            <button onClick={handleCreate} className="rounded-lg bg-blue-600 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-700">Criar mês</button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
