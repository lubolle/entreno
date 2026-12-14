import { useState } from 'react';
import { deleteFood, saveFood } from '../../../data/repo/foods';
import type { Food } from '../../../data/types';
import { normalize } from '../../../domain/normalize';
import { Button, DecimalInput, Field, Sheet } from '../../components';

interface FoodSheetProps {
  /** Alimento a editar; sin él, se crea uno nuevo. */
  food?: Food;
  /** Para "Nuevo alimento" desde una parte sin dato: nombre y sinónimo sugeridos. */
  fromText?: string;
  onClose: () => void;
}

const capitalize = (text: string) => text.charAt(0).toUpperCase() + text.slice(1);

/** Crear o editar un alimento estándar (R13.2, R13.5b). */
export function FoodSheet({ food, fromText, onClose }: FoodSheetProps) {
  const [name, setName] = useState(food?.name ?? capitalize(fromText ?? ''));
  const [unit, setUnit] = useState(food?.unit ?? 'unidad');
  const [perUnit, setPerUnit] = useState(food?.proteinPerUnit);
  const [per100g, setPer100g] = useState(food?.proteinPer100g);
  const [aliases, setAliases] = useState((food?.aliases ?? []).join(', '));
  const valid = name.trim() !== '' && perUnit !== undefined && perUnit >= 0 && perUnit <= 200;

  async function save() {
    const list = aliases.split(',');
    // El texto que no se reconocía queda como sinónimo si no coincide con el nombre.
    if (fromText && normalize(fromText) !== normalize(name)) list.push(fromText);
    const { proteinPer100g: _old, ...rest } = food ?? ({} as Partial<Food>);
    await saveFood({
      ...rest,
      name,
      unit,
      proteinPerUnit: perUnit!,
      ...(per100g !== undefined && { proteinPer100g: per100g }),
      aliases: list,
    } as Food);
    onClose();
  }

  async function remove() {
    await deleteFood(food!.id!);
    onClose();
  }

  return (
    <Sheet
      open
      title={food ? 'Editar alimento' : 'Nuevo alimento'}
      onClose={onClose}
      footer={
        <>
          {food ? (
            <Button variant="danger" icon="trash" onClick={remove}>
              Eliminar
            </Button>
          ) : (
            <Button onClick={onClose}>Cancelar</Button>
          )}
          <Button variant="primary" disabled={!valid} onClick={save}>
            Guardar
          </Button>
        </>
      }
    >
      <Field label="Nombre">
        <input className="input" value={name} onChange={(e) => setName(e.target.value)} />
      </Field>
      <div className="field-row">
        <Field label="Unidad">
          <input className="input" value={unit} placeholder="unidad, cda, feta…" onChange={(e) => setUnit(e.target.value)} />
        </Field>
        <Field label="Proteína por unidad (g)">
          <DecimalInput value={perUnit} onChange={setPerUnit} />
        </Field>
      </div>
      <Field label="Proteína cada 100 g (opcional)" hint='Para entradas como "150 g de pollo".'>
        <DecimalInput value={per100g} onChange={setPer100g} />
      </Field>
      <Field label="Otros nombres" hint="Separados por coma. Así lo reconoce aunque lo escribas distinto.">
        <input className="input" value={aliases} placeholder="p. ej. huevos revueltos, omelette" onChange={(e) => setAliases(e.target.value)} />
      </Field>
    </Sheet>
  );
}
