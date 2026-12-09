import { useLiveQuery } from 'dexie-react-hooks';
import { useState } from 'react';
import { listWeights } from '../../../data/repo/body';
import type { BodyWeight } from '../../../data/types';
import { composition, monthStats, monthsWithData, movingAvg7, trendChange, weightSeries, type SeriesPoint } from '../../../domain/bodyweight';
import { addDays, monthLabel, shiftMonth, shortDate, toISODate } from '../../../domain/dates';
import { formatDelta, formatKg } from '../../../domain/load';
import { Button, EmptyState, Icon, Segmented, TrendChart } from '../../components';
import { useSessionState } from '../../hooks';
import { WeightSheet } from '../body/WeightSheet';

const RANGES = [
  { value: '1m', label: '1 mes', days: 30 },
  { value: '3m', label: '3 meses', days: 90 },
  { value: 'all', label: 'Todo', days: undefined },
] as const;
type Range = (typeof RANGES)[number]['value'];

const trendWord = (change: number | undefined) =>
  change === undefined ? 'Faltan registros' : change < 0 ? 'Bajando' : change > 0 ? 'Subiendo' : 'Estable';

function recordLabel(w: BodyWeight): string {
  return [
    `${formatKg(w.kg)} kg`,
    w.bodyFatPct !== undefined && `${formatKg(w.bodyFatPct)} %`,
    w.bmi !== undefined && `IMC ${formatKg(w.bmi)}`,
  ]
    .filter(Boolean)
    .join(' · ');
}

/** Peso corporal y % de grasa: último, tendencias, gráficos por rango, meses y registros (R9.2–R9.8). */
export function BodyWeightView() {
  const weights = useLiveQuery(listWeights);
  const [range, setRange] = useSessionState('weight.range', '3m');
  const [editing, setEditing] = useState<string | 'new'>();

  if (!weights) return null;
  const sheet = editing && <WeightSheet date={editing === 'new' ? undefined : editing} onClose={() => setEditing(undefined)} />;

  if (!weights.length) {
    return (
      <>
        <EmptyState
          icon="weight"
          title="Sin registros de peso"
          action={
            <Button variant="primary" onClick={() => setEditing('new')}>
              Registrar peso
            </Button>
          }
        >
          Pesate en condiciones parecidas (p. ej. a la mañana). La tendencia de 7 días suaviza las variaciones de cada día.
        </EmptyState>
        {sheet}
      </>
    );
  }

  const { weight, fat } = weightSeries(weights);
  const last = weights.at(-1)!;
  const lastFat = weights.findLast((w) => w.bodyFatPct !== undefined);
  const parts = lastFat && composition(lastFat.kg, lastFat.bodyFatPct!);
  const weightChange = trendChange(weight);
  const fatChange = trendChange(fat);
  const current = (RANGES.some((r) => r.value === range) ? range : '3m') as Range;
  const days = RANGES.find((r) => r.value === current)?.days;
  const from = days ? addDays(toISODate(), -days) : '';
  const inRange = (list: SeriesPoint[]) => list.filter((p) => p.date >= from);
  const prevMonthName = (month: string) => monthLabel(shiftMonth(month, -1)).split(' ')[0].toLowerCase();

  return (
    <div className="stack">
      <div className="stat-row">
        <div className="card stat">
          <span className="stat__label">Peso</span>
          <strong className="stat__value">{formatKg(last.kg)} kg</strong>
          <span className="stat__detail">
            {shortDate(last.date)} · 7 días: {weightChange === undefined ? '—' : `${formatDelta(weightChange)} kg`} ({trendWord(weightChange).toLowerCase()})
          </span>
        </div>
        {lastFat && parts && (
          <div className="card stat">
            <span className="stat__label">% de grasa</span>
            <strong className="stat__value">{formatKg(lastFat.bodyFatPct!)} %</strong>
            <span className="stat__detail">
              ≈ {formatKg(parts.fatKg)} kg grasa · {formatKg(parts.leanKg)} kg magra
              {fatChange !== undefined && ` · 7 días: ${formatDelta(fatChange)}`}
            </span>
          </div>
        )}
      </div>

      <Segmented label="Rango" options={RANGES.map(({ value, label }) => ({ value, label }))} value={current} onChange={setRange} />

      <section className="card stack-sm">
        <h2>Peso corporal</h2>
        {inRange(weight).length ? (
          <TrendChart
            raw={inRange(weight)}
            trend={inRange(movingAvg7(weight))}
            rawLabel="Registro"
            trendLabel="Promedio 7 días"
            unit="kg"
            formatValue={formatKg}
            ariaLabel={`Peso corporal: último ${formatKg(last.kg)} kg`}
          />
        ) : (
          <p className="muted">Sin registros en este rango.</p>
        )}
      </section>

      {fat.length > 0 && (
        <section className="card stack-sm">
          <h2>% de grasa</h2>
          {inRange(fat).length ? (
            <TrendChart
              raw={inRange(fat)}
              trend={inRange(movingAvg7(fat))}
              rawLabel="Registro"
              trendLabel="Promedio 7 días"
              unit="%"
              formatValue={formatKg}
              ariaLabel={`% de grasa: último ${formatKg(lastFat!.bodyFatPct!)} %`}
            />
          ) : (
            <p className="muted">Sin registros en este rango.</p>
          )}
          <p className="muted">Estimado por bioimpedancia: varía con la hidratación, mirá la tendencia más que cada día.</p>
        </section>
      )}

      <section className="stack-sm">
        <h3 className="section-title">Por mes</h3>
        {monthsWithData(weight).map((month) => {
          const s = monthStats(weight, month)!;
          const f = monthStats(fat, month);
          return (
            <div key={month} className="card month-stat">
              <strong>{monthLabel(month)}</strong>
              <span>
                Promedio {formatKg(s.avg)} kg · {formatKg(s.min)}–{formatKg(s.max)} kg
                {s.deltaVsPrev !== undefined && ` · ${formatDelta(s.deltaVsPrev)} kg vs ${prevMonthName(month)}`}
              </span>
              {f && (
                <span>
                  Grasa {formatKg(f.avg)} %{f.deltaVsPrev !== undefined && ` · ${formatDelta(f.deltaVsPrev)} vs ${prevMonthName(month)}`}
                </span>
              )}
              <span className="muted">
                {s.count} {s.count === 1 ? 'registro' : 'registros'}
              </span>
            </div>
          );
        })}
      </section>

      <section className="stack-sm">
        <h3 className="section-title">Registros</h3>
        <ul className="list">
          {[...weights].reverse().map((w) => (
            <li key={w.date}>
              <button type="button" className="list__row" onClick={() => setEditing(w.date)} aria-label={`${shortDate(w.date)}: ${recordLabel(w)}`}>
                <span>{shortDate(w.date)}</span>
                <span className="row">
                  <strong>{recordLabel(w)}</strong>
                  <Icon name="chevron" />
                </span>
              </button>
            </li>
          ))}
        </ul>
      </section>

      <Button variant="primary" icon="plus" block onClick={() => setEditing('new')}>
        Registrar peso
      </Button>
      {sheet}
    </div>
  );
}
