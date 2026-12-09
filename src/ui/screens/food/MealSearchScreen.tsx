import { useLiveQuery } from 'dexie-react-hooks';
import { useState } from 'react';
import { listAllEntries } from '../../../data/repo/meals';
import { relativeDayLabel, toISODate } from '../../../domain/dates';
import { mealLabel, searchEntries } from '../../../domain/meals';
import { Field } from '../../components';
import { useSessionState } from '../../hooks';
import { useNav } from '../../nav';

/** "¿Cuándo comí pescado?" (R8.2). Tocar un resultado abre ese día. */
export function MealSearchScreen() {
  const { back } = useNav();
  const today = toISODate();
  const entries = useLiveQuery(listAllEntries) ?? [];
  const [query, setQuery] = useState('');
  const [, setDate] = useSessionState('meals.date', today);
  const [, setView] = useSessionState('meals.view', 'day');
  const hits = searchEntries(query, entries);

  function open(date: string) {
    setDate(date);
    setView('day');
    back();
  }

  return (
    <div className="stack">
      <Field label="Buscar comida">
        <input className="input" type="search" autoFocus value={query} onChange={(e) => setQuery(e.target.value)} />
      </Field>
      {query.trim() && (
        <p className="muted">
          {hits.length ? `${hits.length} ${hits.length === 1 ? 'resultado' : 'resultados'}` : 'Sin resultados'}
        </p>
      )}
      {hits.length > 0 && (
        <ul className="list">
          {hits.map((h) => (
            <li key={`${h.date}-${h.meal}`}>
              <button type="button" className="list__row" onClick={() => open(h.date)}>
                <span>
                  <strong>
                    {relativeDayLabel(h.date, today)} · {mealLabel(h.meal)}
                  </strong>
                  <small>{h.texts.join(', ')}</small>
                </span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
