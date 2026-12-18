import {
  LayoutDashboard,
  Map,
  Package,
  QrCode,
  ReceiptText,
  Settings,
  ShoppingBasket,
  Sparkles,
  ArrowUpCircle,
  Tags,
  Users,
  Warehouse,
  type LucideIcon,
} from 'lucide-react';

export interface NavItem {
  to: string;
  label: string;
  icon: LucideIcon;
  end?: boolean;
}

export interface NavGroup {
  label: string;
  items: NavItem[];
}

export const NAV_GROUPS: NavGroup[] = [
  {
    label: 'Overview',
    items: [
      { to: '/', label: 'Dashboard', icon: LayoutDashboard, end: true },
      { to: '/insights', label: 'AI Insights', icon: Sparkles },
    ],
  },
  {
    label: 'Catalog',
    items: [
      { to: '/products', label: 'Products', icon: Package },
      { to: '/categories', label: 'Categories', icon: Tags },
      { to: '/inventory', label: 'Inventory', icon: Warehouse },
    ],
  },
  {
    label: 'Operations',
    items: [
      { to: '/orders', label: 'Orders', icon: ReceiptText },
      { to: '/customers', label: 'Customers', icon: Users },
      { to: '/trolleys', label: 'Trolleys', icon: ShoppingBasket },
      { to: '/updates', label: 'Software Updates', icon: ArrowUpCircle },
      { to: '/verify', label: 'Exit Verify', icon: QrCode },
    ],
  },
  {
    label: 'Store',
    items: [
      { to: '/layouts', label: 'Layouts', icon: Map },
      { to: '/settings', label: 'Settings', icon: Settings },
    ],
  },
];
