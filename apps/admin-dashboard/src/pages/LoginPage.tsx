import { useState } from 'react';
import { motion } from 'framer-motion';
import { ShieldCheck } from 'lucide-react';
import { Button, Input } from '@smartcart/ui';
import { useAuthStore, DEMO_PASSWORD } from '../stores/auth.store';
import { MOCK_USERS } from '@smartcart/mock-data/admin';

export function LoginPage() {
  const login = useAuthStore((s) => s.login);
  const [email, setEmail] = useState('admin@smartcart.demo');
  const [password, setPassword] = useState(DEMO_PASSWORD);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    // Simulated auth round-trip.
    setTimeout(() => {
      if (login(email, password)) {
        setBusy(false);
      } else {
        setError('Invalid credentials. Use a demo account below.');
        setBusy(false);
      }
    }, 400);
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
            Demo mode — credentials are simulated until backend auth ships.
          </p>

          <label className="mb-1.5 block text-xs font-medium text-muted">Email</label>
          <Input
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            className="mb-3"
            autoComplete="email"
          />

          <label className="mb-1.5 block text-xs font-medium text-muted">Password</label>
          <Input
            type="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            className="mb-4"
            autoComplete="current-password"
          />

          {error && (
            <p className="mb-3 rounded-xl bg-danger-soft px-3 py-2 text-xs font-medium text-danger">
              {error}
            </p>
          )}

          <Button type="submit" className="w-full" size="lg" disabled={busy}>
            {busy ? 'Signing in…' : 'Sign in'}
          </Button>

          <div className="mt-5 rounded-xl bg-muted-surface p-3">
            <p className="mb-1.5 text-[11px] font-semibold uppercase tracking-wide text-muted">
              Demo accounts
            </p>
            <ul className="space-y-1 text-[11px] text-muted">
              {MOCK_USERS.map((u) => (
                <li key={u.id} className="flex justify-between gap-2">
                  <span className="truncate">{u.email}</span>
                  <span className="shrink-0 font-medium text-foreground">
                    {u.role.replace('_', ' ')}
                  </span>
                </li>
              ))}
              <li className="pt-1 text-center text-muted-subtle">password: {DEMO_PASSWORD}</li>
            </ul>
          </div>
        </form>
      </motion.div>
    </div>
  );
}
