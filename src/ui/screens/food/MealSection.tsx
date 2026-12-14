import { useState, type FormEvent } from 'react';
import { addEntries } from '../../../data/repo/meals';
import type { Food, Meal, MealEntry } from '../../../data/types';
import { mealLabel, suggest } from '../../../domain/meals';
import { estimateEntry, formatProtein, totalProtein } from '../../../domain/protein';
import { Button } from '../../components';

interface MealSectionProps {
  date: string;
  today: string;
  meal: Meal;
  entries: MealEntry[];
  /** Historial completo, para autocompletar. */
  history: MealEntry[];
  /** Alimentos estándar, para estimar la proteína (R13). */
  foods: Food[];
  onEdit: (entry: MealEntry) => void;
  onMenu: () => void;
}

/** Una comida del día: sus entradas y un campo para agregar con autocompletado (R7.2–R7.4). */
export function MealSection({ date, today, meal, entries, history, foods, onEdit, onMenu }: MealSectionProps) {
  const label = mealLabel(meal);
  const [text, setText] = useState('');
  const [focused, setFocused] = useState(false);
  const current = new Set(entries.map((e) => e.key));
  const suggestions = focused ? suggest(text, history, today, 6).filter((s) => !current.has(s.key)) : [];

  // Se limpia antes de guardar: así un blur durante el guardado no agrega la entrada dos veces.
  function add(value: string) {
    if (!value.trim()) return;
    setText('');
    void addEntries(date, meal, [value]);
  }

  function submit(e: FormEvent) {
    e.preventDefault();
    add(text);
  }

  return (
    <section className="card meal" aria-label={label}>
      <header className="meal__header">
        <h2>{label}</h2>
        {entries.length > 0 && <span className="meal__subtotal muted">{formatProtein(totalProtein(entries, foods).grams)}</span>}
        <Button variant="ghost" size="sm" icon="more" aria-label={`Opciones de ${label}`} onClick={onMenu} />
      </header>

      {entries.length > 0 && (
        <ul className="meal__entries">
          {entries.map((entry) => {
            const est = estimateEntry(entry, foods);
            return (
              <li key={entry.id}>
                <button type="button" onClick={() => onEdit(entry)}>
                  <span>{entry.text}</span>
                  <small className={est.unknown ? 'meal__protein meal__protein--unknown' : 'meal__protein'}>
                    {est.unknown && !est.grams ? '? g' : `${formatProtein(est.grams)}${est.unknown ? ' + ?' : ''}`}
                  </small>
                </button>
              </li>
            );
          })}
        </ul>
      )}

      <form className="meal__add" onSubmit={submit}>
        <input
          className="input"
          placeholder="Agregar…"
          aria-label={`Agregar a ${label}`}
          enterKeyHint="done"
          autoComplete="off"
          value={text}
          onChange={(e) => setText(e.target.value)}
          onFocus={() => setFocused(true)}
          onBlur={() => {
            setFocused(false);
            // Al tocar fuera o cambiar de pantalla, lo escrito se guarda igual (no hace falta "Listo").
            add(text);
          }}
        />
        {text.trim() && <Button type="submit" variant="primary" icon="plus" aria-label={`Guardar en ${label}`} onPointerDown={(e) => e.preventDefault()} />}
      </form>
      {suggestions.length > 0 && (
        <ul className="suggestions" aria-label={`Sugerencias para ${label}`}>
          {suggestions.map((s) => (
            <li key={s.key}>
              {/* pointerdown sin default: el campo no pierde el foco antes del click. */}
              <button type="button" onPointerDown={(e) => e.preventDefault()} onClick={() => add(s.text)}>
                {s.text}
                {s.count > 1 && <small>×{s.count}</small>}
              </button>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
