import { useState } from 'react';
import type { ItemResult, PlanItem } from '../../../data/types';
import type { Load, ResultStatus } from '../../../domain/load';
import { Button, Chip, Field, Segmented, Sheet } from '../../components';

type Status = Exclude<ResultStatus, 'pending'>;

const STATUS_OPTIONS: { value: Status; label: string }[] = [
  { value: 'done', label: 'Hecho' },
  { value: 'partial', label: 'Parcial' },
  { value: 'skipped', label: 'Salteado' },
];

interface ResultSheetProps {
  item: PlanItem;
  result: ItemResult;
  kbSequence: number[];
  onSave: (result: ItemResult) => void;
  onClose: () => void;
}

/** Valores iniciales de las cargas: lo registrado o, si no, el peso base. Una entrada por pesa (2 en el trabajo con 2 KB). */
function initialSlots(item: PlanItem, result: ItemResult): (number | undefined)[] {
  const source: Load = result.load?.kind === 'kg' ? result.load : item.baseLoad;
  return source.kind === 'kg' ? [...source.kg] : [];
}

/** Hoja "Cambiar" (R4.4): carga usada, estado y nota. */
export function ResultSheet({ item, result, kbSequence, onSave, onClose }: ResultSheetProps) {
  const [status, setStatus] = useState<Status>(result.status === 'pending' ? 'done' : result.status);
  const [slots, setSlots] = useState(() => initialSlots(item, result));
  const [note, setNote] = useState(result.note ?? '');

  const equipment = item.baseLoad.kind === 'kg' ? item.baseLoad.equipment : undefined;
  const showKbChips = equipment === undefined || equipment === 'KB';
  const setSlot = (index: number, kg: number | undefined) => setSlots((s) => s.map((v, i) => (i === index ? kg : v)));

  function save() {
    const kg = slots.filter((v): v is number => v !== undefined && v > 0);
    const load: Load | undefined =
      status === 'skipped' ? undefined : kg.length ? { kind: 'kg', kg, ...(equipment && { equipment }) } : result.load;
    const { load: _old, note: _note, ...rest } = result;
    onSave({
      ...rest,
      status,
      asPlanned: false,
      ...(load && { load }),
      ...(note.trim() && { note: note.trim() }),
    });
  }

  function reset() {
    const { load: _load, ...rest } = result;
    onSave({ ...rest, status: 'pending', asPlanned: false });
  }

  return (
    <Sheet
      open
      title={item.name}
      onClose={onClose}
      footer={
        <>
          <Button onClick={onClose}>Cancelar</Button>
          <Button variant="primary" onClick={save}>
            Guardar
          </Button>
        </>
      }
    >
      <Segmented label="Estado" options={STATUS_OPTIONS} value={status} onChange={setStatus} />

      {status !== 'skipped' &&
        slots.map((value, index) => (
          <Field key={index} label={slots.length > 1 ? `Carga ${index + 1} (kg)` : 'Carga (kg)'}>
            {showKbChips && (
              <div className="row wrap" role="group" aria-label={`Pesas para carga ${index + 1}`}>
                {kbSequence.map((kg) => (
                  <Chip key={kg} selected={value === kg} onClick={() => setSlot(index, kg)}>
                    {kg}
                  </Chip>
                ))}
              </div>
            )}
            <input
              className="input"
              type="number"
              inputMode="decimal"
              min={0}
              step={0.5}
              aria-label={slots.length > 1 ? `Carga ${index + 1} en kg` : 'Carga en kg'}
              value={value ?? ''}
              onChange={(e) => setSlot(index, e.target.value === '' ? undefined : Number(e.target.value))}
            />
          </Field>
        ))}

      <Field label="Nota">
        <input className="input" value={note} placeholder="p. ej. solo una kb" onChange={(e) => setNote(e.target.value)} />
      </Field>

      {result.status !== 'pending' && (
        <Button variant="ghost" size="sm" onClick={reset}>
          Marcar como pendiente
        </Button>
      )}
    </Sheet>
  );
}
