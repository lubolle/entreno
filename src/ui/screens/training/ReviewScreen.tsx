import { useLiveQuery } from 'dexie-react-hooks';
import { useState } from 'react';
import { listCheckins, listWeights } from '../../../data/repo/body';
import { listDays } from '../../../data/repo/days';
import { listEntriesBetween } from '../../../data/repo/meals';
import { sessionsForDays } from '../../../data/repo/sessions';
import { monthStats, weightSeries } from '../../../domain/bodyweight';
import { monthSummary } from '../../../domain/checkins';
import { monthLabel } from '../../../domain/dates';
import { formatDelta, formatKg } from '../../../domain/load';
import { proteinByDay, proteinMonth } from '../../../domain/protein';
import { reviewDay, reviewText, VERDICT_LABEL, VERDICT_ORDER, type ItemReview, type Verdict } from '../../../domain/review';
import { Button, Chip, EmptyState, Sheet, type ChipTone } from '../../components';
import { copyText } from '../../download';
import { useFoods, useProteinTargetG, useSettings } from '../../hooks';
import { useNav, useScreenTitle } from '../../nav';

// Estado con color + ícono + texto, nunca solo color.
const VERDICT_STYLE: Record<Verdict, { tone: ChipTone; icon: string }> = {
  progress: { tone: 'ok', icon: '↑' },
  consolidate: { tone: 'warn', icon: '=' },
  check: { tone: 'danger', icon: '!' },
  nodata: { tone: 'neutral', icon: '·' },
};

/** Revisión del mes (R6): por día, ejercicios agrupados por veredicto con motivo y sugerencia. */
export function ReviewScreen() {
  const { route } = useNav();
  const month = route.params?.month as string;
  useScreenTitle(`Revisión · ${monthLabel(month)}`);
  const settings = useSettings();
  // Días y sesiones en una sola consulta: así nunca se muestra la revisión con días pero sin sus sesiones.
  const data = useLiveQuery(async () => {
    const days = await listDays(month);
    const [sessions, weights, checkins, meals] = await Promise.all([
      sessionsForDays(days.map((d) => d.id!)),
      listWeights(),
      listCheckins(),
      listEntriesBetween(`${month}-01`, `${month}-31`),
    ]);
    return { days, sessions, weights, checkins, meals };
  }, [month]);
  const foods = useFoods();
  const targetG = useProteinTargetG();
  const [copied, setCopied] = useState<'ok' | 'manual'>();

  if (!data || !foods) return null;
  const { days, sessions } = data;
  const series = weightSeries(data.weights);
  const weight = monthStats(series.weight, month);
  const fat = monthStats(series.fat, month);
  const wellbeing = monthSummary(data.checkins, month, settings.proteinTarget);
  const protein = proteinMonth(proteinByDay(data.meals, foods), month, targetG);
  const bodyLines = [
    weight
      ? `Peso: promedio ${formatKg(weight.avg)} kg (${formatKg(weight.min)}–${formatKg(weight.max)} kg)${weight.deltaVsPrev !== undefined ? `, ${formatDelta(weight.deltaVsPrev)} kg vs el mes anterior` : ''}` +
        (fat ? ` · grasa ${formatKg(fat.avg)} %${fat.deltaVsPrev !== undefined ? ` (${formatDelta(fat.deltaVsPrev)})` : ''}` : '')
      : 'Peso: sin registros este mes',
    wellbeing.daysLogged
      ? [
          wellbeing.sleep !== undefined && `sueño ${formatKg(wellbeing.sleep)}`,
          wellbeing.energy !== undefined && `energía ${formatKg(wellbeing.energy)}`,
          wellbeing.protein !== undefined &&
            `proteína ${formatKg(wellbeing.protein)} porciones/día (objetivo cumplido ${wellbeing.proteinDaysHit} de ${wellbeing.proteinDaysLogged} días)`,
        ]
          .filter(Boolean)
          .join(' · ')
          .replace(/^/, 'Check-in: ')
      : 'Check-in: sin registros este mes',
    ...(protein.avg !== undefined
      ? [`Proteína estimada: ≈ ${protein.avg} g/día (objetivo ${targetG} g cumplido ${protein.daysHit} de ${protein.daysLogged} días con comidas)`]
      : []),
  ];
  if (!days.length && !weight && !wellbeing.daysLogged && !protein.daysLogged) return <EmptyState icon="chart" title="No hay datos en este mes" />;

  const reviews = days.map((day) => ({ day, reviews: reviewDay(day, sessions, settings.kbSequence) }));
  const all = reviews.flatMap((r) => r.reviews);
  const text = reviewText(month, reviews, bodyLines);

  async function copy() {
    setCopied((await copyText(text)) ? 'ok' : 'manual');
  }

  return (
    <div className="stack">
      <section className="card stack-sm" aria-label="Cuerpo y bienestar">
        {bodyLines.map((line) => (
          <p key={line}>{line}</p>
        ))}
      </section>

      <div className="row wrap" aria-label="Resumen">
        {VERDICT_ORDER.map((v) => {
          const count = all.filter((r) => r.verdict === v).length;
          return count ? (
            <Chip key={v} tone={VERDICT_STYLE[v].tone}>
              {VERDICT_STYLE[v].icon} {count} {VERDICT_LABEL[v].toLowerCase()}
            </Chip>
          ) : null;
        })}
      </div>
      <p className="muted">
        Listo para progresar = las 2 últimas sesiones completas con la carga base o más. Usalo para armar el CSV del mes siguiente.
      </p>

      {reviews.map(({ day, reviews: dayReviews }) => (
        <section key={day.id} className="stack-sm" aria-label={day.name}>
          <h2>{day.name}</h2>
          {VERDICT_ORDER.map((verdict) => {
            const group = dayReviews.filter((r) => r.verdict === verdict);
            return group.length ? <VerdictGroup key={verdict} verdict={verdict} reviews={group} /> : null;
          })}
        </section>
      ))}

      <Button variant="primary" icon="copy" block onClick={copy}>
        {copied === 'ok' ? 'Copiado' : 'Copiar como texto'}
      </Button>

      <Sheet open={copied === 'manual'} title="Copiar revisión" onClose={() => setCopied(undefined)}>
        <p className="muted">El navegador no dejó copiar automáticamente: seleccioná el texto y copialo.</p>
        <textarea className="input textarea" rows={12} readOnly value={text} onFocus={(e) => e.target.select()} />
      </Sheet>
    </div>
  );
}

function VerdictGroup({ verdict, reviews }: { verdict: Verdict; reviews: ItemReview[] }) {
  const { tone, icon } = VERDICT_STYLE[verdict];
  return (
    <div className="stack-sm">
      <Chip tone={tone}>
        {icon} {VERDICT_LABEL[verdict]}
      </Chip>
      {reviews.map((r) => (
        <article key={r.item.uid} className="card item-card" aria-label={r.item.name}>
          <h3>{r.item.name}</h3>
          <p className="muted">{r.reason}</p>
          {r.suggestion && <p className="review__suggestion">→ {r.suggestion}</p>}
        </article>
      ))}
    </div>
  );
}
