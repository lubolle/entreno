import { useLiveQuery } from 'dexie-react-hooks';
import { useState } from 'react';
import { db } from '../../../data/db';
import { deleteDay } from '../../../data/repo/days';
import { deleteSession, getActiveSession, listDaySessions, startSession } from '../../../data/repo/sessions';
import type { Session } from '../../../data/types';
import { monthLabel, shortDate } from '../../../domain/dates';
import { csvFileName, dayCsvRows, toCsvFile } from '../../../domain/exportCsv';
import { resultFor } from '../../../domain/session';
import { Button, EmptyState, Icon, Segmented, Sheet } from '../../components';
import { downloadFile } from '../../download';
import { useSessionState, useSettings } from '../../hooks';
import { useNav, useScreenTitle } from '../../nav';
import { ImportDaySheet } from './ImportDaySheet';
import { PlanItemList } from './PlanItemList';
import { SessionGrid } from './SessionGrid';

/** Un día del plan agrupado por bloque (R3.2, R3.3). */
export function DayScreen() {
  const { route, push, back } = useNav();
  const dayId = route.params?.dayId as number;
  // null = no existe (eliminado); undefined = cargando.
  const day = useLiveQuery(async () => (await db.days.get(dayId)) ?? null, [dayId]);
  const sessions = useLiveQuery(() => listDaySessions(dayId), [dayId]) ?? [];
  const active = useLiveQuery(async () => (await getActiveSession()) ?? null);
  const settings = useSettings();
  const [view, setView] = useSessionState('day.view', 'list');
  const [reimporting, setReimporting] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [conflict, setConflict] = useState<Session>();
  useScreenTitle(day?.name);
  const sessionCount = sessions.length;

  if (day === undefined) return null;
  if (day === null) return <EmptyState icon="dumbbell" title="Este día ya no existe" />;

  async function remove() {
    await deleteDay(dayId);
    setConfirmDelete(false);
    back();
  }

  const openSession = (sessionId: number) => push({ screen: 'session', params: { sessionId } });

  async function start() {
    if (active) return setConflict(active);
    openSession(await startSession(dayId));
  }

  async function discardAndStart() {
    if (conflict) await deleteSession(conflict.id!);
    setConflict(undefined);
    openSession(await startSession(dayId));
  }

  const activeHere = active && active.dayId === dayId ? active : undefined;

  return (
    <div className="stack">
      <p className="muted">
        {monthLabel(day.month)} · {day.items.length} ejercicios
      </p>

      {activeHere ? (
        <Button variant="primary" icon="play" block onClick={() => openSession(activeHere.id!)}>
          Continuar sesión S{activeHere.number}
        </Button>
      ) : (
        <Button variant="primary" icon="play" block disabled={active === undefined} onClick={start}>
          Empezar sesión
        </Button>
      )}

      <Segmented
        label="Vista"
        options={[
          { value: 'list', label: 'Lista' },
          { value: 'grid', label: 'Grilla' },
        ]}
        value={view === 'grid' ? 'grid' : 'list'}
        onChange={setView}
      />

      {view === 'grid' ? (
        <SessionGrid day={day} sessions={sessions} minColumns={settings.sessionColumns} onOpen={openSession} />
      ) : (
        <>
          <PlanItemList items={day.items} />
          {sessions.length > 0 && (
            <section className="stack-sm">
              <h3 className="section-title">Sesiones</h3>
              <ul className="list">
                {sessions.map((s) => {
                  const done = day.items.filter((i) => resultFor(s, i).status === 'done').length;
                  return (
                    <li key={s.id}>
                      <button type="button" className="list__row" onClick={() => openSession(s.id!)}>
                        <span>
                          <strong>
                            S{s.number} · {shortDate(s.date)}
                          </strong>
                          <small>
                            {s.finishedAt === undefined ? 'En curso · ' : ''}
                            {done}/{day.items.length} hechos
                          </small>
                        </span>
                        <Icon name="chevron" />
                      </button>
                    </li>
                  );
                })}
              </ul>
            </section>
          )}
        </>
      )}

      <ul className="list">
        <li>
          <button type="button" className="list__row" onClick={() => push({ screen: 'dayEdit', params: { dayId } })}>
            <span className="row">
              <Icon name="edit" />
              Editar día
            </span>
            <Icon name="chevron" />
          </button>
        </li>
        <li>
          <button type="button" className="list__row" onClick={() => setReimporting(true)}>
            <span className="row">
              <Icon name="upload" />
              Reimportar CSV
            </span>
          </button>
        </li>
        <li>
          <button
            type="button"
            className="list__row"
            onClick={() =>
              downloadFile(csvFileName(day.month, day.name), toCsvFile(dayCsvRows(day, sessions, settings.sessionColumns)))
            }
          >
            <span className="row">
              <Icon name="download" />
              Exportar CSV
            </span>
          </button>
        </li>
        <li>
          <button type="button" className="list__row list__row--danger" onClick={() => setConfirmDelete(true)}>
            <span className="row">
              <Icon name="trash" />
              Eliminar día
            </span>
          </button>
        </li>
      </ul>

      <ImportDaySheet
        open={reimporting}
        month={day.month}
        replaceDay={day}
        onClose={() => setReimporting(false)}
        onSaved={() => setReimporting(false)}
      />

      <Sheet
        open={conflict !== undefined}
        title="Hay una sesión en curso"
        onClose={() => setConflict(undefined)}
        footer={
          <>
            <Button variant="danger" onClick={discardAndStart}>
              Descartarla y empezar
            </Button>
            <Button variant="primary" onClick={() => conflict && openSession(conflict.id!)}>
              Continuarla
            </Button>
          </>
        }
      >
        <p>Solo puede haber una sesión en curso. Podés continuarla o descartarla (se borra lo registrado) y empezar esta.</p>
      </Sheet>

      <Sheet
        open={confirmDelete}
        title={`¿Eliminar ${day.name}?`}
        onClose={() => setConfirmDelete(false)}
        footer={
          <>
            <Button onClick={() => setConfirmDelete(false)}>Cancelar</Button>
            <Button variant="danger" onClick={remove}>
              Eliminar
            </Button>
          </>
        }
      >
        <p>
          {sessionCount > 0
            ? `Se eliminan el día y sus ${sessionCount} ${sessionCount === 1 ? 'sesión registrada' : 'sesiones registradas'}.`
            : 'Se elimina el día del plan.'}{' '}
          No se puede deshacer.
        </p>
      </Sheet>
    </div>
  );
}
