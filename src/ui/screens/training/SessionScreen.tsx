import { useLiveQuery } from 'dexie-react-hooks';
import { useState } from 'react';
import { db } from '../../../data/db';
import { deleteSession, finishSession, listDaySessions, saveResult, sessionsWithExercises, updateSessionInfo } from '../../../data/repo/sessions';
import type { Day, ItemResult, PlanItem, Session } from '../../../data/types';
import { formatKg, formatLoad } from '../../../domain/load';
import { groupByBlock } from '../../../domain/plan';
import { formatPrescription } from '../../../domain/prescription';
import {
  formatResult,
  previousResult,
  restSeconds,
  resultFor,
  summarizeSession,
  toggleOk,
  type PreviousResult,
  type RestKind,
} from '../../../domain/session';
import { timeOfDay } from '../../../domain/dates';
import { formatRest, intervalPlanFor } from '../../../domain/timer';
import { blockStyle } from '../../blocks';
import { BlockBadge, Button, Chip, EmptyState, Field, Icon, Sheet } from '../../components';
import { useSettings } from '../../hooks';
import { useNav, useScreenTitle } from '../../nav';
import { RestSheet } from './RestSheet';
import { ResultSheet } from './ResultSheet';
import { SetsSheet } from './SetsSheet';
import { TimerBar } from './TimerBar';
import { useSessionTimer } from './useSessionTimer';

/** Registro de una sesión (R4): en curso o ya finalizada (para revisar o corregir). */
export function SessionScreen() {
  const { route } = useNav();
  const sessionId = route.params?.sessionId as number;
  const session = useLiveQuery(async () => (await db.sessions.get(sessionId)) ?? null, [sessionId]);
  const dayId = session?.dayId;
  const day = useLiveQuery(async () => (dayId === undefined ? undefined : ((await db.days.get(dayId)) ?? null)), [dayId]);
  useScreenTitle(session && day ? `${day.name} · S${session.number}` : undefined);

  if (session === null) return <EmptyState icon="dumbbell" title="Esta sesión ya no existe" />;
  if (day === null) return <EmptyState icon="dumbbell" title="El día de esta sesión ya no existe" />;
  if (!session || !day) return null;
  return <SessionView session={session} day={day} />;
}

function SessionView({ session, day }: { session: Session; day: Day }) {
  const { back } = useNav();
  const settings = useSettings();
  const timer = useSessionTimer();
  const daySessions = useLiveQuery(() => listDaySessions(day.id!), [day.id]) ?? [];
  const finished = session.finishedAt !== undefined;

  const [changing, setChanging] = useState<PlanItem>();
  const [detailing, setDetailing] = useState<PlanItem>();
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [editingRest, setEditingRest] = useState(false);
  const [notes, setNotes] = useState(session.notes ?? '');

  const save = (result: ItemResult) => saveResult(session.id!, result);
  const rest = { betweenSets: settings.restBetweenSetsSec, betweenExercises: settings.restBetweenExercisesSec };

  /** Descanso automático (R4.6.2); no en sesiones ya finalizadas que se están corrigiendo. */
  function startRest(kind: RestKind, item: PlanItem) {
    if (finished) return;
    timer.startRest(restSeconds(kind, item, rest), kind === 'sets' ? 'Descanso entre series' : 'Descanso entre ejercicios');
  }

  function tapOk(item: PlanItem) {
    const next = toggleOk(resultFor(session, item), item);
    void save(next);
    if (next.status === 'done') startRest('exercises', item);
  }

  async function finish() {
    await updateSessionInfo(session.id!, { notes: notes.trim() || undefined });
    await finishSession(session.id!);
    timer.stop();
    window.scrollTo(0, 0);
  }

  async function remove() {
    await deleteSession(session.id!);
    back();
  }

  return (
    <div className="stack">
      <TimerBar timer={timer} />

      {finished ? (
        <>
          <SessionSummaryCard session={session} day={day} daySessions={daySessions} />
          <Field label="Fecha">
            <input
              className="input"
              type="date"
              value={session.date}
              onChange={(e) => e.target.value && updateSessionInfo(session.id!, { date: e.target.value })}
            />
          </Field>
        </>
      ) : (
        <p className="muted">Empezada a las {timeOfDay(session.startedAt)}. Cada toque se guarda al momento.</p>
      )}

      {groupByBlock(day.items).map((group, i) => (
        <section key={`${group.block}-${i}`} className={`block-group block--${blockStyle(group.block).color} stack-sm`}>
          <BlockBadge name={group.block} />
          {group.items.map((item) => (
            <SessionItemCard
              key={item.uid}
              item={item}
              result={resultFor(session, item)}
              previous={previousResult(daySessions, session, item)}
              onToggleOk={() => tapOk(item)}
              onChange={() => setChanging(item)}
              onSets={() => setDetailing(item)}
              onInterval={
                !finished && intervalPlanFor(item.prescription)
                  ? () => timer.startInterval(intervalPlanFor(item.prescription)!, item.name)
                  : undefined
              }
            />
          ))}
        </section>
      ))}

      <Field label="Nota de la sesión">
        <textarea
          className="input"
          rows={2}
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
          onBlur={() => updateSessionInfo(session.id!, { notes: notes.trim() || undefined })}
        />
      </Field>

      {finished ? (
        <div className="row">
          <Button variant="danger" block onClick={() => setConfirmDelete(true)}>
            Eliminar sesión
          </Button>
          <Button variant="primary" block onClick={back}>
            Listo
          </Button>
        </div>
      ) : (
        <>
          <div className="card rest-card">
            <span>
              <strong>Descansos</strong>
              <small>
                {formatRest(rest.betweenSets)} entre series · {formatRest(rest.betweenExercises)} entre ejercicios
              </small>
            </span>
            <Button size="sm" onClick={() => setEditingRest(true)}>
              Cambiar
            </Button>
          </div>
          <Button icon="timer" block onClick={() => timer.startRest(rest.betweenExercises, 'Descanso entre ejercicios')}>
            Descanso {formatRest(rest.betweenExercises)}
          </Button>
          <div className="row">
            <Button variant="danger" block onClick={() => setConfirmDelete(true)}>
              Descartar
            </Button>
            <Button variant="primary" icon="check" block onClick={finish}>
              Finalizar sesión
            </Button>
          </div>
        </>
      )}

      {changing && (
        <ResultSheet
          item={changing}
          result={resultFor(session, changing)}
          kbSequence={settings.kbSequence}
          onClose={() => setChanging(undefined)}
          onSave={(result) => {
            void save(result);
            setChanging(undefined);
          }}
        />
      )}

      {detailing && (
        <SetsSheet
          item={detailing}
          result={resultFor(session, detailing)}
          onSave={save}
          onSetDone={(kind) => startRest(kind, detailing)}
          onClose={() => setDetailing(undefined)}
          timer={<TimerBar timer={timer} />}
        />
      )}

      {editingRest && <RestSheet settings={settings} onClose={() => setEditingRest(false)} />}

      <Sheet
        open={confirmDelete}
        title={finished ? '¿Eliminar la sesión?' : '¿Descartar la sesión?'}
        onClose={() => setConfirmDelete(false)}
        footer={
          <>
            <Button onClick={() => setConfirmDelete(false)}>Cancelar</Button>
            <Button variant="danger" onClick={remove}>
              {finished ? 'Eliminar' : 'Descartar'}
            </Button>
          </>
        }
      >
        <p>Se borra todo lo registrado en esta sesión. No se puede deshacer.</p>
      </Sheet>
    </div>
  );
}

