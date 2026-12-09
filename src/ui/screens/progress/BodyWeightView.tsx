import { useLiveQuery } from 'dexie-react-hooks';
import { useState } from 'react';
import { listWeights } from '../../../data/repo/body';
import { addDays, monthLabel, shiftMonth, shortDate, toISODate } from '../../../domain/dates';
import { monthStats, monthsWithData, movingAvg7, trendChange } from '../../../domain/bodyweight';
import { formatDelta, formatKg } from '../../../domain/load';
import { Button, EmptyState, Icon, Segmented, TrendChart } from '../../components';
import { useSessionState } from '../../hooks';
import { WeightSheet } from '../body/WeightSheet';

const RANGES = [
  { value: '1m', label: '1 mes', days: 30 },
  { value: '3m', label: '3 meses', days: 90 },
  { value: 'all', label: 'Todo', days: undefined },
] as const;

/** Peso corporal: último, tendencia de 7 días, gráfico por rango, meses y registros (R9.2, R9.3, R9.5). */
export function BodyWeightView() {
  const weights = useLiveQuery(listWeights);
  const [range, setRange] = useSessionState('weight.range', '3m');
  const [editing, setEditing] = useState<string | 'new'>();

  if (!weights) return null;
  const sheet = editing && <WeightSheet date={editing === 'new' ? undefined : editing} onClose={() => setEditing(undefined)} />;

  if (!weights.length) {
    return (
      <>
        <EmptyState icon="weight" title="Sin registros de peso" action={<Button variant="primary" onClick={() => setEditing('new')}>Registrar peso</Button>}>
          Pesate en condiciones parecidas (p. ej. a la mañana). La tendencia de 7 días suaviza las variaciones de cada día.
        </EmptyState>
        {sheet}
      </>
    );
  }

  const points = weights.map((w) => ({ date: w.date, kg: w.kg }));
  const last = weights.at(-1)!;
  const change = trendChange(points);
  const days = RANGES.find((r) => r.value === range)?.days;
  const from = days ? addDays(toISODate(), -days) : '';
  const inRange = <T extends { date: string }>(list: T[]) => list.filter((p) => p.date >= from);

  return (
    <div className="stack">
      <div className="stat-row">
        <div className="card stat">
          <span className="stat__label">Último</span>
          <strong className="stat__value">{formatKg(last.kg)} kg</strong>
          <span className="stat__detail">{shortDate(last.date)}</span>
        </div>
        <div className="card stat">
          <span className="stat__label">Tendencia 7 días</span>
          <strong className="stat__value">{change === undefined ? '—' : `${formatDelta(change)} kg`}</strong>
          <span className="stat__detail">{change === undefined ? 'Faltan registros' : change < 0 ? 'Bajando' : change > 0 ? 'Subiendo' : 'Estable'}</span>
        </div>
      </div>

      <Segmented label="Rango" options={RANGES.map(({ value, label }) => ({ value, label }))} value={range as (typeof RANGES)[number]['value']} onChange={setRange} />

      <section className="card stack-sm">
        <h2>Peso corporal</h2>
        {inRange(points).length ? (
          <TrendChart
            raw={inRange(points).map((p) => ({ date: p.date, value: p.kg }))}
            trend={inRange(movingAvg7(points)).map((p) => ({ date: p.date, value: p.kg }))}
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

      <section className="stack-sm">
        <h3 className="section-title">Por mes</h3>
        {monthsWithData(points).map((month) => {
          const s = monthStats(points, month)!;
          return (
            <div key={month} className="card month-stat">
              <strong>{monthLabel(month)}</strong>
              <span>
                Promedio {formatKg(s.avg)} kg · {formatKg(s.min)}–{formatKg(s.max)} kg
              </span>
              <span className="muted">
                {s.count} {s.count === 1 ? 'registro' : 'registros'}
                {s.deltaVsPrev !== undefined && ` · ${formatDelta(s.deltaVsPrev)} kg vs ${monthLabel(shiftMonth(month, -1)).split(' ')[0].toLowerCase()}`}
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
              <button type="button" className="list__row" onClick={() => setEditing(w.date)} aria-label={`${shortDate(w.date)}: ${formatKg(w.kg)} kg`}>
                <span>{shortDate(w.date)}</span>
                <span className="row">
                  <strong>{formatKg(w.kg)} kg</strong>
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
