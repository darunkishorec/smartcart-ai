import { useMemo, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Plus, Rocket, Undo2 } from 'lucide-react';
import type {
  DeploymentResponse,
  SoftwareReleaseResponse,
} from '@smartcart/api-client';
import { Badge, Button, Card, Dialog, Input, Skeleton } from '@smartcart/ui';
import { api } from '../services/api';
import { useAuthStore } from '../stores/auth.store';
import { useToast } from '../stores/toast.store';
import { PageHeader } from '../components/PageHeader';
import { PageErrorState } from '../components/PageErrorState';
import { StatusBadge } from '../components/StatusBadge';
import { DataTable, Td } from '../components/DataTable';
import { formatDateTime } from '../lib/format';

const DEPLOY_FILTERS = ['all', 'PENDING', 'NOTIFIED', 'DOWNLOADING', 'INSTALLED', 'FAILED'] as const;

export function UpdatesPage() {
  const user = useAuthStore((s) => s.user);
  const isAdmin = user?.role === 'super_admin';
  const toast = useToast();
  const queryClient = useQueryClient();

  const [releaseDialog, setReleaseDialog] = useState<'create' | SoftwareReleaseResponse | null>(null);
  const [deployDialog, setDeployDialog] = useState(false);
  const [deployReleaseId, setDeployReleaseId] = useState('');
  const [deployStatus, setDeployStatus] = useState<string>('all');

  const releasesQuery = useQuery({
    queryKey: ['admin-releases'],
    queryFn: () => api.admin.releases.list({ size: 100 }),
  });
  const deploymentsQuery = useQuery({
    queryKey: ['admin-deployments', deployReleaseId, deployStatus],
    queryFn: () =>
      api.admin.deployments.list({
        releaseId: deployReleaseId || undefined,
        status: deployStatus === 'all' ? undefined : deployStatus,
        size: 200,
      }),
    refetchInterval: 15_000,
  });
  const trolleysQuery = useQuery({
    queryKey: ['admin-trolleys'],
    queryFn: () => api.admin.trolleys({ size: 200 }),
  });

  const invalidate = () => {
    void queryClient.invalidateQueries({ queryKey: ['admin-releases'] });
    void queryClient.invalidateQueries({ queryKey: ['admin-deployments'] });
  };

  const publishMutation = useMutation({
    mutationFn: (id: string) => api.admin.releases.publish(id),
    onSuccess: () => {
      toast('Release published', 'Devices will see it on next heartbeat.', 'success');
      invalidate();
    },
    onError: (e) => toast('Publish failed', e instanceof Error ? e.message : undefined, 'error'),
  });

  const rollbackMutation = useMutation({
    mutationFn: (id: string) => api.admin.releases.rollback(id),
    onSuccess: (res) => {
      toast(
        'Rollback processed',
        `Rolled back · redeployed to ${res.redeployedTo ?? 'previous release'} on ${res.devices} device(s).`,
        'warning',
      );
      invalidate();
    },
    onError: (e) => toast('Rollback failed', e instanceof Error ? e.message : undefined, 'error'),
  });

  const releases = releasesQuery.data?.content ?? [];
  const deployments = deploymentsQuery.data?.content ?? [];
  const trolleys = trolleysQuery.data?.content ?? [];
  const publishedReleases = releases.filter((r) => r.status === 'PUBLISHED');

  if (releasesQuery.isError) {
    return <PageErrorState onRetry={() => void releasesQuery.refetch()} message="Could not load software releases." />;
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Software Updates"
        description={
          isAdmin
            ? 'Manage trolley app releases, rollouts and rollback.'
            : 'Release registry and deployment status (read-only).'
        }
        actions={
          isAdmin ? (
            <div className="flex gap-2">
              <Button variant="outline" size="sm" onClick={() => setDeployDialog(true)}>
                <Rocket className="h-4 w-4" /> New deployment
              </Button>
              <Button size="sm" onClick={() => setReleaseDialog('create')}>
                <Plus className="h-4 w-4" /> New release
              </Button>
            </div>
          ) : undefined
        }
      />

      {/* Releases */}
      <Card className="overflow-hidden">
        <div className="border-b border-border px-5 py-3.5">
          <h2 className="text-sm font-semibold">Releases</h2>
          <p className="text-xs text-muted">Signed packages only — publish requires SHA-256 + signature.</p>
        </div>
        {releasesQuery.isLoading ? (
          <div className="space-y-2 p-5">{Array.from({ length: 3 }).map((_, i) => <Skeleton key={i} className="h-12" />)}</div>
        ) : (
          <DataTable head={['Version', 'Channel', 'Status', 'Rollout', 'Notes', 'Published', '']}>
            {releases.map((r) => (
              <tr key={r.id} className="transition-colors hover:bg-muted-surface/50">
                <Td className="font-mono font-semibold">{r.version}</Td>
                <Td><Badge variant="secondary">{r.channel}</Badge></Td>
                <Td><StatusBadge status={r.status.toLowerCase()} /></Td>
                <Td className="tabular-nums text-xs">
                  {r.installedCount}/{r.deploymentCount} installed
                  {r.failedCount > 0 && <span className="ml-1 text-danger">· {r.failedCount} failed</span>}
                </Td>
                <Td className="max-w-56 truncate text-muted">{r.releaseNotes ?? '—'}</Td>
                <Td className="text-muted">{r.publishedAt ? formatDateTime(r.publishedAt) : '—'}</Td>
                <Td>
                  <div className="flex gap-1.5">
                    {isAdmin && r.status === 'DRAFT' && (
                      <>
                        <Button variant="outline" size="sm" onClick={() => setReleaseDialog(r)}>Edit</Button>
                        <Button size="sm" onClick={() => publishMutation.mutate(r.id)} disabled={publishMutation.isPending}>
                          Publish
                        </Button>
                      </>
                    )}
                    {isAdmin && r.status === 'PUBLISHED' && (
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => rollbackMutation.mutate(r.id)}
                        disabled={rollbackMutation.isPending}
                      >
                        <Undo2 className="h-3.5 w-3.5" /> Rollback
                      </Button>
                    )}
                  </div>
                </Td>
              </tr>
            ))}
            {releases.length === 0 && (
              <tr><Td className="py-8 text-center text-muted">No releases yet — register the first trolley build above.</Td></tr>
            )}
          </DataTable>
        )}
      </Card>

      {/* Deployments */}
      <Card className="overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border px-5 py-3.5">
          <div>
            <h2 className="text-sm font-semibold">Deployments</h2>
            <p className="text-xs text-muted">Per-device update status — reported by trolley heartbeats.</p>
          </div>
          <div className="flex gap-2">
            <select
              value={deployReleaseId}
              onChange={(e) => setDeployReleaseId(e.target.value)}
              className="h-9 rounded-xl border border-border bg-surface px-3 text-xs"
            >
              <option value="">All releases</option>
              {publishedReleases.map((r) => (
                <option key={r.id} value={r.id}>v{r.version}</option>
              ))}
            </select>
            <select
              value={deployStatus}
              onChange={(e) => setDeployStatus(e.target.value)}
              className="h-9 rounded-xl border border-border bg-surface px-3 text-xs capitalize"
            >
              {DEPLOY_FILTERS.map((s) => (
                <option key={s} value={s}>{s === 'all' ? 'All statuses' : s.toLowerCase().replace(/_/g, ' ')}</option>
              ))}
            </select>
          </div>
        </div>
        {deploymentsQuery.isLoading ? (
          <div className="space-y-2 p-5">{Array.from({ length: 4 }).map((_, i) => <Skeleton key={i} className="h-12" />)}</div>
        ) : (
          <DataTable head={['Device', 'Release', 'Status', 'Attempts', 'Notified', 'Installed', 'Error']}>
            {deployments.map((d) => (
              <DeploymentRow key={d.id} d={d} />
            ))}
            {deployments.length === 0 && (
              <tr><Td className="py-8 text-center text-muted">No deployments yet — publish a release and target devices.</Td></tr>
            )}
          </DataTable>
        )}
      </Card>

      <ReleaseDialog
        key={releaseDialog === 'create' ? 'new' : releaseDialog?.id ?? 'closed'}
        release={releaseDialog === 'create' ? null : releaseDialog}
        open={releaseDialog !== null}
        onClose={() => setReleaseDialog(null)}
        onSaved={() => {
          setReleaseDialog(null);
          invalidate();
        }}
      />
      <DeploymentDialog
        open={deployDialog}
        releases={publishedReleases}
        trolleys={trolleys}
        onClose={() => setDeployDialog(false)}
        onCreated={() => {
          setDeployDialog(false);
          invalidate();
        }}
      />
    </div>
  );
}

