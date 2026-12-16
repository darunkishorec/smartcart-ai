import { Badge } from '@smartcart/ui';
import { cn } from '@smartcart/ui';

type Tone = 'success' | 'warning' | 'danger' | 'info' | 'secondary';

const TONE_MAP: Record<string, Tone> = {
  paid: 'success',
  verified_exit: 'info',
  pending: 'warning',
  payment_failed: 'danger',
  voided: 'secondary',
  active: 'success',
  idle: 'secondary',
  charging: 'info',
  maintenance: 'warning',
  in_stock: 'success',
  low_stock: 'warning',
  out_of_stock: 'danger',
  draft: 'secondary',
  published: 'success',
  super_admin: 'info',
  store_manager: 'success',
  staff: 'secondary',
  viewer: 'secondary',
};

export function StatusBadge({ status, label }: { status: string; label?: string }) {
  const tone = TONE_MAP[status] ?? 'secondary';
  return (
    <Badge variant={tone} className={cn('gap-1.5')}>
      <span className="h-1.5 w-1.5 rounded-full bg-current" />
      {label ?? status.replace(/_/g, ' ')}
    </Badge>
  );
}
