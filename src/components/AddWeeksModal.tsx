import { useState, useEffect } from 'react';
import { Plus, Trash2 } from 'lucide-react';
import { Modal } from './Modal';
import { TextField } from './Fields';
import type { WeekInput } from '../store';

interface WeekRow extends WeekInput {
  tempId: string;
}

export function AddWeeksModal({
  open,
  onClose,
  onAdd,
  existingCount,
}: {
  open: boolean;
  onClose: () => void;
  onAdd: (weeks: WeekInput[]) => void;
  existingCount: number;
}) {
  const [rows, setRows] = useState<WeekRow[]>([]);

  useEffect(() => {
    if (open) {
      const startOrder = existingCount + 1;
      setRows([
        {
          tempId: `tmp-${Date.now()}`,
          name: `Semana ${startOrder}`,
          startDate: '',
          endDate: '',
          expectedReceiptDate: '',
        },
      ]);
    }
  }, [open, existingCount]);

  const addRow = () => {
    const nextOrder = existingCount + rows.length + 1;
    setRows([...rows, { tempId: `tmp-${Date.now()}-${rows.length}`, name: `Semana ${nextOrder}`, startDate: '', endDate: '', expectedReceiptDate: '' }]);
  };

  const removeRow = (tempId: string) => {
    setRows(rows.filter((r) => r.tempId !== tempId));
  };

  const updateRow = (tempId: string, patch: Partial<WeekRow>) => {
    setRows(rows.map((r) => (r.tempId === tempId ? { ...r, ...patch } : r)));
  };

  const handleAdd = () => {
    const valid = rows.filter((r) => r.name.trim());
    if (valid.length > 0) {
      onAdd(valid.map((r) => ({
        name: r.name.trim(),
        startDate: r.startDate || undefined,
        endDate: r.endDate || undefined,
        expectedReceiptDate: r.expectedReceiptDate || undefined,
      })));
    }
    onClose();
  };

  return (
    <Modal open={open} onClose={onClose} title="Criar semanas" size="lg">
      <div className="space-y-4">
        <p className="text-sm text-slate-500">
          Configure cada semana com seu período e data prevista de recebimento. A semana financeira não precisa coincidir com a semana do calendário.
        </p>

        <div className="space-y-3">
          {rows.map((row) => (
            <div key={row.tempId} className="rounded-lg border border-slate-200 p-3 dark:border-slate-700">
              <div className="mb-2 flex items-center justify-between">
                <span className="text-xs font-semibold uppercase tracking-wide text-slate-400">Semana</span>
                {rows.length > 1 && (
                  <button onClick={() => removeRow(row.tempId)} className="rounded p-1 text-slate-400 hover:text-red-600">
                    <Trash2 size={14} />
                  </button>
                )}
              </div>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
                <TextField label="Nome" value={row.name} onChange={(e) => updateRow(row.tempId, { name: e.target.value })} placeholder="Semana 1" />
                <TextField label="Início" type="date" value={row.startDate} onChange={(e) => updateRow(row.tempId, { startDate: e.target.value })} />
                <TextField label="Fim" type="date" value={row.endDate} onChange={(e) => updateRow(row.tempId, { endDate: e.target.value })} />
                <TextField label="Recebimento previsto" type="date" value={row.expectedReceiptDate} onChange={(e) => updateRow(row.tempId, { expectedReceiptDate: e.target.value })} />
              </div>
            </div>
          ))}
        </div>

        <button
          onClick={addRow}
          className="flex w-full items-center justify-center gap-1.5 rounded-lg border-2 border-dashed border-slate-300 py-2.5 text-sm font-medium text-slate-500 transition-colors hover:border-blue-400 hover:text-blue-600 dark:border-slate-700 dark:hover:border-blue-500"
        >
          <Plus size={16} /> Adicionar semana
        </button>

        <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end sm:gap-3">
          <button onClick={onClose} className="rounded-lg px-4 py-2 text-sm font-medium text-slate-600 transition-colors hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800">Cancelar</button>
          <button onClick={handleAdd} className="rounded-lg bg-blue-600 px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-blue-700">
            Criar {rows.length} semana(s)
          </button>
        </div>
      </div>
    </Modal>
  );
}
