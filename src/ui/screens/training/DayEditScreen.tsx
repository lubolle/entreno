import { useLiveQuery } from 'dexie-react-hooks';
import { useEffect, useState } from 'react';
import { db } from '../../../data/db';
import { listDays, saveDayItems } from '../../../data/repo/days';
import type { Day } from '../../../data/types';
import { draftItem } from '../../../domain/importDay';
import { normalize } from '../../../domain/normalize';
import { blocksOf, newUid } from '../../../domain/plan';
import { formatPrescription } from '../../../domain/prescription';
import { Button, Chip, Field } from '../../components';
import { useNav } from '../../nav';

interface Row {
  key: string;
  uid?: string;
  block: string;
  name: string;
  objective: string;
  baseLoadText: string;
}

const toRows = (day: Day): Row[] =>
  day.items.map((i) => ({ key: i.uid, uid: i.uid, block: i.block, name: i.name, objective: i.objective, baseLoadText: i.baseLoadText }));

/** Edición manual de un día: nombre, ítems, orden (R2.5). Guarda al confirmar. */
export function DayEditScreen() {
  const { route } = useNav();
  const dayId = route.params?.dayId as number;
  const day = useLiveQuery(() => db.days.get(dayId), [dayId]);
  return day ? <DayEditor day={day} /> : null;
}

function DayEditor({ day }: { day: Day }) {
  const { back } = useNav();
  const [name, setName] = useState(day.name);
  const [rows, setRows] = useState(() => toRows(day));
  const [error, setError] = useState<string>();
  const [saving, setSaving] = useState(false);

  // Cualquier cambio limpia el error de validación anterior.
  useEffect(() => setError(undefined), [rows, name]);

  const update = (key: string, patch: Partial<Row>) => setRows((rs) => rs.map((r) => (r.key === key ? { ...r, ...patch } : r)));
  const move = (index: number, delta: number) =>
    setRows((rs) => {
      const next = [...rs];
      const [row] = next.splice(index, 1);
      next.splice(index + delta, 0, row);
      return next;
    });
  const remove = (key: string) => setRows((rs) => rs.filter((r) => r.key !== key));
  const add = () =>
    setRows((rs) => [...rs, { key: newUid(), block: rs.at(-1)?.block ?? '', name: '', objective: '', baseLoadText: '' }]);

  async function save() {
    if (!name.trim()) return setError('El día necesita un nombre.');
    if (!rows.length) return setError('Agregá al menos un ejercicio, o eliminá el día desde su pantalla.');
    if (rows.some((r) => !r.name.trim())) return setError('Hay ejercicios sin nombre: completalos o eliminalos.');
    const others = (await listDays(day.month)).filter((d) => d.id !== day.id);
    if (others.some((d) => normalize(d.name) === normalize(name))) return setError(`Ya hay otro día llamado «${name.trim()}» en este mes.`);

    setSaving(true);
    await saveDayItems(
      day.id!,
      name,
      rows.map((r) => ({ ...draftItem(r.block, r.name, r.objective, r.baseLoadText), uid: r.uid })),
    );
    back();
  }

  return (
    <div className="stack">
      <Field label="Nombre del día">
        <input className="input" value={name} onChange={(e) => setName(e.target.value)} />
      </Field>

      <datalist id="day-edit-blocks">
        {blocksOf(rows.filter((r) => r.block.trim())).map((b) => (
          <option key={b} value={b} />
        ))}
      </datalist>

      {rows.map((row, index) => {
        const chips = formatPrescription(draftItem(row.block, row.name, row.objective, row.baseLoadText).prescription);
        return (
          <article key={row.key} className="card stack-sm" aria-label={row.name || `Ejercicio ${index + 1}`}>
            <div className="field-row">
              <Field label="Bloque">
                <input className="input" list="day-edit-blocks" value={row.block} onChange={(e) => update(row.key, { block: e.target.value })} />
              </Field>
              <Field label="Peso base">
                <input className="input" value={row.baseLoadText} onChange={(e) => update(row.key, { baseLoadText: e.target.value })} />
              </Field>
            </div>
            <Field label="Ejercicio">
              <input className="input" value={row.name} onChange={(e) => update(row.key, { name: e.target.value })} />
            </Field>
            <Field label="Objetivo">
              <input className="input" value={row.objective} onChange={(e) => update(row.key, { objective: e.target.value })} />
            </Field>
            <div className="row edit-row__footer">
              <span className="row wrap">
                {chips.map((c) => (
                  <Chip key={c}>{c}</Chip>
                ))}
              </span>
              <span className="row">
                <Button variant="ghost" icon="up" aria-label="Subir" disabled={index === 0} onClick={() => move(index, -1)} />
                <Button variant="ghost" icon="down" aria-label="Bajar" disabled={index === rows.length - 1} onClick={() => move(index, 1)} />
                <Button variant="ghost" icon="trash" aria-label="Eliminar ejercicio" onClick={() => remove(row.key)} />
              </span>
            </div>
          </article>
        );
      })}

      <Button icon="plus" block onClick={add}>
        Agregar ejercicio
      </Button>

      {error && <p className="notice notice--error">{error}</p>}

      <div className="row">
        <Button block onClick={back}>
          Cancelar
        </Button>
        <Button variant="primary" block disabled={saving} onClick={save}>
          Guardar cambios
        </Button>
      </div>
    </div>
  );
}
