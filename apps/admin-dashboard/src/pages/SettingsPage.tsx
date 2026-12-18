import { useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { Building2, KeyRound, MonitorCog, UserCog } from 'lucide-react';
import { Badge, Button, Card, Input, Skeleton } from '@smartcart/ui';
import type { AdminRole } from '@smartcart/types';
import { useAuthStore } from '../stores/auth.store';
import { useThemeStore } from '../stores/theme.store';
import { useToast } from '../stores/toast.store';
import { PageHeader } from '../components/PageHeader';
import { ROLE_DESCRIPTIONS, ROLE_LABELS } from '../lib/roles';
import { api } from '../services/api';

export function SettingsPage() {
  const user = useAuthStore((s) => s.user);
  const theme = useThemeStore((s) => s.theme);
  const setTheme = useThemeStore((s) => s.setTheme);
  const toast = useToast();

  const [storeName, setStoreName] = useState('FreshMart Downtown');
  const [storeCode, setStoreCode] = useState('FM-001');
  const [saved, setSaved] = useState(false);

  const { data: staffUsers } = useQuery({
    queryKey: ['admin-users'],
    queryFn: async () => {
      const page = await api.users.adminList({ size: 100 });
      return page.content
        .filter((u) => (u.roles ?? []).some((r) => r === 'ADMIN' || r === 'STAFF'))
        .map((u) => ({
          id: u.id,
          name: u.name,
          email: u.email,
          role: ((u.roles ?? []).includes('ADMIN') ? 'super_admin' : 'staff') as AdminRole,
        }));
    },
  });

  return (
    <div className="space-y-6">
      <PageHeader title="Settings" description="Store profile, appearance and access" />

      <div className="grid gap-6 lg:grid-cols-2">
        {/* Store profile */}
        <Card className="p-5">
          <div className="mb-4 flex items-center gap-2">
            <Building2 className="h-4 w-4 text-primary" />
            <h2 className="text-sm font-semibold">Store profile</h2>
          </div>
          <div className="space-y-3">
            <label className="block">
              <span className="mb-1.5 block text-xs font-medium text-muted">Store name</span>
              <Input value={storeName} onChange={(e) => setStoreName(e.target.value)} />
            </label>
            <label className="block">
              <span className="mb-1.5 block text-xs font-medium text-muted">Store code</span>
              <Input value={storeCode} onChange={(e) => setStoreCode(e.target.value)} className="font-mono" />
            </label>
            <Button
              onClick={() => {
                setSaved(true);
                toast('Store profile saved', storeName);
                setTimeout(() => setSaved(false), 2000);
              }}
            >
              {saved ? 'Saved ✓' : 'Save changes'}
            </Button>
          </div>
        </Card>

        {/* Appearance */}
        <Card className="p-5">
          <div className="mb-4 flex items-center gap-2">
            <MonitorCog className="h-4 w-4 text-primary" />
            <h2 className="text-sm font-semibold">Appearance</h2>
          </div>
          <div className="grid grid-cols-2 gap-3">
            {(['light', 'dark'] as const).map((t) => (
              <button
                key={t}
                onClick={() => setTheme(t)}
                className={
                  'rounded-2xl border p-4 text-left transition-all ' +
                  (theme === t
                    ? 'border-primary bg-primary-soft/50'
                    : 'border-border hover:border-border-strong')
                }
              >
                <div
                  className={
                    'mb-2 h-12 rounded-lg border ' +
                    (t === 'light' ? 'border-border bg-white' : 'border-border-strong bg-stone-900')
                  }
                />
                <p className="text-sm font-medium capitalize">{t}</p>
                <p className="text-xs text-muted">{t === 'light' ? 'Warm off-white surfaces' : 'Deep charcoal surfaces'}</p>
              </button>
            ))}
          </div>
          <p className="mt-3 text-[11px] text-muted">
            Theme persists across sessions. The customer trolley app stays light-first for readability.
          </p>
        </Card>

        {/* Account & roles */}
        <Card className="p-5">
          <div className="mb-4 flex items-center gap-2">
            <UserCog className="h-4 w-4 text-primary" />
            <h2 className="text-sm font-semibold">Your account</h2>
          </div>
          <div className="flex items-center gap-3 rounded-xl bg-muted-surface p-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-full bg-primary-soft text-sm font-bold text-primary">
              {user?.name.split(' ').map((w) => w[0]).slice(0, 2).join('')}
            </div>
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-semibold">{user?.name}</p>
              <p className="truncate text-xs text-muted">{user?.email}</p>
            </div>
            <Badge variant="default">{user ? ROLE_LABELS[user.role] : ''}</Badge>
          </div>
          <p className="mt-2 text-[11px] text-muted">
            {user ? ROLE_DESCRIPTIONS[user.role] : ''}
          </p>
        </Card>

        {/* Roles matrix */}
        <Card className="p-5">
          <div className="mb-4 flex items-center gap-2">
            <KeyRound className="h-4 w-4 text-primary" />
            <h2 className="text-sm font-semibold">Roles & access</h2>
          </div>
          <ul className="space-y-2.5">
            {(staffUsers ?? []).map((u) => (
              <li key={u.id} className="flex items-center justify-between gap-3 rounded-xl border border-border px-3.5 py-2.5">
                <div className="min-w-0">
                  <p className="truncate text-sm font-medium">{u.name}</p>
                  <p className="truncate text-xs text-muted">{u.email}</p>
                </div>
                <Badge variant={u.role === user?.role ? 'default' : 'secondary'}>
                  {ROLE_LABELS[u.role]}
                </Badge>
              </li>
            ))}
            {(staffUsers ?? []).length === 0 && (
              <li className="py-4 text-center text-xs text-muted">
                <Skeleton className="mx-auto h-10 w-full" />
              </li>
            )}
          </ul>
          <p className="mt-3 text-[11px] text-muted">
            Staff accounts are managed via the backend — ADMIN and STAFF roles have console access.
          </p>
        </Card>
      </div>
    </div>
  );
}
