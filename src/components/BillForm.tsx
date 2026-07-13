import { useState, useEffect } from 'react';
import type { Bill, Category, Priority } from '../types';
import { Modal } from './Modal';
import { TextField, TextAreaField, SelectField } from './Fields';
import { getIcon } from '../icons';

interface BillFormProps {
  open: boolean;
  onClose: () => void;
  onSave: (data: Omit<Bill, 'id' | 'createdAt' | 'paid' | 'paidAt'>) => void;
  categories: Category[];
  monthId: string;
  editingBill?: Bill | null;
}

const iconOptions = ['Home', 'Car', 'CreditCard', 'Gamepad2', 'HeartPulse', 'ShoppingCart', 'Package'];

export function BillForm({
  open,
  onClose,
  onSave,
  categories,
  monthId,
  editingBill,
}: BillFormProps) {
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [amount, setAmount] = useState('');
  const [categoryId, setCategoryId] = useState('');
  const [dueDate, setDueDate] = useState('');
  const [note, setNote] = useState('');
  const [icon, setIcon] = useState('Package');
  const [priority, setPriority] = useState<Priority>('media');
  const [active, setActive] = useState(true);
  const [recurring, setRecurring] = useState(false);

  useEffect(() => {
    if (editingBill) {
      setName(editingBill.name);
      setDescription(editingBill.description ?? '');
      setAmount(String(editingBill.amount));
      setCategoryId(editingBill.categoryId ?? '');
      setDueDate(editingBill.dueDate ? editingBill.dueDate.split('T')[0] : '');
      setNote(editingBill.note ?? '');
      setIcon(editingBill.icon);
      setPriority(editingBill.priority);
      setActive(editingBill.active);
      setRecurring(editingBill.recurring);
    } else {
      setName('');
      setDescription('');
      setAmount('');
      setCategoryId(categories[0]?.id ?? '');
      setDueDate('');
      setNote('');
      setIcon('Package');
      setPriority('media');
      setActive(true);
      setRecurring(false);
    }
  }, [editingBill, open, categories]);

  const handleSave = () => {
    if (!name.trim() || !amount) return;
    onSave({
      name: name.trim(),
      description: description.trim() || null,
      amount: parseFloat(amount) || 0,
      categoryId: categoryId || null,
      dueDate: dueDate || null,
      note: note.trim() || null,
      icon,
      priority,
      active,
      recurring,
      weekId: editingBill?.weekId ?? null,
      masterBillId: editingBill?.masterBillId ?? null,
      monthId,
    });
    onClose();
  };

  const selectedCategory = categories.find((c) => c.id === categoryId);
  const accentColor = selectedCategory?.color ?? '#3b82f6';

  return (
    <Modal open={open} onClose={onClose} title={editingBill ? 'Editar Conta' : 'Nova Conta'} size="lg">
      <div className="space-y-4">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <TextField label="Nome" value={name} onChange={(e) => setName(e.target.value)} placeholder="Ex: Aluguel" />
          <TextField label="Valor (R$)" type="number" step="0.01" value={amount} onChange={(e) => setAmount(e.target.value)} placeholder="0,00" />
        </div>

        <TextAreaField label="Descrição (opcional)" value={description} onChange={(e) => setDescription(e.target.value)} />

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <SelectField label="Categoria" value={categoryId} onChange={(e) => setCategoryId(e.target.value)}>
            {categories.map((c) => (
              <option key={c.id} value={c.id}>{c.name}</option>
            ))}
          </SelectField>
          <SelectField label="Prioridade" value={priority} onChange={(e) => setPriority(e.target.value as Priority)}>
            <option value="alta">Alta</option>
            <option value="media">Média</option>
            <option value="baixa">Baixa</option>
          </SelectField>
        </div>

        <TextField label="Data de vencimento (opcional)" type="date" value={dueDate} onChange={(e) => setDueDate(e.target.value)} />

        <div>
          <span className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">Ícone</span>
          <div className="flex flex-wrap gap-2">
            {iconOptions.map((ic) => {
              const Icon = getIcon(ic);
              return (
                <button
                  key={ic}
                  type="button"
                  onClick={() => setIcon(ic)}
                  className={`rounded-lg border-2 p-2.5 transition-all ${
                    icon === ic
                      ? 'border-blue-500 bg-blue-50 dark:bg-blue-500/10'
                      : 'border-slate-200 hover:border-slate-300 dark:border-slate-700 dark:hover:border-slate-600'
                  }`}
                >
                  <Icon size={20} style={{ color: accentColor }} />
                </button>
              );
            })}
          </div>
        </div>

        <TextAreaField label="Observação" value={note} onChange={(e) => setNote(e.target.value)} />

        <div className="flex flex-wrap gap-6">
          <label className="flex cursor-pointer items-center gap-2">
            <input type="checkbox" checked={active} onChange={(e) => setActive(e.target.checked)} className="h-4 w-4 rounded accent-blue-600" />
            <span className="text-sm text-slate-700 dark:text-slate-300">Conta ativa</span>
          </label>
          <label className="flex cursor-pointer items-center gap-2">
            <input type="checkbox" checked={recurring} onChange={(e) => setRecurring(e.target.checked)} className="history-400 w-4 rounded accent-blue-600" />
            <span className="text-sm text-slate-700 dark:text-slate-300">Conta recorrente</span>
          </label>
        </div>

        <div className="flex justify-end gap-3 pt-2">
          <button onClick={onClose} className="rounded-lg px-4 py-2 text-sm font-medium text-slate-600 transition-colors hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800">
            Cancelar
          </button>
          <button onClick={handleSave} className="rounded-lg bg-blue-600 px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-blue-700">
            {editingBill ? 'Salvar alterações' : 'Criar conta'}
          </button>
        </div>
      </div>
    </Modal>
  );
}