function DeploymentRow({ d }: { d: DeploymentResponse }) {
  return (
    <tr className="transition-colors hover:bg-muted-surface/50">
      <Td className="font-medium">{d.trolleyCode}</Td>
      <Td className="font-mono text-xs">v{d.releaseVersion}</Td>
      <Td><StatusBadge status={d.status.toLowerCase()} /></Td>
      <Td className="tabular-nums">{d.attempts}</Td>
      <Td className="text-muted">{d.notifiedAt ? formatDateTime(d.notifiedAt) : '—'}</Td>
      <Td className="text-muted">{d.installedAt ? formatDateTime(d.installedAt) : '—'}</Td>
      <Td className="max-w-48 truncate text-xs text-danger">{d.lastError ?? '—'}</Td>
    </tr>
  );
}

function ReleaseDialog({
  release,
  open,
  onClose,
  onSaved,
}: {
  release: SoftwareReleaseResponse | null;
  open: boolean;
  onClose: () => void;
  onSaved: () => void;
}) {
  const toast = useToast();
  const isEdit = !!release;
  const [version, setVersion] = useState(release?.version ?? '');
  const [channel, setChannel] = useState(release?.channel ?? 'stable');
  const [notes, setNotes] = useState(release?.releaseNotes ?? '');
  const [artifactUrl, setArtifactUrl] = useState(release?.artifactUrl ?? '');
  const [sha, setSha] = useState(release?.artifactSha256 ?? '');
  const [signature, setSignature] = useState(release?.artifactSignature ?? '');

  const mutation = useMutation({
    mutationFn: () => {
      const body = {
        version: version.trim(),
        channel: channel.trim() || 'stable',
        releaseNotes: notes.trim() || undefined,
        artifactUrl: artifactUrl.trim(),
        artifactSha256: sha.trim(),
        artifactSignature: signature.trim() || undefined,
      };
      return isEdit ? api.admin.releases.update(release!.id, body) : api.admin.releases.create(body);
    },
    onSuccess: () => {
      toast(isEdit ? 'Release updated' : 'Release created', version, 'success');
      onSaved();
    },
    onError: (e) => toast('Save failed', e instanceof Error ? e.message : undefined, 'error'),
  });

  const valid =
    version.trim().length >= 5 &&
    artifactUrl.trim().length > 0 &&
    /^[0-9a-fA-F]{64}$/.test(sha.trim()) &&
    (!isEdit || signature.trim().length > 0 || !!release?.artifactSignature);

  return (
    <Dialog open={open} onClose={onClose} title={isEdit ? `Edit v${release!.version}` : 'New release'}>
      <div className="space-y-3">
        <div className="grid grid-cols-2 gap-3">
          <label className="block">
            <span className="mb-1 block text-xs font-medium text-muted">Version (semver)</span>
            <Input value={version} onChange={(e) => setVersion(e.target.value)} placeholder="1.4.2" disabled={isEdit} className="font-mono" />
          </label>
          <label className="block">
            <span className="mb-1 block text-xs font-medium text-muted">Channel</span>
            <Input value={channel} onChange={(e) => setChannel(e.target.value)} placeholder="stable" />
          </label>
        </div>
        <label className="block">
          <span className="mb-1 block text-xs font-medium text-muted">Release notes</span>
          <textarea
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            rows={3}
            className="w-full rounded-xl border border-border bg-surface px-3 py-2 text-sm outline-none focus:border-primary"
            placeholder="What changed in this build…"
          />
        </label>
        <label className="block">
          <span className="mb-1 block text-xs font-medium text-muted">Artifact URL (https or /path)</span>
          <Input value={artifactUrl} onChange={(e) => setArtifactUrl(e.target.value)} placeholder="https://releases.smartcart.dev/app-1.4.2.zip" className="font-mono text-xs" />
        </label>
        <label className="block">
          <span className="mb-1 block text-xs font-medium text-muted">SHA-256 digest</span>
          <Input value={sha} onChange={(e) => setSha(e.target.value)} placeholder="64-char hex" className="font-mono text-xs" />
        </label>
        <label className="block">
          <span className="mb-1 block text-xs font-medium text-muted">Signature</span>
          <Input value={signature} onChange={(e) => setSignature(e.target.value)} placeholder="Required to publish" className="font-mono text-xs" />
        </label>
        <p className="text-[11px] text-muted">
          Releases start as <strong>DRAFT</strong>. Publishing requires a signature — unsigned packages are rejected by the backend.
        </p>
        <div className="flex justify-end gap-2 pt-1">
          <Button variant="outline" size="sm" onClick={onClose}>Cancel</Button>
          <Button size="sm" disabled={!valid || mutation.isPending} onClick={() => mutation.mutate()}>
            {mutation.isPending ? 'Saving…' : isEdit ? 'Save changes' : 'Create draft'}
          </Button>
        </div>
      </div>
    </Dialog>
  );
}

