import { useLiveQuery } from 'dexie-react-hooks';
import { useState } from 'react';
import { listCheckins } from '../../../data/repo/body';
import { listAllEntries } from '../../../data/repo/meals';
import type { DailyCheckin } from '../../../data/types';
import { hasData, weekly, type WeekSummary } from '../../../domain/checkins';
import { shortDate } from '../../../domain/dates';
import { formatKg } from '../../../domain/load';
import { proteinByDay, weeklyAverage } from '../../../domain/protein';
import { Button, EmptyState, Icon, TrendChart, type DatedValue } from '../../components';
import { useFoods, useProteinTargetG, useSettings } from '../../hooks';
import { CheckinSheet } from '../checkin/CheckinSheet';

type Field = 'sleep' | 'energy' | 'proteinPortions';
const WEEK_FIELD: Record<Field, keyof WeekSummary> = { sleep: 'sleep', energy: 'energy', proteinPortions: 'protein' };

function series(checkins: DailyCheckin[], weeks: WeekSummary[], field: Field): { raw: DatedValue[]; trend: DatedValue[] } {
  return {
    raw: checkins.filter((c) => c[field] !== undefined).map((c) => ({ date: c.date, value: c[field]! })),
    trend: weeks.filter((w) => w[WEEK_FIELD[field]] !== undefined).map((w) => ({ date: w.week, value: w[WEEK_FIELD[field]] as number })),
  };
}

function summaryText(c: DailyCheckin, target: number): string {
  const parts = [
    c.sleep !== undefined && `😴 ${c.sleep}`,
    c.energy !== undefined && `⚡ ${c.energy}`,
    c.proteinPortions !== undefined && `🥩 ${c.proteinPortions}/${target}`,
    c.note && `“${c.note}”`,
  ].filter(Boolean);
  return parts.join(' · ');
}

/** Bienestar: sueño, energía y proteína diarios con promedio semanal (R12.5). */
export function WellbeingView() {
  const checkins = useLiveQuery(listCheckins);
  const entries = useLiveQuery(listAllEntries);
  const foods = useFoods();
  const { proteinTarget } = useSettings();
  const targetG = useProteinTargetG();
  const [editing, setEditing] = useState<string | 'today'>();

  if (!checkins || !entries || !foods) return null;
  const sheet = editing && <CheckinSheet date={editing === 'today' ? undefined : editing} onClose={() => setEditing(undefined)} />;
  const logged = checkins.filter(hasData);
  const grams = proteinByDay(entries, foods);
  const gramsChart = grams.length > 0 && (
    <section className="card stack-sm">
      <h2>Proteína estimada (g)</h2>
      <TrendChart
        raw={grams}
        trend={weeklyAverage(grams)}
        rawLabel="Diario"
        trendLabel="Promedio semanal"
        unit="g"
        target={{ value: targetG, label: 'Objetivo' }}
        ariaLabel={`Proteína estimada: promedio de la última semana ${weeklyAverage(grams).at(-1)!.value} g`}
        height={150}
      />
      <small className="muted">Solo los días con comidas cargadas. Estimación orientativa.</small>
    </section>
  );

  if (!logged.length) {
    return (
      <>
        <EmptyState icon="target" title="Sin check-ins todavía" action={<Button variant="primary" onClick={() => setEditing('today')}>Check-in de hoy</Button>}>
          Sueño, energía y porciones de proteína: 10 segundos por día para entender tus semanas buenas y malas.
        </EmptyState>
        {gramsChart}
        {sheet}
      </>
    );
  }

  const weeks = weekly(logged);
  const charts: { field: Field; title: string; domain?: [number, number] }[] = [
    { field: 'sleep', title: 'Sueño', domain: [1, 5] },
    { field: 'energy', title: 'Energía', domain: [1, 5] },
    { field: 'proteinPortions', title: 'Porciones de proteína' },
  ];

  return (
    <div className="stack">
      {charts.map(({ field, title, domain }) => {
        const { raw, trend } = series(logged, weeks, field);
        const isProtein = field === 'proteinPortions';
        const maxProtein = Math.max(proteinTarget + 1, ...raw.map((p) => p.value));
        return (
          <section key={field} className="card stack-sm">
            <h2>{title}</h2>
            {raw.length ? (
              <TrendChart
                raw={raw}
                trend={trend}
                rawLabel="Diario"
                trendLabel="Promedio semanal"
                unit=""
                formatValue={formatKg}
                domain={domain ?? [0, maxProtein]}
                target={isProtein ? { value: proteinTarget, label: 'Objetivo' } : undefined}
                ariaLabel={`${title}: promedio de la última semana ${trend.at(-1) ? formatKg(trend.at(-1)!.value) : 'sin datos'}`}
                height={150}
              />
            ) : (
              <p className="muted">Sin datos todavía.</p>
            )}
          </section>
        );
      })}

      {gramsChart}

      <section className="stack-sm">
        <h3 className="section-title">Últimos check-ins</h3>
        <ul className="list">
          {[...logged]
            .reverse()
            .slice(0, 14)
            .map((c) => (
              <li key={c.date}>
                <button type="button" className="list__row" onClick={() => setEditing(c.date)}>
                  <span>
                    <strong>{shortDate(c.date)}</strong>
                    <small>{summaryText(c, proteinTarget)}</small>
                  </span>
                  <Icon name="chevron" />
                </button>
              </li>
            ))}
        </ul>
      </section>

      <Button variant="primary" block onClick={() => setEditing('today')}>
        Check-in de hoy
      </Button>
      {sheet}
    </div>
  );
}
