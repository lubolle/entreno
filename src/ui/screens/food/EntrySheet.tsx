import { useState } from 'react';
import { deleteEntry, updateEntry } from '../../../data/repo/meals';
import type { Meal, MealEntry } from '../../../data/types';
import { MEALS } from '../../../domain/meals';
import { Button, Chip, Field, Sheet } from '../../components';

/** Editar el texto, mover a otra comida o eliminar una entrada (R7.5). */
export function EntrySheet({ entry, onClose }: { entry: MealEntry; onClose: () => void }) {
  const [text, setText] = useState(entry.text);
  const [meal, setMeal] = useState<Meal>(entry.meal);

  async function save() {
    await updateEntry(entry.id!, { text, meal });
    onClose();
  }

  async function remove() {
    await deleteEntry(entry.id!);
    onClose();
  }

  return (
    <Sheet
      open
      title="Editar comida"
      onClose={onClose}
      footer={
        <>
          <Button variant="danger" icon="trash" onClick={remove}>
            Eliminar
          </Button>
          <Button variant="primary" disabled={!text.trim()} onClick={save}>
            Guardar
          </Button>
        </>
      }
    >
      <Field label="Qué comiste">
        <input className="input" value={text} onChange={(e) => setText(e.target.value)} />
      </Field>
      <Field label="Comida">
        <div className="row wrap" role="group" aria-label="Mover a">
          {MEALS.map((m) => (
            <Chip key={m.id} selected={meal === m.id} onClick={() => setMeal(m.id)}>
              {m.label}
            </Chip>
          ))}
        </div>
      </Field>
    </Sheet>
  );
}
