import { useState, useEffect, type DragEvent } from 'react';
import {
  Plus, GripVertical, Trash2, Edit3, Inbox, Layers, ArrowRight, Calendar,
  ChevronDown, ChevronRight,
} from 'lucide-react';
import type { Store } from '../store';
import type { Bill, Week } from '../types';
import {
  formatCurrency,
  formatDate,
  getBillsOfWeek,
  getUnplannedBills,
  sortBillsByPriority,
  computeAllWeekSummaries,
  computeMonthSummary,
  isoToDateInput,
  dateInputToISO,
} from '../utils';
import { getIcon } from '../icons';
import { priorityLabels, weekStatusLabels } from '../store';
import { BillForm } from './BillForm';
import { ConfirmDialog, Modal } from './Modal';
import { TextField } from './Fields';

interface PlanningProps {
  store: Store;
  onAddWeeks: () => void;
  focusWeekId?: string | null;
  onClearFocus?: () => void;
}

const statusColors: Record<string, string> = {
  planejada: 'bg-slate-100 text-slate-500 dark:bg-slate-700 dark:text-slate-300',
  recebida: 'bg-blue-50 text-blue-600 dark:bg-blue-500/10 dark:text-blue-400',
  parcialmente_paga: 'bg-amber-50 text-amber-600 dark:bg-amber-500/10 dark:text-amber-400',
  concluida: 'bg-emerald-50 text-emerald-600 dark:bg-emerald-500/10 dark:text-emerald-400',
};