function DeploymentDialog({
  open,
  releases,
  trolleys,
  onClose,
  onCreated,
}: {
  open: boolean;
  releases: SoftwareReleaseResponse[];
  trolleys: { id: string; trolleyCode: string; storeId?: string }[];
  onClose: () => void;
  onCreated: () => void;
}) {
  const toast = useToast();
  const [releaseId, setReleaseId] = useState('');
  const [mode, setMode] = useState<'all' | 'store' | 'pick'>('all');
  const [picked, setPicked] = useState<Set<string>>(new Set());
  const storeId = useMemo(() => trolleys[0]?.storeId, [trolleys]);

  const mutation = useMutation({
    mutationFn: () =>
      api.admin.deployments.create({
        releaseId,
        allTrolleys: mode === 'all',
        storeId: mode === 'store' ? storeId : undefined,
        trolleyIds: mode === 'pick' ? [...picked] : undefined,
      }),
    onSuccess: (deps) => {
      toast('Deployment created', `${deps.length} device(s) targeted.`, 'success');
      setReleaseId('');
      setPicked(new Set());
      onCreated();
    },
    onError: (e) => toast('Deployment failed', e instanceof Error ? e.message : undefined, 'error'),
  });

  const valid = releaseId && (mode !== 'pick' || picked.size > 0);

  return (
    <Dialog open={open} onClose={onClose} title="New deployment" description="Devices pick up the update on their next heartbeat.">
      <div className="space-y-4">
        <label className="block">
          <span className="mb-1 block text-xs font-medium text-muted">Release</span>
          <select
            value={releaseId}
            onChange={(e) => setReleaseId(e.target.value)}
            className="h-10 w-full rounded-xl border border-border bg-surface px-3 text-sm"
          >
            <option value="">Select a published release…</option>
            {releases.map((r) => (
              <option key={r.id} value={r.id}>v{r.version} — {r.channel}</option>
            ))}
          </select>
        </label>

        <div>
          <span className="mb-1.5 block text-xs font-medium text-muted">Target devices</span>
          <div className="flex gap-2">
            {(['all', 'store', 'pick'] as const).map((m) => (
              <button
                key={m}
                onClick={() => setMode(m)}
                className={
                  'h-9 rounded-full border px-3.5 text-xs font-medium capitalize transition-colors ' +
                  (mode === m ? 'border-primary bg-primary text-primary-foreground' : 'border-border bg-surface text-muted hover:text-foreground')
                }
              >
                {m === 'all' ? 'All devices' : m === 'store' ? 'This store' : 'Pick devices'}
              </button>
            ))}
          </div>
        </div>

        {mode === 'pick' && (
          <div className="max-h-48 space-y-1 overflow-y-auto rounded-xl border border-border p-2">
            {trolleys.map((t) => (
              <label key={t.id} className="flex cursor-pointer items-center gap-2.5 rounded-lg px-2 py-1.5 text-sm hover:bg-muted-surface">
                <input
                  type="checkbox"
                  checked={picked.has(t.id)}
                  onChange={(e) => {
                    const next = new Set(picked);
                    if (e.target.checked) next.add(t.id); else next.delete(t.id);
                    setPicked(next);
                  }}
                  className="h-4 w-4 accent-primary"
                />
                <span className="font-medium">{t.trolleyCode}</span>
              </label>
            ))}
            {trolleys.length === 0 && <p className="p-2 text-xs text-muted">No trolleys registered.</p>}
          </div>
        )}

        <div className="flex justify-end gap-2 pt-1">
          <Button variant="outline" size="sm" onClick={onClose}>Cancel</Button>
          <Button size="sm" disabled={!valid || mutation.isPending} onClick={() => mutation.mutate()}>
            {mutation.isPending ? 'Deploying…' : 'Deploy'}
          </Button>
        </div>
      </div>
    </Dialog>
  );
}
