import { useState, type ReactNode } from 'react';
import type { ItemResult, PlanItem, SetDetail } from '../../../data/types';
import { applySets, prefillSets, restAfterSet, type RestKind } from '../../../domain/session';
import { Button, Sheet } from '../../components';

interface SetsSheetProps {
  item: PlanItem;
  result: ItemResult;
  onSave: (result: ItemResult) => void;
  /** Al marcar una serie como hecha, con el descanso que corresponde (R4.6.2). */
  onSetDone: (rest: RestKind) => void;
  onClose: () => void;
  /** Temporizador visible dentro de la hoja. */
  timer?: ReactNode;
}

const parseNumber = (value: string) => (value.trim() === '' ? undefined : Number(value.replace(',', '.')));

/** Detalle serie por serie (R4.5). Cada cambio se guarda al momento; completar las indicadas marca el ítem (R4.5.1). */
export function SetsSheet({ item, result, onSave, onSetDone, onClose, timer }: SetsSheetProps) {
  const [sets, setSets] = useState<SetDetail[]>(() => prefillSets(item, result));
  const timed = sets.some((s) => s.seconds !== undefined) && !sets.some((s) => s.reps !== undefined);

  function commit(next: SetDetail[]) {
    setSets(next);
    onSave(applySets(result, item, next));
    return next;
  }

  const update = (index: number, patch: Partial<SetDetail>) => commit(sets.map((s, i) => (i === index ? { ...s, ...patch } : s)));

  function toggle(index: number) {
    const done = !sets[index].done;
    const next = update(index, { done });
    if (done) onSetDone(restAfterSet(item, next));
  }

  return (
    <Sheet
      open
      tall
      title={item.name}
      onClose={onClose}
      footer={
        <Button variant="primary" onClick={onClose}>
          Listo
        </Button>
      }
    >
      {timer}
      <table className="sets-table">
        <thead>
          <tr>
            <th>Serie</th>
            <th>kg</th>
            <th>{timed ? 'seg' : 'reps'}</th>
            <th>
              <span className="sr-only">Hecha</span>
            </th>
          </tr>
        </thead>
        <tbody>
          {sets.map((set, index) => (
            <tr key={index} className={set.done ? 'sets-table__done' : undefined}>
              <td>{index + 1}</td>
              <td>
                <input
                  className="input"
                  type="number"
                  inputMode="decimal"
                  step={0.5}
                  aria-label={`Serie ${index + 1}: kg`}
                  value={set.kg ?? ''}
                  onChange={(e) => update(index, { kg: parseNumber(e.target.value) })}
                />
              </td>
              <td>
                <input
                  className="input"
                  type="number"
                  inputMode="numeric"
                  aria-label={`Serie ${index + 1}: ${timed ? 'segundos' : 'reps'}`}
                  value={(timed ? set.seconds : set.reps) ?? ''}
                  onChange={(e) => update(index, timed ? { seconds: parseNumber(e.target.value) } : { reps: parseNumber(e.target.value) })}
                />
              </td>
              <td>
                <Button
                  variant={set.done ? 'success' : 'secondary'}
                  icon="check"
                  aria-label={`Serie ${index + 1} hecha`}
                  aria-pressed={set.done}
                  onClick={() => toggle(index)}
                />
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      <div className="row">
        <Button size="sm" icon="plus" onClick={() => commit([...sets, { ...(sets.at(-1) ?? {}), done: false }])}>
          Serie
        </Button>
        <Button size="sm" disabled={sets.length <= 1} onClick={() => commit(sets.slice(0, -1))}>
          Quitar última
        </Button>
      </div>
      {item.prescription.perSide && <p className="muted">Por lado: marcá la serie cuando completes ambos lados.</p>}
    </Sheet>
  );
}