export function Planning({ store, onAddWeeks, focusWeekId, onClearFocus }: PlanningProps) {
  const { data, moveBill, deleteBill, addBill, updateBill, deleteWeek, updateWeek } = store;
  const monthId = data.currentMonthId;
  const [draggedBillId, setDraggedBillId] = useState<string | null>(null);
  const [dragOverWeekId, setDragOverWeekId] = useState<string | null>(null);
  const [billFormOpen, setBillFormOpen] = useState(false);
  const [editingBill, setEditingBill] = useState<Bill | null>(null);
  const [deleteWeekTarget, setDeleteWeekTarget] = useState<Week | null>(null);
  const [editingWeek, setEditingWeek] = useState<Week | null>(null);
  const [moveBillTarget, setMoveBillTarget] = useState<Bill | null>(null);
  const [expandedWeeks, setExpandedWeeks] = useState<Set<string>>(new Set());

  const month = monthId ? data.months.find((m) => m.id === monthId) : null;
  const weeks = monthId ? data.weeks.filter((w) => w.monthId === monthId).sort((a, b) => a.order - b.order) : [];
  const unplanned = monthId ? getUnplannedBills(data, monthId) : [];
  const summaries = monthId ? computeAllWeekSummaries(data, monthId) : [];
  const monthSummary = monthId ? computeMonthSummary(data, monthId) : null;

  // Auto-expand focused week
  useEffect(() => {
    if (focusWeekId) {
      setExpandedWeeks((prev) => new Set(prev).add(focusWeekId));
      onClearFocus?.();
    }
  }, [focusWeekId, onClearFocus]);

  // Auto-expand active (non-completed) weeks on mount / when month changes
  useEffect(() => {
    setExpandedWeeks((prev) => {
      const next = new Set(prev);
      for (const s of summaries) {
        if (s.status !== 'concluida') {
          next.add(s.week.id);
        }
      }
      return next;
    });
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [monthId]);

  if (!monthId || !month || !monthSummary) {
    return (
      <div className="space-y-4">
        <div>
          <h2 className="text-2xl font-bold text-slate-900 dark:text-white">Planejamento</h2>
          <p className="text-sm text-slate-500">Arraste as contas ou use "Mover para" para distribuí-las</p>
        </div>
        <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-slate-300 py-16 text-center dark:border-slate-700">
          <Layers size={40} className="mb-3 text-slate-300 dark:text-slate-600" />
          <p className="text-sm font-medium text-slate-600 dark:text-slate-300">Nenhum mês selecionado</p>
          <p className="mt-1 text-xs text-slate-400">Crie um novo mês no seletor acima para começar o planejamento.</p>
        </div>
      </div>
    );
  }

  // Auto-expand the active week by default
  const toggleWeek = (weekId: string) => {
    setExpandedWeeks((prev) => {
      const next = new Set(prev);
      if (next.has(weekId)) next.delete(weekId);
      else next.add(weekId);
      return next;
    });
  };

  const handleDragStart = (e: DragEvent, billId: string) => {
    setDraggedBillId(billId);
    e.dataTransfer.effectAllowed = 'move';
  };

  const handleDragOver = (e: DragEvent, weekId: string | null) => {
    e.preventDefault();
    e.dataTransfer.dropEffect = 'move';
    setDragOverWeekId(weekId);
  };

  const handleDrop = (e: DragEvent, weekId: string | null) => {
    e.preventDefault();
    if (draggedBillId) {
      moveBill(draggedBillId, weekId);
    }
    setDraggedBillId(null);
    setDragOverWeekId(null);
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-2xl font-bold text-slate-900 dark:text-white">Planejamento</h2>
          <p className="text-sm text-slate-500">Arraste as contas ou use "Mover para" para distribuí-las</p>
        </div>
        <div className="flex gap-2">
          <button
            onClick={() => { setEditingBill(null); setBillFormOpen(true); }}
            className="flex items-center gap-1.5 rounded-lg bg-blue-600 px-3 py-2 text-sm font-semibold text-white transition-colors hover:bg-blue-700"
          >
            <Plus size={16} /> Nova conta
          </button>
          <button
            onClick={onAddWeeks}
            className="flex items-center gap-1.5 rounded-lg border border-slate-300 px-3 py-2 text-sm font-semibold text-slate-700 transition-colors hover:bg-slate-100 dark:border-slate-600 dark:text-slate-300 dark:hover:bg-slate-800"
          >
            <Plus size={16} /> Semanas
          </button>
        </div>
      </div>

      {weeks.length === 0 && (
        <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-slate-300 py-16 text-center dark:border-slate-700">
          <Layers size={40} className="mb-3 text-slate-300 dark:text-slate-600" />
          <p className="text-sm text-slate-500">Nenhuma semana criada ainda.</p>
          <button onClick={onAddWeeks} className="mt-4 rounded-lg bg-blue-600 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-700">
            Criar semanas
          </button>
        </div>
      )}

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2 xl:grid-cols-3">
        {/* Unplanned bills column */}
        <div
          onDragOver={(e) => handleDragOver(e, null)}
          onDrop={(e) => handleDrop(e, null)}
          className={`rounded-xl border-2 border-dashed p-3 transition-colors ${
            dragOverWeekId === null && draggedBillId
              ? 'border-blue-400 bg-blue-50 dark:bg-blue-500/10'
              : 'border-slate-200 dark:border-slate-700'
          }`}
        >
          <div className="mb-3 flex items-center gap-2">
            <Inbox size={18} className="text-slate-400" />
            <h3 className="text-sm font-semibold text-slate-700 dark:text-slate-300">
              Contas Pendentes de Planejamento
            </h3>
            <span className="ml-auto rounded-full bg-slate-100 px-2 py-0.5 text-xs font-medium text-slate-600 dark:bg-slate-700 dark:text-slate-300">
              {unplanned.length}
            </span>
          </div>
          <div className="space-y-2">
            {unplanned.length === 0 ? (
              <p className="py-4 text-center text-xs text-slate-400">Todas as contas foram planejadas.</p>
            ) : (
              sortBillsByPriority(unplanned).map((bill) => (
                <BillCard
                  key={bill.id}
                  bill={bill}
                  categories={data.categories}
                  onDragStart={(e) => handleDragStart(e, bill.id)}
                  onEdit={() => { setEditingBill(bill); setBillFormOpen(true); }}
                  onDelete={() => deleteBill(bill.id)}
                  onMove={() => setMoveBillTarget(bill)}
                  isDragging={draggedBillId === bill.id}
                />
              ))
            )}
          </div>
        </div>

        {/* Week columns */}
        {weeks.map((week) => {
          const summary = summaries.find((s) => s.week.id === week.id);
          const weekBills = sortBillsByPriority(getBillsOfWeek(data, week.id));
          const isExpanded = expandedWeeks.has(week.id);

          return (
            <div
              key={week.id}
              onDragOver={(e) => handleDragOver(e, week.id)}
              onDrop={(e) => handleDrop(e, week.id)}
              className={`rounded-xl border-2 p-3 transition-colors ${
                dragOverWeekId === week.id && draggedBillId
                  ? 'border-blue-400 bg-blue-50 dark:bg-blue-500/10'
                  : summary?.status === 'concluida'
                  ? 'border-emerald-200 bg-emerald-50/30 dark:border-emerald-500/30 dark:bg-emerald-500/5'
                  : 'border-slate-200 bg-white dark:border-slate-700 dark:bg-slate-800'
              }`}
            >
              <div className="mb-2">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <button
                      onClick={() => toggleWeek(week.id)}
                      className="flex items-center gap-1 text-sm font-semibold text-slate-700 dark:text-slate-300"
                    >
                      {isExpanded ? <ChevronDown size={16} /> : <ChevronRight size={16} />}
                      {week.name}
                    </button>
                    {summary && (
                      <span className={`rounded-full px-2 py-0.5 text-xs font-medium ${statusColors[summary.status]}`}>
                        {weekStatusLabels[summary.status]}
                      </span>
                    )}
                  </div>
                  <div className="flex items-center gap-1">
                    <button
                      onClick={() => setEditingWeek(week)}
                      className="rounded p-1 text-slate-400 transition-colors hover:text-blue-600"
                      title="Editar semana"
                    >
                      <Edit3 size={14} />
                    </button>
                    <button
                      onClick={() => setDeleteWeekTarget(week)}
                      className="rounded p-1 text-slate-400 transition-colors hover:bg-red-50 hover:text-red-600 dark:hover:bg-red-500/10"
                    >
                      <Trash2 size={14} />
                    </button>
                  </div>
                </div>
                {/* Week dates */}
                <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-0.5 text-xs text-slate-400">
                  {week.startDate && (
                    <span className="flex items-center gap-0.5">
                      <Calendar size={11} /> {formatDate(week.startDate)}
                    </span>
                  )}
                  {week.endDate && (
                    <span>→ {formatDate(week.endDate)}</span>
                  )}
                  {week.expectedReceiptDate && (
                    <span className="text-blue-500"> Recebimento: {formatDate(week.expectedReceiptDate)}</span>
                  )}
                </div>
              </div>

              {isExpanded && (<>
              <div className="space-y-2 min-h-[60px]">
                {weekBills.length === 0 ? (
                  <p className="py-4 text-center text-xs text-slate-400">Solte contas aqui</p>
                ) : (
                  weekBills.map((bill) => (
                    <BillCard
                      key={bill.id}
                      bill={bill}
                      categories={data.categories}
                      onDragStart={(e) => handleDragStart(e, bill.id)}
                      onEdit={() => { setEditingBill(bill); setBillFormOpen(true); }}
                      onDelete={() => deleteBill(bill.id)}
                      onMove={() => setMoveBillTarget(bill)}
                      isDragging={draggedBillId === bill.id}
                    />
                  ))
                )}
              </div>

              {summary && (
                <div className="mt-3 space-y-1 border-t border-slate-100 pt-2 dark:border-slate-700">
                  <div className="flex items-center justify-between text-xs">
                    <span className="text-slate-400">
                      {summary.paidCount}/{summary.billsCount} pagas
                    </span>
                    <span className="font-bold text-slate-900 dark:text-white">
                      {formatCurrency(summary.totalBills)}
                    </span>
                  </div>
                  {summary.isReceived && (
                    <div className="flex items-center justify-between text-xs">
                      <span className="text-slate-400">Recebido</span>
                      <span className="font-semibold text-emerald-600 dark:text-emerald-400">{formatCurrency(summary.totalReceived)}</span>
                    </div>
                  )}
                  {!summary.isReceived && summary.neededToRaise > 0 && (
                    <div className="flex items-center justify-between text-xs">
                      <span className="text-slate-400">Necessário arrecadar</span>
                      <span className="font-semibold text-amber-600 dark:text-amber-400">{formatCurrency(summary.neededToRaise)}</span>
                    </div>
                  )}
                  <div className="flex items-center justify-between text-xs">
                    <span className="text-slate-400">Saldo disponível</span>
                    <span className={`font-semibold ${monthSummary.accumulatedBalance >= 0 ? 'text-teal-600 dark:text-teal-400' : 'text-red-600 dark:text-red-400'}`}>
                      {formatCurrency(monthSummary.accumulatedBalance < 0 ? 0 : monthSummary.accumulatedBalance)}
                    </span>
                  </div>
                </div>
              )}
              </>
              )}
            </div>
          );
        })}
      </div>

      <BillForm
        open={billFormOpen}
        onClose={() => setBillFormOpen(false)}
        categories={data.categories}
        monthId={monthId}
        editingBill={editingBill}
        onSave={(billData) => {
          if (editingBill) {
            updateBill(editingBill.id, billData);
          } else {
            addBill(billData);
          }
        }}
      />

      <WeekEditModal
        week={editingWeek}
        onClose={() => setEditingWeek(null)}
        onSave={(patch) => {
          if (editingWeek) updateWeek(editingWeek.id, patch);
          setEditingWeek(null);
        }}
      />

      <MoveBillModal
        bill={moveBillTarget}
        weeks={weeks}
        onClose={() => setMoveBillTarget(null)}
        onTransfer={(weekId) => {
          if (moveBillTarget) moveBill(moveBillTarget.id, weekId);
          setMoveBillTarget(null);
        }}
      />

      {/* Insufficient balance modal removed - payments happen in the Contas screen */}

      <ConfirmDialog
        open={!!deleteWeekTarget}
        title="Excluir semana"
        message={`Deseja excluir ${deleteWeekTarget?.name}? As contas voltarão para "Contas Pendentes de Planejamento".`}
        confirmLabel="Excluir"
        danger
        onConfirm={() => { if (deleteWeekTarget) deleteWeek(deleteWeekTarget.id); setDeleteWeekTarget(null); }}
        onCancel={() => setDeleteWeekTarget(null)}
      />
    </div>
  );
}

function BillCard({
  bill, categories, onDragStart, onEdit, onDelete, onMove, isDragging,
}: {
  bill: Bill;
  categories: { id: string; name: string; color: string }[];
  onDragStart: (e: DragEvent) => void;
  onEdit: () => void;
  onDelete: () => void;
  onMove: () => void;
  isDragging: boolean;
}) {
  const cat = categories.find((c) => c.id === bill.categoryId);
  const Icon = getIcon(bill.icon);
  const accentColor = cat?.color ?? '#3b82f6';
  return (
    <div
      draggable
      onDragStart={onDragStart}
      className={`group cursor-grab rounded-lg border p-2.5 transition-all active:cursor-grabbing ${
        isDragging ? 'opacity-40' : ''
      } ${
        bill.paid
          ? 'border-emerald-200 bg-emerald-50/50 dark:border-emerald-500/30 dark:bg-emerald-500/5'
          : 'border-slate-200 bg-white dark:border-slate-700 dark:bg-slate-800'
      } hover:shadow-sm`}
    >
      <div className="flex items-center gap-1.5 sm:gap-2">
        <GripVertical size={14} className="hidden flex-shrink-0 text-slate-300 dark:text-slate-600 sm:block" />
        <div className="flex h-7 w-7 flex-shrink-0 items-center justify-center rounded" style={{ backgroundColor: `${accentColor}15` }}>
          <Icon size={15} style={{ color: accentColor }} />
        </div>
        <div className="min-w-0 flex-1">
          <p className={`truncate text-sm font-medium ${bill.paid ? 'text-slate-400 line-through dark:text-slate-500' : 'text-slate-900 dark:text-white'}`}>
            {bill.name}
          </p>
          <div className="flex flex-wrap items-center gap-1 text-xs text-slate-400">
            <span className="truncate">{cat?.name ?? '—'}</span>
            <span className={bill.priority === 'alta' ? 'text-red-500' : bill.priority === 'media' ? 'text-amber-500' : ''}>
              · {priorityLabels[bill.priority]}
            </span>
            {bill.recurring && <span className="text-blue-500">· Recorrente</span>}
          </div>
        </div>
        <span className="flex-shrink-0 text-sm font-semibold text-slate-900 dark:text-white">{formatCurrency(bill.amount)}</span>
        <div className="flex flex-shrink-0 gap-0.5">
          <button onClick={onMove} className="rounded p-1 text-slate-400 hover:text-blue-600" title="Mover para...">
            <ArrowRight size={14} />
          </button>
          <button onClick={onEdit} className="rounded p-1 text-slate-400 hover:text-blue-600">
            <Edit3 size={14} />
          </button>
          <button onClick={onDelete} className="rounded p-1 text-slate-400 hover:text-red-600">
            <Trash2 size={14} />
          </button>
        </div>
      </div>
    </div>
  );
}

function WeekEditModal({
  week, onClose, onSave,
}: {
  week: Week | null;
  onClose: () => void;
  onSave: (patch: Partial<Week>) => void;
}) {
  const [name, setName] = useState('');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [expectedReceiptDate, setExpectedReceiptDate] = useState('');

  useEffect(() => {
    if (week) {
      setName(week.name);
      setStartDate(week.startDate ? isoToDateInput(week.startDate) : '');
      setEndDate(week.endDate ? isoToDateInput(week.endDate) : '');
      setExpectedReceiptDate(week.expectedReceiptDate ? isoToDateInput(week.expectedReceiptDate) : '');
    }
  }, [week]);

  if (!week) return null;

  return (
    <Modal open={!!week} onClose={onClose} title="Editar semana" size="md">
      <div className="space-y-4">
        <TextField label="Nome" value={name} onChange={(e) => setName(e.target.value)} />
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          <TextField label="Início" type="date" value={startDate} onChange={(e) => setStartDate(e.target.value)} />
          <TextField label="Fim" type="date" value={endDate} onChange={(e) => setEndDate(e.target.value)} />
          <TextField label="Recebimento previsto" type="date" value={expectedReceiptDate} onChange={(e) => setExpectedReceiptDate(e.target.value)} />
        </div>
        <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end sm:gap-3">
          <button onClick={onClose} className="rounded-lg px-4 py-2 text-sm font-medium text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800">Cancelar</button>
          <button
            onClick={() => onSave({ name, startDate: startDate ? dateInputToISO(startDate) : undefined, endDate: endDate ? dateInputToISO(endDate) : undefined, expectedReceiptDate: expectedReceiptDate ? dateInputToISO(expectedReceiptDate) : undefined })}
            className="rounded-lg bg-blue-600 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-700"
          >
            Salvar
          </button>
        </div>
      </div>
    </Modal>
  );
}

function MoveBillModal({
  bill, weeks, onClose, onTransfer,
}: {
  bill: Bill | null;
  weeks: { id: string; name: string }[];
  onClose: () => void;
  onTransfer: (weekId: string | null) => void;
}) {
  if (!bill) return null;
  return (
    <Modal open={!!bill} onClose={onClose} title="Mover conta" size="sm">
      <p className="mb-4 text-sm text-slate-600 dark:text-slate-300">
        <strong>{bill.name}</strong> — {formatCurrency(bill.amount)}
      </p>
      <div className="space-y-2">
        <button
          onClick={() => onTransfer(null)}
          className="flex w-full items-center gap-2 rounded-lg border border-slate-200 px-3 py-2.5 text-left text-sm font-medium text-slate-700 transition-colors hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
        >
          <Inbox size={16} className="text-slate-400" />
          Voltar para Contas Pendentes
        </button>
        {weeks.map((w) => (
          <button
            key={w.id}
            onClick={() => onTransfer(w.id)}
            className="flex w-full items-center gap-2 rounded-lg border border-slate-200 px-3 py-2.5 text-left text-sm font-medium text-slate-700 transition-colors hover:bg-blue-50 hover:text-blue-600 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-blue-500/10"
          >
            <ArrowRight size={16} className="text-slate-400" />
            {w.name}
          </button>
        ))}
      </div>
    </Modal>
  );
}



