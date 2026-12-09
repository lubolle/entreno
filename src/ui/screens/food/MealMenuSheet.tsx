import { useLiveQuery } from 'dexie-react-hooks';
import { useState } from 'react';
import { db } from '../../../data/db';
import { addEntries, copyMeal, deleteFavorite, listFavorites, saveFavorite } from '../../../data/repo/meals';
import type { Meal, MealEntry } from '../../../data/types';
import { addDays, relativeDayLabel } from '../../../domain/dates';
import { mealLabel } from '../../../domain/meals';
import { Button, Field, Sheet } from '../../components';

interface MealMenuSheetProps {
  date: string;
  today: string;
  meal: Meal;
  entries: MealEntry[];
  onClose: () => void;
}

/** Opciones de una comida: copiar de otro día (R7.6) y favoritas (R7.7). */
export function MealMenuSheet({ date, today, meal, entries, onClose }: MealMenuSheetProps) {
  const label = mealLabel(meal);
  const [fromDate, setFromDate] = useState(addDays(date, -1));
  const [favName, setFavName] = useState(`${label} de siempre`);
  const source = useLiveQuery(() => db.mealEntries.where('[date+meal]').equals([fromDate, meal]).sortBy('order'), [fromDate, meal]) ?? [];
  const favorites = useLiveQuery(listFavorites) ?? [];
  // Primero las favoritas de esta comida.
  const sorted = [...favorites].sort((a, b) => Number(b.meal === meal) - Number(a.meal === meal));

  async function copy() {
    await copyMeal(fromDate, date, meal);
    onClose();
  }

  async function load(texts: string[]) {
    await addEntries(date, meal, texts);
    onClose();
  }

  async function saveFav() {
    await saveFavorite(favName, meal, entries.map((e) => e.text));
    onClose();
  }

  return (
    <Sheet open tall title={label} onClose={onClose}>
      <section className="stack-sm" aria-label="Copiar de otro día">
        <h3 className="section-title">Copiar de otro día</h3>
        <Field label="Día">
          <input className="input" type="date" max={today} value={fromDate} onChange={(e) => e.target.value && setFromDate(e.target.value)} />
        </Field>
        {source.length ? (
          <p className="muted">
            {relativeDayLabel(fromDate, today)}: {source.map((e) => e.text).join(', ')}
          </p>
        ) : (
          <p className="muted">Ese día no tiene {label.toLowerCase()} registrado.</p>
        )}
        <Button disabled={!source.length || fromDate === date} onClick={copy}>
          Copiar {source.length || ''} {source.length === 1 ? 'entrada' : 'entradas'}
        </Button>
      </section>

      <section className="stack-sm" aria-label="Favoritas">
        <h3 className="section-title">Favoritas</h3>
        {sorted.length === 0 && <p className="muted">Todavía no guardaste comidas favoritas.</p>}
        {sorted.map((f) => (
          <div key={f.id} className="card favorite">
            <span>
              <strong>{f.name}</strong>
              <small>{f.entries.join(', ')}</small>
            </span>
            <span className="row">
              <Button size="sm" variant="primary" onClick={() => load(f.entries)}>
                Cargar
              </Button>
              <Button size="sm" variant="ghost" icon="trash" aria-label={`Eliminar favorita ${f.name}`} onClick={() => deleteFavorite(f.id!)} />
            </span>
          </div>
        ))}
        {entries.length > 0 && (
          <div className="row">
            <input className="input" aria-label="Nombre de la favorita" value={favName} onChange={(e) => setFavName(e.target.value)} />
            <Button disabled={!favName.trim()} onClick={saveFav}>
              Guardar como favorita
            </Button>
          </div>
        )}
      </section>
    </Sheet>
  );
}
