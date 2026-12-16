import type { LucideIcon } from 'lucide-react';
import type { ReactNode } from 'react';

interface PagePlaceholderProps {
  icon: LucideIcon;
  title: string;
  description: string;
  children?: ReactNode;
}

/**
 * Honest empty-state screen for modules scheduled in later phases.
 * No fake functionality — just navigation context and a clear description.
 */
export function PagePlaceholder({
  icon: Icon,
  title,
  description,
  children,
}: PagePlaceholderProps) {
  return (
    <div className="flex min-h-[60vh] flex-col items-center justify-center gap-5 text-center">
      <div className="flex h-20 w-20 items-center justify-center rounded-3xl bg-primary-soft">
        <Icon className="h-9 w-9 text-primary" strokeWidth={1.5} />
      </div>
      <div className="max-w-md">
        <h1 className="text-2xl font-semibold tracking-tight">{title}</h1>
        <p className="mt-2 text-sm leading-relaxed text-muted">{description}</p>
      </div>
      {children}
    </div>
  );
}
