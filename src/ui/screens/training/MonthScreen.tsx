import { useLiveQuery } from 'dexie-react-hooks';
import { useState } from 'react';
import { listDays } from '../../../data/repo/days';
import { db } from '../../../data/db';
import { dayStats, getActiveSession, type DayStats } from '../../../data/repo/sessions';
import type { Day } from '../../../data/types';
import { monthLabel, shiftMonth, shortDate, timeOfDay, toMonth } from '../../../domain/dates';
import { blocksOf } from '../../../domain/plan';
import { BlockBadge, Button, EmptyState, Icon } from '../../components';
import { useSessionState } from '../../hooks';
import { useNav } from '../../nav';
import { ImportDaySheet } from './ImportDaySheet';

function statsLabel(stats: DayStats | undefined): string {
  if (!stats?.count) return 'Sin sesiones todavía';
  const sessions = `${stats.count} ${stats.count === 1 ? 'sesión' : 'sesiones'}`;
  return stats.lastDate ? `${sessions} · última ${shortDate(stats.lastDate)}` : sessions;
}

function DayCard({ day, stats, onOpen }: { day: Day; stats?: DayStats; onOpen: () => void }) {
  return (
    <button type="button" className="card day-card" onClick={onOpen}>
      <span className="day-card__head">
        <h3>{day.name}</h3>
        <Icon name="chevron" />
      </span>
      <span className="row wrap">
        {blocksOf(day.items).map((b) => (
          <BlockBadge key={b} name={b} />
        ))}
      </span>
      <span className="muted">
        {day.items.length} ejercicios · {statsLabel(stats)}
      </span>
    </button>
  );
}

/** Inicio de Entreno: días del plan del mes (R3.1, R3.5). */
export function MonthScreen() {
  const { push } = useNav();
  const [month, setMonth] = useSessionState('entreno.month', toMonth());
  const [importing, setImporting] = useState(false);

  const days = useLiveQuery(() => listDays(month), [month]);
  const stats = useLiveQuery(() => dayStats((days ?? []).map((d) => d.id!)), [days]);
  const active = useLiveQuery(async () => {
    const session = await getActiveSession();
    return session && { session, day: await db.days.get(session.dayId) };
  });

  const openDay = (id: number) => push({ screen: 'day', params: { dayId: id } });

  return (
    <div className="stack">
      {active && (
        <button
          type="button"
          className="card active-session"
          onClick={() => push({ screen: 'session', params: { sessionId: active.session.id } })}
        >
          <span>
            <strong>Sesión en curso</strong>
            <small>
              {active.day?.name ?? 'Día eliminado'} · S{active.session.number} · empezada {timeOfDay(active.session.startedAt)}
            </small>
          </span>
          <span className="active-session__cta">
            Continuar <Icon name="chevron" size={18} />
          </span>
        </button>
      )}

      <div className="month-nav">
        <Button variant="ghost" icon="back" aria-label="Mes anterior" onClick={() => setMonth(shiftMonth(month, -1))} />
        <h2>{monthLabel(month)}</h2>
        <Button variant="ghost" icon="chevron" aria-label="Mes siguiente" onClick={() => setMonth(shiftMonth(month, 1))} />
      </div>

      {days && days.length === 0 && (
        <EmptyState icon="dumbbell" title="No hay días cargados en este mes">
          Importá cada día de tu rutina desde un CSV y lo vas a ver acá, agrupado por bloque.
        </EmptyState>
      )}

      {days?.map((day) => (
        <DayCard key={day.id} day={day} stats={stats?.get(day.id!)} onOpen={() => openDay(day.id!)} />
      ))}

      {days && (
        <Button variant="primary" icon="plus" block onClick={() => setImporting(true)}>
          Importar día
        </Button>
      )}

      <ImportDaySheet
        open={importing}
        month={month}
        onClose={() => setImporting(false)}
        onSaved={(id) => {
          setImporting(false);
          openDay(id);
        }}
      />
    </div>
  );
}
