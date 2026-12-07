import { useEffect, useMemo, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import {
  useGetSimulation,
  getGetSimulationQueryKey,
  useGetScenarios,
  useCreateDecision,
  useCreateExplanation,
  getGetDecisionsQueryKey,
  type Simulation,
  type Trace,
} from '@workspace/api-client-react';
import {
  Area,
  ComposedChart,
  CartesianGrid,
  Line,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  AlertTriangle,
  Check,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Clock,
  Pause,
  Play,
  RotateCcw,
  ShieldCheck,
  Sparkles,
  X,
} from 'lucide-react';
import { Skeleton } from '@/components/ui/skeleton';
import { Textarea } from '@/components/ui/textarea';
import { useToast } from '@/hooks/use-toast';
import { EQUIPMENT, equipmentLabel, eur, kwh, pct } from '@/lib/domain';
import { usePreferences } from '@/lib/preferences';
import { arabicExplanation, arabicEvidence, arabicTraceSummary, TOOL_LABELS } from '@/lib/presentation';

const clampDay = (d: number) => Math.min(180, Math.max(1, d));

export default function Monitor() {
  const { t } = usePreferences();
  const [day, setDay] = useState(36);
  const [equipment, setEquipment] = useState('refrigerator');
  const [rate, setRate] = useState(0.15);
  const [playing, setPlaying] = useState(false);
  const params = { day, equipment, rate };
  const sim = useGetSimulation(params, {
    query: { queryKey: getGetSimulationQueryKey(params), retry: 1, placeholderData: (p) => p },
  });
  const scenarios = useGetScenarios({ query: { queryKey: ['/api/scenarios'], retry: 1 } });

  useEffect(() => {
    if (!playing) return;
    const t = setInterval(() => {
      setDay((d) => {
        if (d >= 180) {
          setPlaying(false);
          return d;
        }
        return d + 1;
      });
    }, 700);
    return () => clearInterval(t);
  }, [playing]);

  const data = sim.data;

  return (
    <div className="px-4 md:px-8 py-6 max-w-[1400px] mx-auto space-y-5">
      <header className="flex flex-wrap items-end justify-between gap-4 rise">
        <div>
          <p className="text-[11px] uppercase tracking-[0.2em] text-muted-foreground">{t('Monitoring simulator')}</p>
          <h1 className="display text-3xl md:text-4xl mt-1">{t('The quiet watts, made visible.')}</h1>
        </div>
        <div className="flex flex-wrap gap-2 text-[11px]">
          <Tag tone="amber">{t('Synthetic data')}</Tag>
          <Tag>{t('Heuristic likelihood, unvalidated')}</Tag>
          <Tag>{t('Deterministic mode · zero LLM calls')}</Tag>
          <Tag>{t('RoboCraft 2.0.0 · SMB')}</Tag>
        </div>
      </header>

      {/* Controls */}
      <section className="rounded-xl border bg-card p-4 grid gap-4 xl:grid-cols-[1fr_auto] items-center rise">
        <div className="flex flex-wrap gap-1 rounded-lg bg-muted p-1" role="tablist">
          {EQUIPMENT.map((e) => (
            <button
              key={e.key}
              data-testid={`button-equipment-${e.key}`}
              onClick={() => setEquipment(e.key)}
              className={`px-3 py-1.5 rounded-md text-sm transition-all ${equipment === e.key ? 'bg-card shadow-sm text-foreground' : 'text-muted-foreground hover:text-foreground'}`}
            >
              {t(e.label)}
            </button>
          ))}
        </div>
        <div className="flex items-center gap-3 min-w-0 order-3 xl:col-span-2">
          <IconBtn label={t('Previous day')} testId="button-prev-day" onClick={() => setDay((d) => clampDay(d - 1))}><ChevronLeft className="h-4 w-4 rtl:rotate-180" /></IconBtn>
          <IconBtn label={t(playing ? 'Pause' : 'Play')} testId="button-play" onClick={() => { if (day >= 180) setDay(1); setPlaying((p) => !p); }} primary>
            {playing ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4" />}
          </IconBtn>
          <IconBtn label={t('Next day')} testId="button-next-day" onClick={() => setDay((d) => clampDay(d + 1))}><ChevronRight className="h-4 w-4 rtl:rotate-180" /></IconBtn>
          <input
            type="range" min={1} max={180} value={day}
            data-testid="input-day-slider"
            onChange={(e) => setDay(Number(e.target.value))}
            aria-label={t('Simulation day')}
            className="flex-1 min-w-12 accent-[hsl(var(--primary))]"
          />
          <label className="flex items-center gap-1.5 text-sm">
            <span className="text-muted-foreground">{t('Day')}</span>
            <input
              type="number" min={1} max={180} value={day}
              data-testid="input-day"
              onChange={(e) => setDay(clampDay(Number(e.target.value) || 1))}
              className="num w-16 rounded-md border bg-background px-2 py-1"
            />
          </label>
        </div>
        <label className="flex items-center gap-2 text-sm">
          <span className="text-muted-foreground">{t('Rate $/kWh')}</span>
          <input
            type="number" step={0.01} min={0.01} max={2} value={rate}
            data-testid="input-rate"
            onChange={(e) => { const v = Number(e.target.value); if (v >= 0.01 && v <= 2) setRate(v); }}
            className="num w-20 rounded-md border bg-background px-2 py-1"
          />
          <IconBtn label={t('Reset')} testId="button-reset" onClick={() => { setDay(36); setEquipment('refrigerator'); setRate(0.15); setPlaying(false); }}><RotateCcw className="h-4 w-4" /></IconBtn>
        </label>
      </section>

      {/* Scenarios */}
      <section className="rise">
        <p className="text-[11px] uppercase tracking-[0.2em] text-muted-foreground mb-2">{t('Scenario shortcuts · jump to trigger day')}</p>
        {scenarios.isLoading ? (
          <div className="flex gap-3">{[0, 1, 2, 3].map((i) => <Skeleton key={i} className="h-20 w-64" />)}</div>
        ) : scenarios.isError ? (
          <ErrorLine msg="Scenarios unavailable." onRetry={() => scenarios.refetch()} />
        ) : !scenarios.data?.length ? (
          <p className="text-sm text-muted-foreground">{t('No scenarios defined.')}</p>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-3 pb-1">
            {scenarios.data.map((s) => {
              const active = s.equipment === equipment && day >= s.start_day && day <= s.end_day;
              return (
                <button
                  key={s.id}
                  data-testid={`button-scenario-${s.id}`}
                  onClick={() => { setPlaying(false); setEquipment(s.equipment); setDay(s.trigger_day); }}
                  title={t(s.description)}
                  className={`text-left min-w-0 rounded-lg border p-3 transition-all hover:-translate-y-0.5 ${active ? 'border-accent bg-accent/10' : 'bg-card hover:border-primary/40'}`}
                >
                  <div className="flex justify-between text-[11px] text-muted-foreground">
                    <span>{t(s.business)} · {t(equipmentLabel(s.equipment))}</span>
                    <span>{t('Day')} <bdi className="num">{s.start_day}–{s.end_day}</bdi> · {t('trigger')} <bdi className="num">{s.trigger_day}</bdi></span>
                  </div>
                  <div className="font-medium text-sm mt-1">{t(s.name)}</div>
                  <div className="text-xs text-muted-foreground mt-0.5 line-clamp-2">{t(s.context)}</div>
                </button>
              );
            })}
          </div>
        )}
      </section>

      {sim.isLoading && !data ? (
        <div className="grid gap-5 lg:grid-cols-[1fr_400px]"><Skeleton className="h-[420px]" /><Skeleton className="h-[420px]" /></div>
      ) : sim.isError && !data ? (
        <ErrorLine msg="Simulation could not be computed." onRetry={() => sim.refetch()} />
      ) : data ? (
        <Body data={data} rate={rate} fetching={sim.isFetching} />
      ) : null}
    </div>
  );
}

function Body({ data, rate, fetching }: { data: Simulation; rate: number; fetching: boolean }) {
  const { t } = usePreferences();
  const c = data.current;
  const drift = data.drift.drift_flag;
  return (
    <div className={`space-y-5 transition-opacity ${fetching ? 'opacity-80' : ''}`}>
      <section className="grid grid-cols-2 lg:grid-cols-6 gap-px rounded-xl overflow-hidden border bg-border">
        <Stat label="Status" testId="text-status">
          <span className="flex items-center gap-2">
            <span className="relative flex h-2.5 w-2.5">
              {drift && <span className="absolute inset-0 rounded-full bg-accent pulse-ring" />}
              <span className={`relative h-2.5 w-2.5 rounded-full ${drift ? 'bg-accent' : 'bg-chart-4'}`} />
            </span>
            {t(drift ? 'Drift flagged' : 'Within band')}
          </span>
        </Stat>
        <Stat label={`${t('Day')} ${c.day} · ${c.date}`} testId="text-actual">{kwh(c.daily_utility_kwh)}</Stat>
        <Stat label="Baseline expected" testId="text-baseline">{kwh(c.baseline_expected_kwh)}</Stat>
        <Stat label="Deviation" testId="text-deviation"><span className={c.deviation_pct > 12 ? 'text-accent' : ''}>{pct(c.deviation_pct)}</span></Stat>
        <Stat label="Wasted so far" testId="text-total-kwh">{kwh(data.total_wasted_kwh)}</Stat>
        <Stat label={`${t('Wasted cost @')} $${rate}`} testId="text-total-cost">{eur(data.total_wasted_cost)}</Stat>
      </section>

      <div className="grid gap-5 lg:grid-cols-[1fr_420px]">
        <div className="space-y-5 min-w-0">
          <EnergyChart data={data} />
          <ContextRow data={data} />
          <TraceList trace={data.trace} />
        </div>
        <div className="space-y-5">
          <WarningCard data={data} />
          <Guardrails data={data} />
        </div>
      </div>
    </div>
  );
}

function EnergyChart({ data }: { data: Simulation }) {
  const { t } = usePreferences();
  const rows = useMemo(
    () => data.history.map((r) => ({ day: r.day, actual: r.daily_utility_kwh, baseline: r.baseline_expected_kwh, threshold: r.threshold_kwh, band: [r.baseline_expected_kwh, r.threshold_kwh] })),
    [data.history],
  );
  return (
    <section className="rounded-xl border bg-card p-4" data-testid="chart-energy">
      <div className="flex flex-wrap items-baseline justify-between gap-2 mb-3">
        <h2 className="display text-xl">{t(equipmentLabel(data.equipment))} · {t('daily energy')}</h2>
        <div className="flex gap-4 text-xs text-muted-foreground">
          <Legend color="hsl(var(--chart-2))">{t('Actual')}</Legend>
          <Legend color="hsl(var(--chart-1))" dashed>{t('Baseline')}</Legend>
          <Legend color="hsl(var(--chart-3))" dashed>{t('+12% threshold')}</Legend>
        </div>
      </div>
      {rows.length === 0 ? (
        <p className="text-sm text-muted-foreground py-20 text-center">{t('No history yet for this day.')}</p>
      ) : (
        <div className="h-[300px]" dir="ltr">
          <ResponsiveContainer>
            <ComposedChart data={rows} margin={{ top: 6, right: 8, left: -12, bottom: 0 }}>
              <CartesianGrid stroke="hsl(var(--border))" vertical={false} />
              <XAxis dataKey="day" tick={{ fontSize: 11, fontFamily: 'JetBrains Mono' }} stroke="hsl(var(--muted-foreground))" />
              <YAxis tick={{ fontSize: 11, fontFamily: 'JetBrains Mono' }} stroke="hsl(var(--muted-foreground))" domain={['auto', 'auto']} />
              <Tooltip
                contentStyle={{ background: 'hsl(var(--popover))', color: 'hsl(var(--popover-foreground))', border: '1px solid hsl(var(--border))', borderRadius: 8, fontSize: 12 }}
                labelFormatter={(d) => `${t('Day')} ${d}`}
                formatter={(v: unknown, n: string) => (n === 'band' ? [null, null] : [`${Number(v).toFixed(2)} kWh`, t(({actual:'Actual', baseline:'Baseline', threshold:'+12% threshold'} as Record<string,string>)[n] ?? n)])}
              />
              <Area dataKey="band" stroke="none" fill="hsl(var(--chart-1))" fillOpacity={0.07} isAnimationActive={false} />
              <Line dataKey="baseline" stroke="hsl(var(--chart-1))" strokeDasharray="4 4" dot={false} strokeWidth={1.5} isAnimationActive={false} />
              <Line dataKey="threshold" stroke="hsl(var(--chart-3))" strokeDasharray="2 4" dot={false} strokeWidth={1.5} isAnimationActive={false} />
              <Line dataKey="actual" stroke="hsl(var(--chart-2))" dot={false} strokeWidth={2.2} isAnimationActive={false} />
              <ReferenceLine x={data.day} stroke="hsl(var(--foreground))" strokeOpacity={0.35} />
            </ComposedChart>
          </ResponsiveContainer>
        </div>
      )}
    </section>
  );
}

function ContextRow({ data }: { data: Simulation }) {
  const { t, language } = usePreferences();
  const c = data.current;
  const items = [
    ['Operating hours', `${c.operating_hours} ${language === 'ar' ? 'ساعة' : 'h'}`],
    ['Outside temp', `${c.outside_temp_c.toFixed(1)} °C`],
    ['Threshold', kwh(c.threshold_kwh)],
    ['Peak / night context', t(c.is_peak_or_night_context)],
    ['Injected scenario', language === 'ar' && c.injected_fault_scenario.startsWith('curve_') ? `المنحنى ${c.injected_fault_scenario.replace('curve_', '')}` : t(c.injected_fault_scenario || 'none')],
    ['Consecutive drift days', String(data.drift.consecutive_days)],
  ];
  return (
    <section className="grid grid-cols-2 md:grid-cols-3 gap-3">
      {items.map(([k, v]) => (
        <div key={k} className="rounded-lg border bg-card/60 px-3 py-2">
          <div className="text-[11px] text-muted-foreground">{t(k)}</div>
          <div className="num text-sm truncate" data-testid={`text-context-${k.split(' ')[0].toLowerCase()}`}>{v}</div>
        </div>
      ))}
    </section>
  );
}

function TraceList({ trace }: { trace: Trace[] }) {
  const { t, language } = usePreferences();
  const translateStatus = t;
  const [open, setOpen] = useState<number | null>(null);
  const sorted = [...trace].sort((a, b) => a.step - b.step);
  return (
    <section className="rounded-xl border bg-card">
      <div className="px-4 py-3 border-b flex justify-between items-baseline">
        <h2 className="display text-xl">{t('Agent tool trace')}</h2>
        <span className="text-xs text-muted-foreground">{sorted.length} {t('steps · deterministic')}</span>
      </div>
      {sorted.length === 0 ? (
        <p className="p-4 text-sm text-muted-foreground">{t('No tools ran for this day.')}</p>
      ) : (
        <ol>
          {sorted.map((t) => {
            const isOpen = open === t.step;
            const ok = /ok|success|done|complete/i.test(t.status);
            return (
              <li key={t.step} className="border-b last:border-0">
                <button
                  data-testid={`button-trace-${t.step}`}
                  onClick={() => setOpen(isOpen ? null : t.step)}
                  className="w-full flex items-start gap-3 px-4 py-3 text-left hover:bg-muted/50"
                >
                  <span className="num text-xs mt-0.5 w-6 h-6 rounded-full border grid place-items-center shrink-0">{t.step}</span>
                  <span className="flex-1 min-w-0">
                    <span className="flex flex-wrap items-center gap-2">
                      <code dir="ltr" className="num text-xs break-all text-primary">{t.tool}</code>
                      <span className={`text-[10px] uppercase tracking-wider px-1.5 py-0.5 rounded ${ok ? 'bg-chart-4/15 text-chart-4' : 'bg-accent/15 text-foreground'}`}>{translateStatus(t.status)}</span>
                    </span>
                    {language === 'ar' && <span className="block text-sm font-medium mt-1">{translateStatus(TOOL_LABELS[t.tool] ?? t.tool)}</span>}
                    <span className="block text-sm text-muted-foreground mt-0.5">{language === 'ar' ? arabicTraceSummary(t, translateStatus) : t.summary}</span>
                  </span>
                  <ChevronDown className={`h-4 w-4 mt-1 transition-transform ${isOpen ? 'rotate-180' : ''}`} />
                </button>
                {isOpen && (
                  <div className="mx-4 mb-3"><p className="text-xs text-muted-foreground mb-2">{translateStatus('Raw technical output')}</p><pre dir="ltr" className="technical-output text-xs bg-muted/60 p-3 rounded-md overflow-x-auto rise">{JSON.stringify(t.output, null, 2)}</pre></div>
                )}
              </li>
            );
          })}
        </ol>
      )}
    </section>
  );
}

function WarningCard({ data }: { data: Simulation }) {
  const { t, language } = usePreferences();
  const { drift, fault, plan } = data;
  const flagged = drift.drift_flag;
  const qc = useQueryClient();
  const { toast } = useToast();
  const [note, setNote] = useState('');
  const decide = useCreateDecision({
    mutation: {
      onSuccess: (d) => {
        qc.invalidateQueries({ queryKey: getGetDecisionsQueryKey() });
        setNote('');
        toast({ title: language === 'ar' ? `تم حفظ القرار: ${t(d.decision)}` : `Recorded: ${d.decision}`, description: language === 'ar' ? `اليوم ${d.day} · تم تسجيل النية فقط دون حجز أو تحكم بالمعدات. القرار ظاهر في السجل العام المشترك.` : `Alert ${d.alert_id} · day ${d.day}. Intent only, nothing was scheduled or controlled. Visible in the shared public audit log.` });
      },
      onError: () => toast({ title: t('Could not record decision'), variant: 'destructive' }),
    },
  });
  const explain = useCreateExplanation();
  useEffect(() => { explain.reset(); setNote(''); }, [data.alert_id]); // eslint-disable-line react-hooks/exhaustive-deps

  const submit = (decision: 'approve' | 'defer' | 'reject') =>
    decide.mutate({ data: { day: data.day, equipment: data.equipment, decision, note: note.trim() || undefined } });

  const fin: [string, string, boolean?][] = [
    ['Daily wasted energy', kwh(plan.daily_wasted_kwh, 2)],
    ['Daily wasted cost', eur(plan.daily_wasted_cost)],
    ['Wasted cost, next 21 days', eur(plan.wasted_energy_21_days)],
    ['Maintenance cost', eur(plan.maintenance_cost)],
    ['Downtime loss if it fails', eur(plan.downtime_loss)],
    ['Expected risk cost', eur(plan.expected_risk_cost)],
    ['Net expected savings', eur(plan.net_expected_savings), true],
  ];

  return (
    <section className={`rounded-xl border overflow-hidden ${flagged ? 'border-accent/60' : ''} bg-card`} data-testid="card-warning">
      <div className={`px-4 py-3 ${flagged ? 'bg-accent text-accent-foreground' : 'bg-secondary'}`}>
        <div className="flex items-center gap-2 text-[11px] uppercase tracking-[0.18em]">
          {flagged ? <AlertTriangle className="h-3.5 w-3.5" /> : <ShieldCheck className="h-3.5 w-3.5" />}
          {t(flagged ? 'Early warning' : 'No action needed')}
          <bdi dir="ltr" className="ms-auto num normal-case tracking-normal text-[10px]">{data.alert_id}</bdi>
        </div>
        <div className="display text-2xl mt-1">
          {flagged ? (language === 'ar' ? `انحراف ${drift.percentage_deviation.toFixed(1)}٪ · ${drift.consecutive_days} أيام متتالية` : `${pct(drift.percentage_deviation)} for ${drift.consecutive_days} day${drift.consecutive_days === 1 ? '' : 's'}`) : t('Running inside its band')}
        </div>
      </div>
      <div className="p-4 space-y-4">
        <div>
          <div className="text-[11px] uppercase tracking-wider text-muted-foreground">{t('Suspected')} · {t(equipmentLabel(fault.suspected_equipment))}</div>
          <p className="font-medium mt-1" data-testid="text-hypothesis">{t(fault.fault_hypothesis)}</p>
          <div className="mt-2 flex items-center gap-3">
            <div className="flex-1 h-1.5 rounded-full bg-muted overflow-hidden">
              <div className="h-full bg-chart-3 transition-transform origin-left" style={{ transform: `scaleX(${Math.min(1, fault.failure_likelihood > 1 ? fault.failure_likelihood / 100 : fault.failure_likelihood)})` }} />
            </div>
            <span className="num text-sm" data-testid="text-likelihood">
              {(fault.failure_likelihood > 1 ? fault.failure_likelihood : fault.failure_likelihood * 100).toFixed(1)}%
            </span>
          </div>
          <p className="text-[11px] text-muted-foreground mt-1">{t('Heuristic failure likelihood, unvalidated · horizon')} {language === 'ar' ? '14–21 يومًا' : fault.horizon}</p>
          <p className="text-sm text-muted-foreground mt-2">{language === 'ar' ? arabicEvidence(data, t(data.current.is_peak_or_night_context)) : fault.evidence}</p>
        </div>

        <dl className="rounded-lg border divide-y">
          {fin.map(([k, v, strong]) => (
            <div key={k} className={`flex justify-between px-3 py-1.5 text-sm ${strong ? 'bg-primary/5' : ''}`}>
              <dt className="text-muted-foreground">{t(k)}</dt>
              <dd dir="ltr" className={`num shrink-0 ms-2 ${strong ? 'font-semibold text-primary' : ''}`}>{v}</dd>
            </div>
          ))}
        </dl>

        <div className="grid grid-cols-2 gap-3 text-sm">
          <div className="rounded-lg bg-muted/60 p-3"><div className="text-[11px] text-muted-foreground">{t('Specialist')}</div><div data-testid="text-specialist">{t(plan.specialist)}</div></div>
          <div className="rounded-lg bg-muted/60 p-3"><div className="text-[11px] text-muted-foreground flex items-center gap-1"><Clock className="h-3 w-3" />{t('Maintenance window')}</div><div data-testid="text-window">{t(plan.maintenance_window)}</div></div>
        </div>
        <p className="text-sm border-s-2 border-primary ps-3" data-testid="text-recommendation">{t(plan.recommendation)}</p>
        {data.explanation && <p className="text-sm text-muted-foreground" data-testid="text-explanation">{language === 'ar' ? arabicExplanation(data) : data.explanation}</p>}

        {data.llm_available && (
          <div className="rounded-lg border border-dashed p-3 space-y-2">
            <button
              data-testid="button-explain"
              disabled={explain.isPending}
              onClick={() => explain.mutate({ data: { day: data.day, equipment: data.equipment } })}
              className="flex items-center gap-2 text-sm text-primary disabled:opacity-50"
            >
              <Sparkles className="h-4 w-4" /> {t(explain.isPending ? 'Writing explanation...' : 'Explain in plain language (optional, on demand)')}
            </button>
            {explain.isError && <p className="text-xs text-destructive">{t('Explanation failed. Try again.')}</p>}
            {explain.data && (
              <div className="rise">
                {language === 'ar' && explain.data.mode === 'llm' && <p className="text-xs text-muted-foreground">{t('Original model response')}</p>}
                <p dir="auto" className="text-sm whitespace-pre-line" data-testid="text-llm-explanation">{language === 'ar' && explain.data.mode !== 'llm' ? arabicExplanation(data) : explain.data.text}</p>
                <p className="text-[11px] text-muted-foreground mt-1">{t('Mode')}: {t(explain.data.mode)}</p>
              </div>
            )}
          </div>
        )}

        <div className="border-t pt-4 space-y-2">
          <Textarea
            value={note}
            maxLength={500}
            onChange={(e) => setNote(e.target.value)}
            placeholder={t(flagged ? 'Optional note for the audit log' : 'Decisions open only when drift is flagged')}
            aria-label={t('Optional note for the audit log')}
            disabled={!flagged}
            data-testid="input-note"
            className="min-h-[60px] text-sm bg-background"
          />
          <div className="grid grid-cols-3 gap-2">
            <DecisionBtn testId="button-approve" onClick={() => submit('approve')} disabled={!flagged || decide.isPending} cls="bg-primary text-primary-foreground"><Check className="h-4 w-4" />{t('Approve')}</DecisionBtn>
            <DecisionBtn testId="button-defer" onClick={() => submit('defer')} disabled={!flagged || decide.isPending} cls="bg-secondary text-secondary-foreground border"><Clock className="h-4 w-4" />{t('Defer')}</DecisionBtn>
            <DecisionBtn testId="button-reject" onClick={() => submit('reject')} disabled={!flagged || decide.isPending} cls="border text-destructive"><X className="h-4 w-4" />{t('Reject')}</DecisionBtn>
          </div>
          <p className="text-[11px] text-muted-foreground leading-relaxed">
            {t('Approve records your intent only. SilentDrift does not book technicians, make payments, or control equipment.')}
          </p>
        </div>
      </div>
    </section>
  );
}

function Guardrails({ data }: { data: Simulation }) {
  const { t } = usePreferences();
  if (!data.guardrails.length) return null;
  return (
    <section className="rounded-xl border bg-sidebar text-sidebar-foreground p-4">
      <h3 className="text-[11px] uppercase tracking-[0.18em] text-sidebar-primary mb-2">{t('Guardrails in force')}</h3>
      <ul className="space-y-1.5 text-sm">
        {data.guardrails.map((g) => (
          <li key={g} className="flex gap-2"><ShieldCheck className="h-4 w-4 mt-0.5 shrink-0 text-sidebar-primary" /><span className="text-sidebar-foreground/85">{t(g)}</span></li>
        ))}
      </ul>
      <p className="text-[11px] text-sidebar-foreground/70 mt-3">{t(data.llm_available ? 'LLM configured · explanations on demand' : 'LLM not configured · mode deterministic')}</p>
    </section>
  );
}

function DecisionBtn({ children, onClick, disabled, cls, testId }: { children: React.ReactNode; onClick: () => void; disabled: boolean; cls: string; testId: string }) {
  return (
    <button data-testid={testId} onClick={onClick} disabled={disabled} className={`flex items-center justify-center gap-1.5 rounded-md py-2 text-sm font-medium transition-all active:scale-[.97] disabled:opacity-40 disabled:cursor-not-allowed ${cls}`}>
      {children}
    </button>
  );
}

function Stat({ label, children, testId }: { label: string; children: React.ReactNode; testId: string }) {
  const { t } = usePreferences();
  return (
    <div className="bg-card px-4 py-3">
      <div className="text-[11px] text-muted-foreground">{t(label)}</div>
      <div className="num text-lg mt-0.5" data-testid={testId}>{children}</div>
    </div>
  );
}

function Legend({ color, dashed, children }: { color: string; dashed?: boolean; children: React.ReactNode }) {
  return (
    <span className="flex items-center gap-1.5">
      <span className="w-4 border-t-2" style={{ borderColor: color, borderStyle: dashed ? 'dashed' : 'solid' }} />
      {children}
    </span>
  );
}

function Tag({ children, tone }: { children: React.ReactNode; tone?: 'amber' }) {
  return <span className={`rounded-full border px-2.5 py-1 ${tone ? 'bg-accent/15 border-accent/40' : 'bg-card'}`}>{children}</span>;
}

function IconBtn({ children, onClick, label, primary, testId }: { children: React.ReactNode; onClick: () => void; label: string; primary?: boolean; testId: string }) {
  return (
    <button aria-label={label} title={label} data-testid={testId} onClick={onClick} className={`h-8 w-8 grid place-items-center rounded-md shrink-0 transition-transform active:scale-95 ${primary ? 'bg-primary text-primary-foreground' : 'border hover:bg-muted'}`}>
      {children}
    </button>
  );
}

export function ErrorLine({ msg, onRetry }: { msg: string; onRetry: () => void }) {
  const { t } = usePreferences();
  return (
    <div className="rounded-xl border border-destructive/40 bg-destructive/5 p-4 flex items-center justify-between gap-3 text-sm">
      <span>{t(msg)}</span>
      <button data-testid="button-retry" onClick={onRetry} className="rounded-md border px-3 py-1.5 hover:bg-card">{t('Retry')}</button>
    </div>
  );
}
