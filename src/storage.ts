import type { Category, Priority } from './types';

export const defaultCategories: Category[] = [
  { id: 'cat-casa', name: 'Casa', color: '#3b82f6', icon: 'Home', createdAt: '' },
  { id: 'cat-veiculo', name: 'Veículo', color: '#10b981', icon: 'Car', createdAt: '' },
  { id: 'cat-cartoes', name: 'Cartões', color: '#8b5cf6', icon: 'CreditCard', createdAt: '' },
  { id: 'cat-lazer', name: 'Lazer', color: '#f59e0b', icon: 'Gamepad2', createdAt: '' },
  { id: 'cat-saude', name: 'Saúde', color: '#ef4444', icon: 'HeartPulse', createdAt: '' },
  { id: 'cat-mercado', name: 'Mercado', color: '#14b8a6', icon: 'ShoppingCart', createdAt: '' },
  { id: 'cat-outros', name: 'Outros', color: '#64748b', icon: 'Package', createdAt: '' },
];

export const priorityOrder: Record<Priority, number> = {
  alta: 0,
  media: 1,
  baixa: 2,
};

export function uid(prefix = 'id'): string {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
}
