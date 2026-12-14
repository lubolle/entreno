import { useState } from 'react';
import { addFoodAlias } from '../../../data/repo/foods';
import { deleteEntry, setProteinOverride, updateEntry } from '../../../data/repo/meals';
import type { Food, Meal, MealEntry } from '../../../data/types';
import { MEALS } from '../../../domain/meals';
import { estimateText, formatProtein, type ProteinPart } from '../../../domain/protein';
import { Button, Chip, DecimalInput, Field, Sheet, formatDecimal } from '../../components';
import { useFoods } from '../../hooks';
import { FoodPickerSheet } from './FoodPickerSheet';
import { FoodSheet } from './FoodSheet';

type Mode = { kind: 'edit' } | { kind: 'pick'; part: ProteinPart } | { kind: 'new'; part: ProteinPart } | { kind: 'food'; food: Food };

/** Editar el texto, mover a otra comida o eliminar una entrada (R7.5), con el desglose de proteína (R13.4, R13.5). */
export function EntrySheet({ entry, onClose }: { entry: MealEntry; onClose: () => void }) {
  const foods = useFoods() ?? [];
  const [text, setText] = useState(entry.text);
  const [meal, setMeal] = useState<Meal>(entry.meal);
  const [override, setOverride] = useState(entry.proteinOverride);
  const [mode, setMode] = useState<Mode>({ kind: 'edit' });
  const estimate = estimateText(text, foods);

  async function save() {
    await updateEntry(entry.id!, { text, meal });
    if (override !== entry.proteinOverride) await setProteinOverride(entry.id!, override);
    onClose();
  }

  async function remove() {
    await deleteEntry(entry.id!);
    onClose();
  }

  const back = () => setMode({ kind: 'edit' });

  if (mode.kind === 'pick') {
    return (
      <FoodPickerSheet
        title={`«${mode.part.text}» es…`}
        foods={foods}
        onClose={back}
        onPick={async (food) => {
          await addFoodAlias(food.id!, mode.part.text);
          back();
        }}
      />
    );
  }
  if (mode.kind === 'new') return <FoodSheet fromText={mode.part.text} onClose={back} />;
  if (mode.kind === 'food') return <FoodSheet food={mode.food} onClose={back} />;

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

      <section className="stack-sm" aria-label="Proteína">
        <h3 className="section-title">
          Proteína {override !== undefined ? `· ${formatProtein(override)} (a mano)` : `· ${formatProtein(estimate.grams)}`}
        </h3>
        <ul className="protein-parts">
          {estimate.parts.map((part, i) => (
            <li key={i}>
              {part.food && part.grams !== undefined ? (
                <>
                  <span>
                    {formatDecimal(part.quantity)} × {part.food.name}
                    {part.weightG !== undefined && <small className="muted"> ({part.weightG} g)</small>}
                  </span>
                  <span className="muted">{formatProtein(part.grams)}</span>
                </>
              ) : (
                <>
                  <span>
                    «{part.text}» <small className="muted">{part.food ? `sin dato por 100 g de ${part.food.name}` : 'sin dato'}</small>
                  </span>
                  {part.food ? (
                    <Button size="sm" onClick={() => setMode({ kind: 'food', food: foods.find((f) => f.id === part.food!.id)! })}>
                      Completar
                    </Button>
                  ) : (
                    <span className="row">
                      <Button size="sm" aria-label={`«${part.text}» es…`} onClick={() => setMode({ kind: 'pick', part })}>
                        Es…
                      </Button>
                      <Button size="sm" icon="plus" aria-label={`Nuevo alimento: ${part.text}`} onClick={() => setMode({ kind: 'new', part })}>
                        Nuevo
                      </Button>
                    </span>
                  )}
                </>
              )}
            </li>
          ))}
        </ul>
        <Field label="Fijar gramos a mano (opcional)" hint="Si lo completás, se usa este valor en lugar de la estimación.">
          <DecimalInput value={override} placeholder={String(Math.round(estimate.grams))} onChange={setOverride} />
        </Field>
      </section>
    </Sheet>
  );
}
