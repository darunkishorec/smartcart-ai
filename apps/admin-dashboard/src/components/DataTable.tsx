import type { ReactNode } from 'react';
import { Card } from '@smartcart/ui';
import { cn } from '@smartcart/ui';

/**
 * Minimal typed table wrapper — semantic table with token styling.
 * For admin datasets (tens–hundreds of rows) this is sufficient;
 * virtualized grids only if profiling demands it (Phase 09).
 */
export function DataTable({
  head,
  children,
  className,
}: {
  head: ReactNode[];
  children: ReactNode;
  className?: string;
}) {
  return (
    <Card className={cn('overflow-hidden', className)}>
      <div className="scrollbar-thin overflow-x-auto">
        <table className="w-full min-w-[640px] text-sm">
          <thead>
            <tr className="border-b border-border bg-muted-surface/60 text-left">
              {head.map((h, i) => (
                <th
                  key={i}
                  className="px-4 py-3 text-xs font-semibold uppercase tracking-wide text-muted"
                >
                  {h}
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-border">{children}</tbody>
        </table>
      </div>
    </Card>
  );
}

export function Td({ children, className }: { children: ReactNode; className?: string }) {
  return <td className={cn('px-4 py-3 align-middle', className)}>{children}</td>;
}
