import {
  Home, Car, CreditCard, Gamepad2, HeartPulse, ShoppingCart, Package,
  Zap, Droplet, Bike, Wifi, Smartphone, Pill, GraduationCap, UtensilsCrossed,
  Fuel, Building2, type LucideIcon,
} from 'lucide-react';

const iconMap: Record<string, LucideIcon> = {
  Home, Car, CreditCard, Gamepad2, HeartPulse, ShoppingCart, Package,
  Zap, Droplet, Bike, Wifi, Smartphone, Pill, GraduationCap, UtensilsCrossed,
  Fuel, Building2,
};

export function getIcon(name: string): LucideIcon {
  return iconMap[name] ?? Package;
}

export const iconOptions = [
  'Home', 'Car', 'CreditCard', 'Gamepad2', 'HeartPulse', 'ShoppingCart', 'Package',
  'Zap', 'Droplet', 'Bike', 'Wifi', 'Smartphone', 'Pill', 'GraduationCap',
  'UtensilsCrossed', 'Fuel', 'Building2',
];

const iconAliases: Record<string, string> = {
  aluguel: 'Home',
  casa: 'Home',
  apartamento: 'Home',
  energia: 'Zap',
  luz: 'Zap',
  eletricidade: 'Zap',
  agua: 'Droplet',
  mercado: 'ShoppingCart',
  supermercado: 'ShoppingCart',
  compras: 'ShoppingCart',
  cartao: 'CreditCard',
  cartão: 'CreditCard',
  moto: 'Bike',
  carro: 'Car',
  automovel: 'Car',
  automóvel: 'Car',
  internet: 'Wifi',
  wifi: 'Wifi',
  telefone: 'Smartphone',
  celular: 'Smartphone',
  farmacia: 'Pill',
  farmácia: 'Pill',
  saude: 'HeartPulse',
  saúde: 'HeartPulse',
  escola: 'GraduationCap',
  educacao: 'GraduationCap',
  educação: 'GraduationCap',
  lazer: 'Gamepad2',
  restaurante: 'UtensilsCrossed',
  combustivel: 'Fuel',
  combustível: 'Fuel',
  gasolina: 'Fuel',
  banco: 'Building2',
};

export function suggestIcon(name: string): string {
  const normalized = name.trim().toLowerCase();
  if (iconAliases[normalized]) return iconAliases[normalized];
  for (const [key, icon] of Object.entries(iconAliases)) {
    if (normalized.includes(key) || key.includes(normalized)) return icon;
  }
  return 'Package';
}
