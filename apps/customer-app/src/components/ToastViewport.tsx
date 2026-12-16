import { AnimatePresence, motion } from 'framer-motion';
import { AlertTriangle, CheckCircle2, Info, X, XCircle } from 'lucide-react';
import { useToastStore, type ToastKind } from '../stores/toast.store';
import { cn } from '@smartcart/ui';

const KIND_STYLES: Record<ToastKind, { icon: typeof Info; classes: string }> = {
  success: { icon: CheckCircle2, classes: 'border-success/30 text-success' },
  error: { icon: XCircle, classes: 'border-danger/30 text-danger' },
  warning: { icon: AlertTriangle, classes: 'border-warning/40 text-warning' },
  info: { icon: Info, classes: 'border-info/30 text-info' },
};

/** Global toast viewport — bottom center, clears the bottom nav. */
export function ToastViewport() {
  const toasts = useToastStore((s) => s.toasts);
  const dismiss = useToastStore((s) => s.dismiss);

  return (
    <div className="pointer-events-none fixed inset-x-0 bottom-20 z-[60] flex flex-col items-center gap-2 px-4 lg:bottom-6">
      <AnimatePresence>
        {toasts.map((toast) => {
          const { icon: Icon, classes } = KIND_STYLES[toast.kind];
          return (
            <motion.div
              key={toast.id}
              layout
              initial={{ opacity: 0, y: 16, scale: 0.97 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 8, scale: 0.97 }}
              transition={{ duration: 0.2, ease: 'easeOut' }}
              className={cn(
                'pointer-events-auto flex w-full max-w-sm items-start gap-3 rounded-2xl border bg-surface px-4 py-3 shadow-overlay',
                classes,
              )}
            >
              <Icon className="mt-0.5 h-5 w-5 shrink-0" strokeWidth={1.8} />
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-medium text-foreground">{toast.title}</p>
                {toast.description && (
                  <p className="truncate text-xs text-muted">{toast.description}</p>
                )}
              </div>
              <button
                onClick={() => dismiss(toast.id)}
                className="rounded-lg p-1 text-muted hover:bg-muted-surface"
                aria-label="Dismiss"
              >
                <X className="h-4 w-4" />
              </button>
            </motion.div>
          );
        })}
      </AnimatePresence>
    </div>
  );
}
