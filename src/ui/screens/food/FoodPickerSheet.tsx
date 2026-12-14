import { useState } from 'react';
import type { Food } from '../../../data/types';
import { normalize } from '../../../domain/normalize';
import { Button, Sheet } from '../../components';

interface FoodPickerSheetProps {
  title: string;
  foods: Food[];
  onPick: (food: Food) => void;
  onClose: () => void;
}

export const matchesFood = (food: Food, query: string) => {
  const q = normalize(query);
  return !q || normalize(food.name).includes(q) || food.aliases.some((a) => a.includes(q));
};

/** Elegir un alimento existente, con buscador (R13.5a). */
export function FoodPickerSheet({ title, foods, onPick, onClose }: FoodPickerSheetProps) {
  const [query, setQuery] = useState('');
  const [picked, setPicked] = useState<Food>();
  const shown = foods.filter((f) => matchesFood(f, query));

  return (
    <Sheet
      open
      tall
      title={title}
      onClose={onClose}
      footer={
        <>
          <Button onClick={onClose}>Cancelar</Button>
          <Button variant="primary" disabled={!picked} onClick={() => onPick(picked!)}>
            Elegir
          </Button>
        </>
      }
    >
      <input className="input" type="search" aria-label="Buscar alimento" placeholder="Buscar…" value={query} onChange={(e) => setQuery(e.target.value)} />
      <div className="choice" role="radiogroup" aria-label="Alimentos">
        {shown.map((f) => (
          <label key={f.id}>
            <input type="radio" name="food-pick" checked={picked?.id === f.id} onChange={() => setPicked(f)} />
            <span>
              {f.name} <small className="muted">· {f.proteinPerUnit.toString().replace('.', ',')} g por {f.unit}</small>
            </span>
          </label>
        ))}
      </div>
    </Sheet>
  );
}
