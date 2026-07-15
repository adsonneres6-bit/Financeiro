import { useState } from 'react';
import { Plus, Search, Edit3, Trash2 } from 'lucide-react';
import type { Store } from '../store';
import type { Category } from '../types';
import { getIcon, iconOptions, suggestIcon } from '../icons';
import { Modal, ConfirmDialog } from './Modal';
import { TextField, ColorField } from './Fields';

export function CategoriesView({ store }: { store: Store }) {
  const { data, addCategory, updateCategory, deleteCategory } = store;
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<Category | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<Category | null>(null);
  const [search, setSearch] = useState('');
  const [name, setName] = useState('');
  const [color, setColor] = useState('#3b82f6');
  const [icon, setIcon] = useState('Package');

  let categories = data.categories;
  if (search) {
    const q = search.toLowerCase();
    categories = categories.filter((c) => c.name.toLowerCase().includes(q));
  }

  const openForm = (cat?: Category) => {
    if (cat) {
      setEditing(cat);
      setName(cat.name);
      setColor(cat.color);
      setIcon(cat.icon);
    } else {
      setEditing(null);
      setName('');
      setColor('#3b82f6');
      setIcon('Package');
    }
    setFormOpen(true);
  };

  const handleSave = () => {
    if (!name.trim()) return;
    if (editing) updateCategory(editing.id, { name: name.trim(), color, icon });
    else addCategory({ name: name.trim(), color, icon });
    setFormOpen(false);
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-2xl font-bold text-slate-900 dark:text-white">Categorias</h2>
          <p className="text-sm text-slate-500">Organize suas contas e gastos</p>
        </div>
        <button
          onClick={() => openForm()}
          className="flex items-center gap-1.5 rounded-lg bg-blue-600 px-3 py-2 text-sm font-semibold text-white transition-colors hover:bg-blue-700"
        >
          <Plus size={16} /> Nova categoria
        </button>
      </div>

      <div className="relative max-w-sm">
        <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
        <input
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Buscar categorias..."
          className="w-full rounded-lg border border-slate-300 bg-white py-2 pl-9 pr-3 text-sm text-slate-900 dark:border-slate-600 dark:bg-slate-800 dark:text-white"
        />
      </div>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {categories.map((cat) => {
          const Icon = getIcon(cat.icon);
          const billCount = data.bills.filter((b) => b.categoryId === cat.id).length;
          return (
            <div key={cat.id} className="flex items-center gap-3 rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-700 dark:bg-slate-800">
              <div className="flex h-11 w-11 items-center justify-center rounded-lg" style={{ backgroundColor: `${cat.color}15` }}>
                <Icon size={22} style={{ color: cat.color }} />
              </div>
              <div className="min-w-0 flex-1">
                <p className="font-semibold text-slate-900 dark:text-white">{cat.name}</p>
                <p className="text-xs text-slate-400">{billCount} conta(s)</p>
              </div>
              <button onClick={() => openForm(cat)} className="rounded p-1.5 text-slate-400 hover:text-blue-600">
                <Edit3 size={16} />
              </button>
              <button onClick={() => setDeleteTarget(cat)} className="rounded p-1.5 text-slate-400 hover:text-red-600">
                <Trash2 size={16} />
              </button>
            </div>
          );
        })}
      </div>

      <Modal open={formOpen} onClose={() => setFormOpen(false)} title={editing ? 'Editar categoria' : 'Nova categoria'} size="sm">
        <div className="space-y-4">
          <TextField label="Nome" value={name} onChange={(e) => {
            setName(e.target.value);
            if (!editing) setIcon(suggestIcon(e.target.value));
          }} placeholder="Ex: Mercado" />
          <ColorField label="Cor" value={color} onChange={setColor} />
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
                      icon === ic ? 'border-blue-500 bg-blue-50 dark:bg-blue-500/10' : 'border-slate-200 hover:border-slate-300 dark:border-slate-700'
                    }`}
                  >
                    <Icon size={20} style={{ color }} />
                  </button>
                );
              })}
            </div>
          </div>
          <div className="flex justify-end gap-3">
            <button onClick={() => setFormOpen(false)} className="rounded-lg px-4 py-2 text-sm font-medium text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800">Cancelar</button>
            <button onClick={handleSave} className="rounded-lg bg-blue-600 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-700">
              {editing ? 'Salvar' : 'Criar'}
            </button>
          </div>
        </div>
      </Modal>

      <ConfirmDialog
        open={!!deleteTarget}
        title="Excluir categoria"
        message={`Deseja excluir "${deleteTarget?.name}"? Contas e gastos associados não serão removidos, mas ficarão sem categoria.`}
        confirmLabel="Excluir"
        danger
        onConfirm={() => { if (deleteTarget) deleteCategory(deleteTarget.id); setDeleteTarget(null); }}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
}
