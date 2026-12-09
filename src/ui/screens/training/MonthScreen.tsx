import { useLiveQuery } from 'dexie-react-hooks';
import { useState } from 'react';
import { listDays } from '../../../data/repo/days';
import { db } from '../../../data/db';
import { getActiveSession, sessionsForDays } from '../../../data/repo/sessions';
import type { Day } from '../../../data/types';
import { csvFileName, monthCsvRows, toCsvFile } from '../../../domain/exportCsv';
import { dayProgress, type DayProgress } from '../../../domain/metrics';
import { monthLabel, shiftMonth, shortDate, timeOfDay, toMonth } from '../../../domain/dates';
import { blocksOf } from '../../../domain/plan';
import { downloadFile } from '../../download';
import { BlockBadge, Button, EmptyState, Icon, ProgressBar } from '../../components';
import { useSessionState, useSettings } from '../../hooks';
import { useNav } from '../../nav';
import { TodayChips } from '../body/TodayChips';
import { BackupReminder } from '../settings/Backup';
import { ImportDaySheet } from './ImportDaySheet';

function statsLabel(progress: DayProgress): string {
  if (!progress.sessions) return 'Sin sesiones todavía';
  const sessions = `${progress.sessions} ${progress.sessions === 1 ? 'sesión' : 'sesiones'}`;
  return progress.lastDate ? `${sessions} · última ${shortDate(progress.lastDate)}` : sessions;
}

function DayCard({ day, progress, onOpen }: { day: Day; progress: DayProgress; onOpen: () => void }) {
  const percent = progress.total ? Math.round((progress.done / progress.total) * 100) : 0;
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
        {day.items.length} ejercicios · {statsLabel(progress)}
      </span>
      {progress.total > 0 && (
        <ProgressBar label="Ejercicios completados" value={progress.done} max={progress.total} caption={`${percent} %`} tone="ok" />
      )}
    </button>
  );
}

/** Inicio de Entreno: días del plan del mes (R3.1, R3.5). */
export function MonthScreen() {
  const { push } = useNav();
  const [month, setMonth] = useSessionState('entreno.month', toMonth());
  const [importing, setImporting] = useState(false);

  // Días y sesiones juntos, para no mostrar ni exportar días sin sus sesiones mientras cargan.
  const data = useLiveQuery(async () => {
    const days = await listDays(month);
    return { days, sessions: await sessionsForDays(days.map((d) => d.id!)) };
  }, [month]);
  const days = data?.days;
  const sessions = data?.sessions ?? [];
  const settings = useSettings();
  const active = useLiveQuery(async () => {
    const session = await getActiveSession();
    return session && { session, day: await db.days.get(session.dayId) };
  });

  const openDay = (id: number) => push({ screen: 'day', params: { dayId: id } });

  return (
    <div className="stack">
      <TodayChips />
      <BackupReminder />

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
        <DayCard key={day.id} day={day} progress={dayProgress(day, sessions)} onOpen={() => openDay(day.id!)} />
      ))}

      {days && (
        <Button variant="primary" icon="plus" block onClick={() => setImporting(true)}>
          Importar día
        </Button>
      )}

      {days && days.length > 0 && (
        <div className="row">
          <Button icon="chart" block onClick={() => push({ screen: 'review', params: { month } })}>
            Revisión del mes
          </Button>
          <Button
            icon="download"
            block
            onClick={() => downloadFile(csvFileName(month), toCsvFile(monthCsvRows(days, sessions, settings.sessionColumns)))}
          >
            Exportar mes
          </Button>
        </div>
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
