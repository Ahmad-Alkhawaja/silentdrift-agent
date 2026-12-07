import { useGetScenarios } from '@workspace/api-client-react';
import { Skeleton } from '@/components/ui/skeleton';
import { equipmentLabel } from '@/lib/domain';
import { ErrorLine } from '@/pages/monitor';
import { usePreferences } from '@/lib/preferences';

const SECTIONS = [
  {
    h: 'Synthetic data',
    b: 'Every reading is generated: 180 days per appliance, with daily usage shaped by operating hours, outside temperature and peak or night context. Fault scenarios are injected on purpose so drift can be observed. No real meter is connected.',
  },
  {
    h: 'Baseline and the 12% band',
    b: 'Each day gets an expected kWh baseline. The threshold sits 12% above it. A drift is flagged only when actual usage exceeds that threshold for at least three consecutive calendar days for the same equipment. A normal day resets the streak.',
  },
  {
    h: 'Deterministic tool chain',
    b: 'The agent runs an ordered set of tools: load the history through the selected day only, detect drift, hypothesise a fault, and plan the cost trade-off. Each step is shown in the trace with its raw output. The default mode makes zero LLM calls.',
  },
  {
    h: 'Heuristic likelihood',
    b: 'Failure likelihood is a heuristic score derived from deviation size and persistence. It has not been validated against real failures and should be read as a prompt to look, not a prediction.',
  },
  {
    h: 'Financial plan',
    b: 'Wasted cost uses the electricity rate you set. Expected risk cost weighs downtime loss by the heuristic likelihood. Net expected savings compares 21 days of waste plus risk against the maintenance cost.',
  },
  {
    h: 'Human in the loop',
    b: 'Approve, defer and reject only write an entry to the audit log. Approve records intent. Nothing is booked, paid or switched. An optional plain-language explanation is generated only when an LLM is configured and you ask for it.',
  },
];

export default function Methodology() {
  const { t } = usePreferences();
  const s = useGetScenarios({ query: { queryKey: ['/api/scenarios'], retry: 1 } });
  return (
    <div className="px-4 md:px-8 py-6 max-w-[1000px] mx-auto space-y-8">
      <header className="rise">
        <p className="text-[11px] uppercase tracking-[0.2em] text-muted-foreground">{t('Methodology · RoboCraft 2.0.0 SMB track')}</p>
        <h1 className="display text-3xl md:text-5xl mt-1 max-w-2xl">{t('What we assume, what we compute, and where we stop.')}</h1>
      </header>
      <div className="grid md:grid-cols-2 gap-px bg-border rounded-xl overflow-hidden border">
        {SECTIONS.map((x, i) => (
          <section key={x.h} className="bg-card p-5 rise" style={{ animationDelay: `${i * 60}ms` }}>
            <div className="num text-xs text-accent">0{i + 1}</div>
            <h2 className="display text-xl mt-1">{t(x.h)}</h2>
            <p className="text-sm text-muted-foreground mt-2 leading-relaxed">{t(x.b)}</p>
          </section>
        ))}
      </div>
      <section>
        <h2 className="display text-2xl mb-3">{t('Injected scenarios')}</h2>
        {s.isLoading ? <Skeleton className="h-40" /> : s.isError ? (
          <ErrorLine msg="Scenarios unavailable." onRetry={() => s.refetch()} />
        ) : !s.data?.length ? <p className="text-sm text-muted-foreground">{t('No scenarios defined.')}</p> : (
          <div className="rounded-xl border bg-card divide-y">
            {s.data.map((x) => (
              <div key={x.id} className="p-4 grid md:grid-cols-[200px_1fr] gap-2" data-testid={`row-scenario-${x.id}`}>
                <div>
                  <div className="font-medium text-sm">{t(x.name)}</div>
                  <div className="text-xs text-muted-foreground">{t(x.business)} · {t(equipmentLabel(x.equipment))}</div>
                  <div className="text-[11px] text-muted-foreground mt-1">{t('days')} <bdi className="num">{x.start_day}–{x.end_day}</bdi> · {t('trigger')} {x.trigger_day}</div>
                </div>
                <div className="text-sm"><p>{t(x.description)}</p><p className="text-muted-foreground text-xs mt-1">{t(x.context)}</p></div>
              </div>
            ))}
          </div>
        )}
      </section>
      <p className="text-xs text-muted-foreground">{t('Raw synthetic dataset:')} <a href="/api/dataset" download data-testid="link-dataset" className="underline text-primary">{t('download CSV')}</a>.</p>
    </div>
  );
}
