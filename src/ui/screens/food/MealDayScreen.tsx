import { useLiveQuery } from 'dexie-react-hooks';
import { useState } from 'react';
import { db } from '../../../data/db';
import { listAllEntries, listDayEntries, listEntriesBetween, saveDayNote } from '../../../data/repo/meals';
import type { Meal, MealEntry } from '../../../data/types';
import { addDays, relativeDayLabel, shortDate, toISODate, weekStart } from '../../../domain/dates';
import { byMeal, MEALS } from '../../../domain/meals';
import { formatProtein, totalProtein } from '../../../domain/protein';
import { Button, Field, ProgressBar, Segmented } from '../../components';
import { useFoods, useProteinTargetG, useSessionState } from '../../hooks';
import { useNav } from '../../nav';
import { DayProteinCounter } from '../checkin/DayProteinCounter';
import { EntrySheet } from './EntrySheet';
import { MealMenuSheet } from './MealMenuSheet';
import { MealSection } from './MealSection';

/** Comidas: registro del día en texto libre, sin calorías (R7, R7.9), y vista semanal (R8.1). */
export function MealDayScreen() {
  const { push } = useNav();
  const today = toISODate();
  const [date, setDate] = useSessionState('meals.date', today);
  const [view, setView] = useSessionState('meals.view', 'day');

  return (
    <div className="stack">
      <div className="row">
        <Segmented
          label="Vista de comidas"
          options={[
            { value: 'day', label: 'Día' },
            { value: 'week', label: 'Semana' },
          ]}
          value={view === 'week' ? 'week' : 'day'}
          onChange={setView}
        />
        <Button variant="ghost" icon="search" aria-label="Buscar en el historial" onClick={() => push({ screen: 'mealSearch' })} />
      </div>
      {view === 'week' ? (
        <WeekView
          date={date}
          today={today}
          onOpenDay={(d) => {
            setDate(d);
            setView('day');
          }}
          onChangeDate={setDate}
        />
      ) : (
        <DayView key={date} date={date} today={today} onChangeDate={setDate} />
      )}
    </div>
  );
}

function DateNav({ label, onPrev, onNext, nextDisabled }: { label: string; onPrev: () => void; onNext: () => void; nextDisabled?: boolean }) {
  return (
    <div className="month-nav">
      <Button variant="ghost" icon="back" aria-label="Anterior" onClick={onPrev} />
      <h2>{label}</h2>
      <Button variant="ghost" icon="chevron" aria-label="Siguiente" disabled={nextDisabled} onClick={onNext} />
    </div>
  );
}

function DayView({ date, today, onChangeDate }: { date: string; today: string; onChangeDate: (d: string) => void }) {
  const data = useLiveQuery(async () => {
    const [entries, history, note] = await Promise.all([listDayEntries(date), listAllEntries(), db.dayNotes.get(date)]);
    return { entries, history, note };
  }, [date]);
  const [editing, setEditing] = useState<MealEntry>();
  const [menu, setMenu] = useState<Meal>();
  const [note, setNote] = useState<string>();
  const foods = useFoods();
  const target = useProteinTargetG();

  if (!data || !foods) return null;
  const groups = byMeal(data.entries);
  const noteValue = note ?? data.note?.text ?? '';

  return (
    <>
      <DateNav label={relativeDayLabel(date, today)} onPrev={() => onChangeDate(addDays(date, -1))} onNext={() => onChangeDate(addDays(date, 1))} nextDisabled={date >= today} />

      {MEALS.map((m) => (
        <MealSection
          key={m.id}
          date={date}
          today={today}
          meal={m.id}
          entries={groups[m.id]}
          history={data.history}
          foods={foods}
          onEdit={setEditing}
          onMenu={() => setMenu(m.id)}
        />
      ))}

      <ProteinEstimate total={totalProtein(data.entries, foods)} target={target} />

      <section className="card">
        <DayProteinCounter date={date} />
      </section>

      <Field label="Nota del día">
        <textarea
          className="input"
          rows={2}
          placeholder="p. ej. cumpleaños, comí afuera"
          value={noteValue}
          onChange={(e) => {
            // Se guarda al escribir: un blur no siempre llega antes de cambiar de pantalla en iOS.
            setNote(e.target.value);
            void saveDayNote(date, e.target.value);
          }}
        />
      </Field>

      {editing && <EntrySheet key={editing.id} entry={editing} onClose={() => setEditing(undefined)} />}
      {menu && <MealMenuSheet date={date} today={today} meal={menu} entries={groups[menu]} onClose={() => setMenu(undefined)} />}
    </>
  );
}

/** Total estimado del día contra el objetivo en gramos (R13.6, R13.7, R13.10). */
function ProteinEstimate({ total, target }: { total: { grams: number; unknown: number }; target: number }) {
  const grams = Math.round(total.grams);
  return (
    <section className="card stack-sm" aria-label="Proteína estimada">
      <ProgressBar
        label="Proteína estimada"
        value={grams}
        max={target}
        tone={grams >= target ? 'ok' : 'accent'}
        caption={`≈ ${grams} / ${target} g${total.unknown ? ` + ${total.unknown} sin dato` : ''}`}
      />
      <small className="muted">
        Estimación orientativa según valores promedio.{total.unknown > 0 && ' Tocá una comida con «?» para completarla.'}
      </small>
    </section>
  );
}

function WeekView({ date, today, onOpenDay, onChangeDate }: { date: string; today: string; onOpenDay: (d: string) => void; onChangeDate: (d: string) => void }) {
  const monday = weekStart(date);
  const days = Array.from({ length: 7 }, (_, i) => addDays(monday, i));
  const entries = useLiveQuery(() => listEntriesBetween(days[0], days[6]), [monday]);
  const foods = useFoods();
  if (!entries || !foods) return null;

  return (
    <>
      <DateNav
        label={`Semana del ${shortDate(monday)}`}
        onPrev={() => onChangeDate(addDays(monday, -7))}
        onNext={() => onChangeDate(addDays(monday, 7))}
        nextDisabled={days[6] >= today}
      />
      {days.map((d) => {
        const dayEntries = entries.filter((e) => e.date === d);
        const groups = byMeal(dayEntries);
        const meals = MEALS.filter((m) => groups[m.id].length);
        return (
          <button key={d} type="button" className="card week-day" disabled={d > today} onClick={() => onOpenDay(d)}>
            <span className="week-day__head">
              <strong>{relativeDayLabel(d, today)}</strong>
              {dayEntries.length > 0 && <span className="muted">{formatProtein(totalProtein(dayEntries, foods).grams)} prot.</span>}
            </span>
            {meals.length ? (
              meals.map((m) => (
                <span key={m.id} className="week-day__meal">
                  <span className="muted">{m.label}:</span> {groups[m.id].map((e) => e.text).join(', ')}
                </span>
              ))
            ) : (
              <span className="muted">{d > today ? '—' : 'Sin registros'}</span>
            )}
          </button>
        );
      })}
    </>
  );
}
