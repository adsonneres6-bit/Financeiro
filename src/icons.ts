import {
  Home, Car, CreditCard, Gamepad2, HeartPulse, ShoppingCart, Package,
  type LucideIcon,
} from 'lucide-react';

const iconMap: Record<string, LucideIcon> = {
  Home, Car, CreditCard, Gamepad2, HeartPulse, ShoppingCart, Package,
};

export function getIcon(name: string): LucideIcon {
  return iconMap[name] ?? Package;
}
