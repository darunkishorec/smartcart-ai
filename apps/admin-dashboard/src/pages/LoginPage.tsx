import { useState } from 'react';
import { motion } from 'framer-motion';
import { ShieldCheck } from 'lucide-react';
import { Button, Input } from '@smartcart/ui';
import { useAuthStore } from '../stores/auth.store';

export function LoginPage() {
  const login = useAuthStore((s) => s.login);
  const [email, setEmail] = useState('admin@smartcart.demo');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (busy) return;
    setBusy(true);
    setError(null);
    const result = await login(email, password);
    setBusy(false);
    if (!result.ok) setError(result.error ?? 'Invalid credentials.');
  };

  return (
    <div className="flex min-h-dvh items-center justify-center bg-background p-6">
      <motion.div
        initial={{ opacity: 0, y: 16 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.35, ease: 'easeOut' }}
        className="w-full max-w-sm"
      >
        <div className="mb-8 flex flex-col items-center text-center">
          <div className="mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-primary text-primary-foreground">
            <ShieldCheck className="h-7 w-7" strokeWidth={1.8} />
          </div>
          <h1 className="text-xl font-semibold tracking-tight">SmartCart AI</h1>
          <p className="mt-1 text-sm text-muted">Admin Console — store operations</p>
        </div>

        <form
          onSubmit={handleSubmit}
          className="rounded-3xl border border-border bg-surface p-6 shadow-card"
        >
          <h2 className="text-sm font-semibold">Sign in</h2>
          <p className="mb-4 mt-0.5 text-xs text-muted">
            Secured by the SmartCart backend — ADMIN or STAFF roles only.
          </p>

          <label className="mb-1.5 block text-xs font-medium text-muted">Email</label>
          <Input
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            className="mb-3"
            autoComplete="email"
            required
          />

          <label className="mb-1.5 block text-xs font-medium text-muted">Password</label>
          <Input
            type="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            className="mb-4"
            autoComplete="current-password"
            required
          />

          {error && (
            <p className="mb-3 rounded-xl bg-danger-soft px-3 py-2 text-xs font-medium text-danger">
              {error}
            </p>
          )}

          <Button type="submit" className="w-full" size="lg" disabled={busy}>
            {busy ? 'Signing in…' : 'Sign in'}
          </Button>

          <p className="mt-4 text-center text-[11px] text-muted-subtle">
            Dev seed account: admin@smartcart.demo
          </p>
        </form>
      </motion.div>
    </div>
  );
}
