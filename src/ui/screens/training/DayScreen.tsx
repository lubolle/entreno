import { useLiveQuery } from 'dexie-react-hooks';
import { useState } from 'react';
import { db } from '../../../data/db';
import { deleteDay } from '../../../data/repo/days';
import { monthLabel } from '../../../domain/dates';
import { Button, EmptyState, Icon, Sheet } from '../../components';
import { useNav, useScreenTitle } from '../../nav';
import { ImportDaySheet } from './ImportDaySheet';
import { PlanItemList } from './PlanItemList';

/** Un día del plan agrupado por bloque (R3.2, R3.3). */
export function DayScreen() {
  const { route, push, back } = useNav();
  const dayId = route.params?.dayId as number;
  // null = no existe (eliminado); undefined = cargando.
  const day = useLiveQuery(async () => (await db.days.get(dayId)) ?? null, [dayId]);
  const sessionCount = useLiveQuery(() => db.sessions.where('dayId').equals(dayId).count(), [dayId]) ?? 0;
  const [reimporting, setReimporting] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  useScreenTitle(day?.name);

  if (day === undefined) return null;
  if (day === null) return <EmptyState icon="dumbbell" title="Este día ya no existe" />;

  async function remove() {
    await deleteDay(dayId);
    setConfirmDelete(false);
    back();
  }

  return (
    <div className="stack">
      <p className="muted">
        {monthLabel(day.month)} · {day.items.length} ejercicios
      </p>

      <PlanItemList items={day.items} />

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
