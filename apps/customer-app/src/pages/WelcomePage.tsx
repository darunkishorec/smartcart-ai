import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import {
  BadgeCheck,
  Loader2,
  ScanBarcode,
  ShoppingCart,
  Store,
  User,
} from 'lucide-react';
import { Button, Input } from '@smartcart/ui';
import { STORE_INFO } from '../lib/constants';
import { validateMobile, validateName } from '../lib/validation';
import { startShopping } from '../services/onboarding.service';
import { useCustomerStore } from '../stores/customer.store';
import { useToastStore } from '../stores/toast.store';

/**
 * Welcome + customer onboarding gate — shown until a shopping session
 * exists. Collects name and mobile (prototype identification, NOT
 * production auth — no OTP/verification) and bootstraps the session.
 */
export function WelcomePage() {
  const navigate = useNavigate();
  const pushToast = useToastStore((s) => s.push);
  const existing = useCustomerStore((s) => s.customer);

  const [name, setName] = useState(existing?.name ?? '');
  const [mobile, setMobile] = useState(existing?.mobile ?? '');
  const [trolleyId, setTrolleyId] = useState(
    () => import.meta.env.VITE_TROLLEY_ID ?? 'A-102',
  );
  const [errors, setErrors] = useState<{ name?: string; mobile?: string }>({});
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submitting) return;

    const n = validateName(name);
    const m = validateMobile(mobile);
    setErrors({ name: n.ok ? undefined : n.error, mobile: m.ok ? undefined : m.error });
    if (!n.ok || !m.ok || !n.value || !m.value) return;

    setSubmitting(true);
    try {
      const { mode } = await startShopping({
        name: n.value,
        mobile: m.value,
        trolleyId,
      });
      pushToast({
        kind: 'success',
        title: `Welcome, ${n.value.split(' ')[0]}!`,
        description:
          mode === 'live'
            ? 'Your shopping session is live — happy shopping!'
            : 'Session started in offline mode — catalog works locally.',
      });
      navigate('/shop', { replace: true });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="flex min-h-dvh bg-background">
      {/* Brand panel — desktop */}
      <div className="relative hidden w-[42%] flex-col justify-between overflow-hidden bg-primary p-12 text-primary-foreground lg:flex">
        {/* decorative rings */}
        <div className="pointer-events-none absolute -right-32 -top-32 h-96 w-96 rounded-full border-[40px] border-white/10" />
        <div className="pointer-events-none absolute -bottom-40 -left-24 h-[28rem] w-[28rem] rounded-full border-[48px] border-white/[0.07]" />

        <div className="flex items-center gap-3">
          <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-white/15 backdrop-blur">
            <ShoppingCart className="h-6 w-6" strokeWidth={1.8} />
          </div>
          <div className="leading-tight">
            <p className="text-lg font-semibold tracking-tight">SmartCart AI</p>
            <p className="text-xs text-primary-foreground/70">Cashierless shopping</p>
          </div>
        </div>

        <div className="relative">
          <motion.h2
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.4, delay: 0.1 }}
            className="max-w-md text-4xl font-semibold leading-tight tracking-tight"
          >
            Scan. Shop. Walk out.
            <span className="mt-2 block text-lg font-normal text-primary-foreground/75">
              No queues. No cashier. Just grab and go.
            </span>
          </motion.h2>

          <motion.ul
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.4, delay: 0.25 }}
            className="mt-10 space-y-4"
          >
            {[
              { icon: ScanBarcode, text: 'Scan real product barcodes with your trolley camera' },
              { icon: Store, text: 'Navigate the store map to find every item' },
              { icon: BadgeCheck, text: 'Check out digitally with a QR exit pass' },
            ].map(({ icon: Icon, text }) => (
              <li key={text} className="flex items-center gap-3 text-sm text-primary-foreground/85">
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-white/15">
                  <Icon className="h-[18px] w-[18px]" strokeWidth={1.8} />
                </span>
                {text}
              </li>
            ))}
          </motion.ul>
        </div>

        <p className="relative text-xs text-primary-foreground/60">
          {STORE_INFO.name} · {STORE_INFO.branch}
        </p>
      </div>

      {/* Form panel */}
      <div className="flex flex-1 items-center justify-center p-6">
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.35, ease: 'easeOut' }}
          className="w-full max-w-md"
        >
          {/* Mobile brand */}
          <div className="mb-8 flex flex-col items-center text-center lg:hidden">
            <div className="mb-4 flex h-16 w-16 items-center justify-center rounded-2xl bg-primary text-primary-foreground shadow-raised">
              <ShoppingCart className="h-8 w-8" strokeWidth={1.8} />
            </div>
            <h1 className="text-2xl font-semibold tracking-tight">SmartCart AI</h1>
            <p className="mt-1 text-sm text-muted">{STORE_INFO.name}</p>
          </div>

          <div className="rounded-3xl border border-border bg-surface p-6 shadow-card sm:p-8">
            <div className="mb-6">
              <h1 className="text-xl font-semibold tracking-tight">Welcome to SmartCart</h1>
              <p className="mt-1 text-sm leading-relaxed text-muted">
                Tell us who you are to start your shopping session. Your details
                stay on this device — no password needed.
              </p>
            </div>

            <form onSubmit={handleSubmit} className="space-y-4" noValidate>
              <div>
                <label htmlFor="cust-name" className="mb-1.5 flex items-center gap-1.5 text-xs font-medium text-muted">
                  <User className="h-3.5 w-3.5" /> Full name
                </label>
                <Input
                  id="cust-name"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="e.g. Karthik Sharma"
                  autoComplete="name"
                  autoFocus
                />
                {errors.name && (
                  <p className="mt-1.5 text-xs text-danger">{errors.name}</p>
                )}
              </div>

              <div>
                <label htmlFor="cust-mobile" className="mb-1.5 block text-xs font-medium text-muted">
                  Mobile number
                </label>
                <div className="flex">
                  <span className="flex items-center rounded-l-xl border border-r-0 border-border bg-muted-surface px-3 text-sm text-muted">
                    +91
                  </span>
                  <Input
                    id="cust-mobile"
                    value={mobile}
                    onChange={(e) => setMobile(e.target.value.replace(/[^\d+\s-]/g, ''))}
                    placeholder="98765 43210"
                    inputMode="tel"
                    autoComplete="tel-national"
                    className="rounded-l-none"
                  />
                </div>
                {errors.mobile ? (
                  <p className="mt-1.5 text-xs text-danger">{errors.mobile}</p>
                ) : (
                  <p className="mt-1.5 text-[11px] text-muted-subtle">
                    Used only to identify your session on this prototype.
                  </p>
                )}
              </div>

              <div>
                <label htmlFor="trolley-id" className="mb-1.5 block text-xs font-medium text-muted">
                  Trolley identifier <span className="text-muted-subtle">(optional)</span>
                </label>
                <Input
                  id="trolley-id"
                  value={trolleyId}
                  onChange={(e) => setTrolleyId(e.target.value.toUpperCase())}
                  placeholder="e.g. A-102"
                  className="font-mono tracking-widest"
                />
              </div>

              <Button type="submit" size="lg" className="w-full" disabled={submitting}>
                {submitting ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" /> Starting session…
                  </>
                ) : (
                  'Start Shopping'
                )}
              </Button>
            </form>

            <p className="mt-5 text-center text-[11px] leading-relaxed text-muted-subtle">
              Prototype identification only — this is not verified phone
              authentication. Sessions are device-activated.
            </p>
          </div>
        </motion.div>
      </div>
    </div>
  );
}
