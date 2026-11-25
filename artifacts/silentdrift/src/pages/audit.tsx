import { useMemo, useState } from 'react';
import { Link } from 'wouter';
import { useGetDecisions, getGetDecisionsQueryKey } from '@workspace/api-client-react';
import { Skeleton } from '@/components/ui/skeleton';
import { equipmentLabel } from '@/lib/domain';
import { ErrorLine } from '@/pages/monitor';

const TONE: Record<string, string> = {
  approve: 'bg-primary text-primary-foreground',
  defer: 'bg-secondary border',
  reject: 'border border-destructive/50 text-destructive',
};
const FILTERS = ['all', 'approve', 'defer', 'reject'] as const;

export default function Audit() {
  const q = useGetDecisions({ query: { queryKey: getGetDecisionsQueryKey(), retry: 1 } });
  const [filter, setFilter] = useState<(typeof FILTERS)[number]>('all');
  const rows = useMemo(
    () => [...(q.data ?? [])].sort((a, b) => b.created_at.localeCompare(a.created_at)).filter((d) => filter === 'all' || d.decision === filter),
    [q.data, filter],
  );
  const counts = useMemo(() => {
    const c: Record<string, number> = {};
    (q.data ?? []).forEach((d) => { c[d.decision] = (c[d.decision] ?? 0) + 1; });
    return c;
  }, [q.data]);

  return (
    <div className="px-4 md:px-8 py-6 max-w-[1100px] mx-auto space-y-5">
      <header className="rise">
        <p className="text-[11px] uppercase tracking-[0.2em] text-muted-foreground">Human decision history</p>
        <h1 className="display text-3xl md:text-4xl mt-1">Every call, on the record.</h1>
        <p className="text-sm text-muted-foreground mt-2 max-w-xl">Decisions record owner intent against a specific alert. Nothing here booked a technician, scheduled anything, moved money, or touched equipment. This is a public demo: the log is shared by every visitor and has no sign-in.</p>
      </header>
      <div className="flex flex-wrap gap-2">
        {FILTERS.map((f) => (
          <button key={f} data-testid={`button-filter-${f}`} onClick={() => setFilter(f)}
            className={`rounded-full px-3 py-1 text-sm border capitalize ${filter === f ? 'bg-foreground text-background' : 'bg-card hover:bg-muted'}`}>
            {f} <span className="num opacity-60">{f === 'all' ? q.data?.length ?? 0 : counts[f] ?? 0}</span>
          </button>
        ))}
      </div>
      {q.isLoading ? (
        <div className="space-y-2">{[0, 1, 2, 3].map((i) => <Skeleton key={i} className="h-16" />)}</div>
      ) : q.isError ? (
        <ErrorLine msg="Decision log could not be loaded." onRetry={() => q.refetch()} />
      ) : rows.length === 0 ? (
        <div className="rounded-xl border border-dashed bg-card/60 p-10 text-center">
          <p className="display text-2xl">Nothing decided yet.</p>
          <p className="text-sm text-muted-foreground mt-1">When a drift is flagged, approve, defer or reject it from the monitor.</p>
          <Link href="/" data-testid="link-go-monitor" className="inline-block mt-4 rounded-md bg-primary text-primary-foreground px-4 py-2 text-sm">Open monitor</Link>
        </div>
      ) : (
        <ol className="relative border-l ml-2 space-y-3">
          {rows.map((d) => (
            <li key={d.id} className="ml-5 rise" data-testid={`row-decision-${d.id}`}>
              <span className="absolute -left-[5px] mt-5 h-2.5 w-2.5 rounded-full bg-accent" />
              <div className="rounded-lg border bg-card p-4 grid gap-2 md:grid-cols-[110px_1fr_auto] items-start">
                <span className={`text-xs uppercase tracking-wider rounded px-2 py-1 text-center ${TONE[d.decision] ?? 'border'}`}>{d.decision}</span>
                <div className="min-w-0">
                  <div className="text-sm font-medium">{equipmentLabel(d.equipment)} · day <span className="num">{d.day}</span></div>
                  <div className="num text-[11px] text-muted-foreground">{d.alert_id}</div>
                  {d.note ? <p className="text-sm mt-1.5">{d.note}</p> : <p className="text-xs text-muted-foreground mt-1.5 italic">No note</p>}
                </div>
                <time className="num text-xs text-muted-foreground">{new Date(d.created_at).toLocaleString()}</time>
              </div>
            </li>
          ))}
        </ol>
      )}
    </div>
  );
}
