import { Minus, Plus } from 'lucide-react';
import { Button } from '@smartcart/ui';
import { cn } from '@smartcart/ui';

interface QuantityStepperProps {
  value: number;
  onChange: (next: number) => void;
  min?: number;
  max?: number;
  size?: 'sm' | 'md';
  className?: string;
}

/** Touch-friendly quantity control (44px targets). */
export function QuantityStepper({
  value,
  onChange,
  min = 1,
  max = 99,
  size = 'md',
  className,
}: QuantityStepperProps) {
  const btn = size === 'sm' ? 'h-8 w-8' : 'h-11 w-11';
  const text = size === 'sm' ? 'text-sm' : 'text-base';

  return (
    <div
      className={cn(
        'inline-flex items-center gap-1 rounded-xl border border-border bg-surface',
        className,
      )}
    >
      <Button
        variant="ghost"
        size="icon"
        className={cn(btn, 'rounded-lg')}
        onClick={() => onChange(Math.max(min, value - 1))}
        disabled={value <= min}
        aria-label="Decrease quantity"
      >
        <Minus className="h-4 w-4" />
      </Button>
      <span className={cn('min-w-8 text-center font-semibold tabular-nums', text)}>
        {value}
      </span>
      <Button
        variant="ghost"
        size="icon"
        className={cn(btn, 'rounded-lg')}
        onClick={() => onChange(Math.min(max, value + 1))}
        disabled={value >= max}
        aria-label="Increase quantity"
      >
        <Plus className="h-4 w-4" />
      </Button>
    </div>
  );
}