interface SessionItemCardProps {
  item: PlanItem;
  result: ItemResult;
  previous?: PreviousResult;
  onToggleOk: () => void;
  onChange: () => void;
  onSets: () => void;
  onInterval?: () => void;
}

function SessionItemCard({ item, result, previous, onToggleOk, onChange, onSets, onInterval }: SessionItemCardProps) {
  // Activo siempre que esté hecho, con OK o completando las series (R4.5.2).
  const okActive = result.status === 'done';
  const recorded = formatResult(result);
  const doneSets = result.sets?.filter((s) => s.done).length ?? 0;
  const load = formatLoad(item.baseLoad) || item.baseLoadText;
  return (
    <article className={`card item-card session-item session-item--${result.status}`} aria-label={item.name}>
      <h3>{item.name}</h3>
      <div className="row wrap">
        {formatPrescription(item.prescription).map((c) => (
          <Chip key={c}>{c}</Chip>
        ))}
        {load && (
          <span className="item-load">
            <Icon name="weight" size={15} />
            {load}
          </span>
        )}
      </div>
      {previous && (
        <p className="muted">
          Anterior: S{previous.session.number} · {formatResult(previous.result)}
        </p>
      )}
      {result.status !== 'pending' && recorded !== 'ok' && (
        <p className="session-item__result">
          {result.status === 'done' ? `Registrado: ${recorded}` : recorded[0].toUpperCase() + recorded.slice(1)}
        </p>
      )}
      <div className="session-item__actions">
        <Button variant={okActive ? 'success' : 'secondary'} icon="check" aria-pressed={okActive} onClick={onToggleOk}>
          OK
        </Button>
        <Button onClick={onChange}>Cambiar</Button>
        <Button icon="list" onClick={onSets}>
          Series{result.sets?.length ? ` ${doneSets}/${result.sets.length}` : ''}
        </Button>
        {onInterval && (
          <Button icon="play" onClick={onInterval}>
            {item.prescription.emomMin ? 'EMOM' : 'Intervalos'}
          </Button>
        )}
      </div>
    </article>
  );
}

function SessionSummaryCard({ session, day, daySessions }: { session: Session; day: Day; daySessions: Session[] }) {
  const history = useLiveQuery(() => sessionsWithExercises(session.exerciseIds), [session.exerciseIds.join(',')]) ?? [];
  const summary = summarizeSession(session, day.items, daySessions, history);
  const duration = summary.durationMin !== undefined && summary.durationMin <= 300 ? summary.durationMin : undefined;
  return (
    <section className="card summary stack-sm" aria-label="Resumen de la sesión">
      <h2>Sesión finalizada</h2>
      <div className="row wrap">
        <Chip tone="ok">{summary.done} hechos</Chip>
        {summary.partial > 0 && <Chip tone="warn">{summary.partial} parciales</Chip>}
        {summary.skipped > 0 && <Chip>{summary.skipped} salteados</Chip>}
        {summary.pending > 0 && <Chip>{summary.pending} sin registrar</Chip>}
        {duration !== undefined && <span className="muted">{duration} min</span>}
      </div>
      {summary.records.map((r) => (
        <p key={r.uid}>
          🏆 Récord en {r.name}: {formatKg(r.kg)} kg
        </p>
      ))}
      {summary.increases.map((r) => (
        <p key={r.uid}>
          ↑ {r.name}: {formatKg(r.from)} → {formatKg(r.to)} kg
        </p>
      ))}
    </section>
  );
}
