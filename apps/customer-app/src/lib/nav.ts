import {
  Home,
  LayoutGrid,
  Map,
  Navigation,
  ScanLine,
  type LucideIcon,
} from 'lucide-react';

export interface NavItem {
  to: string;
  label: string;
  icon: LucideIcon;
  /** Short description used on the home quick-actions. */
  description: string;
}

export const NAV_ITEMS: NavItem[] = [
  {
    to: '/',
    label: 'Home',
    icon: Home,
    description: 'Welcome and quick actions',
  },
  {
    to: '/shop',
    label: 'Shop',
    icon: LayoutGrid,
    description: 'Browse the product catalog',
  },
  {
    to: '/scan',
    label: 'Scan',
    icon: ScanLine,
    description: 'Scan barcodes with your trolley camera',
  },
  {
    to: '/map',
    label: 'Store Map',
    icon: Map,
    description: 'Find products on the 3D store map',
  },
  {
    to: '/navigate',
    label: 'Navigate',
    icon: Navigation,
    description: 'Guided trolley navigation to any product',
  },
];
