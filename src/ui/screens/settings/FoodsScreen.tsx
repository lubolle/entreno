import { useState } from 'react';
import type { Food } from '../../../data/types';
import { Button, Icon } from '../../components';
import { useFoods } from '../../hooks';
import { FoodSheet } from '../food/FoodSheet';
import { matchesFood } from '../food/FoodPickerSheet';

/** Ajustes → Alimentos: los estándar para estimar la proteína, editables (R13.2). */
export function FoodsScreen() {
  const foods = useFoods();
  const [query, setQuery] = useState('');
  const [editing, setEditing] = useState<Food | 'new'>();
  if (!foods) return null;

  return (
    <div className="stack">
      <p className="muted">Proteína aproximada por unidad habitual. Si cambiás un valor, se recalculan también los días anteriores.</p>
      <input className="input" type="search" aria-label="Buscar alimento" placeholder="Buscar…" value={query} onChange={(e) => setQuery(e.target.value)} />
      <ul className="list">
        {foods
          .filter((f) => matchesFood(f, query))
          .map((f) => (
            <li key={f.id}>
              <button type="button" className="list__row" onClick={() => setEditing(f)}>
                <span>
                  <strong>{f.name}</strong>
                  <small>
                    {String(f.proteinPerUnit).replace('.', ',')} g por {f.unit}
                    {f.proteinPer100g !== undefined && ` · ${String(f.proteinPer100g).replace('.', ',')} g/100 g`}
                  </small>
                </span>
                <Icon name="chevron" />
              </button>
            </li>
          ))}
      </ul>
      <Button variant="primary" icon="plus" block onClick={() => setEditing('new')}>
        Nuevo alimento
      </Button>
      {editing && <FoodSheet food={editing === 'new' ? undefined : editing} fromText={editing === 'new' ? query : undefined} onClose={() => setEditing(undefined)} />}
    </div>
  );
}
