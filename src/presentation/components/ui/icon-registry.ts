import {
  Briefcase,
  Bus,
  Cake,
  CircleEllipsis,
  Gift,
  Home,
  Megaphone,
  Package,
  PiggyBank,
  Pill,
  ShoppingCart,
  Sparkles,
  Ticket,
  Truck,
  Utensils,
  Wallet,
  Wheat,
  Zap,
  type LucideIcon,
} from 'lucide-react';

export interface IconOption {
  id: string;
  label: string;
  icon: LucideIcon;
}

export const ICON_OPTIONS: IconOption[] = [
  { id: 'wallet', label: 'Billetera', icon: Wallet },
  { id: 'briefcase', label: 'Maletín', icon: Briefcase },
  { id: 'gift', label: 'Regalo', icon: Gift },
  { id: 'utensils', label: 'Restaurante', icon: Utensils },
  { id: 'pill', label: 'Medicamentos', icon: Pill },
  { id: 'ticket', label: 'Recreación', icon: Ticket },
  { id: 'shopping-cart', label: 'Mercado', icon: ShoppingCart },
  { id: 'bus', label: 'Transporte', icon: Bus },
  { id: 'zap', label: 'Servicios', icon: Zap },
  { id: 'wheat', label: 'Insumos', icon: Wheat },
  { id: 'package', label: 'Empaques', icon: Package },
  { id: 'truck', label: 'Envíos', icon: Truck },
  { id: 'megaphone', label: 'Marketing', icon: Megaphone },
  { id: 'home', label: 'Hogar', icon: Home },
  { id: 'piggy-bank', label: 'Ahorro', icon: PiggyBank },
  { id: 'cake', label: 'Celebración', icon: Cake },
  { id: 'sparkles', label: 'Especial', icon: Sparkles },
  { id: 'circle-ellipsis', label: 'Otros', icon: CircleEllipsis },
];

const ICON_MAP: Record<string, LucideIcon> = Object.fromEntries(
  ICON_OPTIONS.map((item) => [item.id, item.icon]),
);

export function getIcon(name: string): LucideIcon {
  return ICON_MAP[name] ?? CircleEllipsis;
}
