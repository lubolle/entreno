import { useLiveQuery } from 'dexie-react-hooks';
import { useMemo, useRef, useState, type ChangeEvent } from 'react';
import { listDays, saveImportedDay } from '../../../data/repo/days';
import type { Day } from '../../../data/types';
import { decodeCsvBytes } from '../../../domain/csv';
import { isMonth, monthLabel } from '../../../domain/dates';
import { EXPECTED_FORMAT, importDay } from '../../../domain/importDay';
import { normalize } from '../../../domain/normalize';
import { blocksOf, nextDayName } from '../../../domain/plan';
import { Button, Field, Sheet } from '../../components';
import { PlanItemList } from './PlanItemList';

interface ImportDaySheetProps {
  open: boolean;
  onClose: () => void;
  /** Mes propuesto al abrir. */
  month: string;
  /** Al reimportar un día existente: precarga su mes y nombre. */
  replaceDay?: Day;
  onSaved: (dayId: number) => void;
}

/** Hoja para importar un día desde CSV (R1.1, R1.7–R1.9). Se monta de cero en cada apertura. */
export function ImportDaySheet(props: ImportDaySheetProps) {
  return props.open ? <ImportDayForm {...props} /> : null;
}

function ImportDayForm({ onClose, month: initialMonth, replaceDay, onSaved }: ImportDaySheetProps) {
  const [text, setText] = useState('');
  const [fileName, setFileName] = useState<string>();
  const [month, setMonth] = useState(replaceDay?.month ?? initialMonth);
  const [name, setName] = useState(replaceDay?.name);
  const [mode, setMode] = useState<'replace' | 'new'>('replace');
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState<string>();
  const fileRef = useRef<HTMLInputElement>(null);

  const validMonth = isMonth(month);
  const days = useLiveQuery(() => (validMonth ? listDays(month) : Promise.resolve([])), [month, validMonth]) ?? [];
  const names = days.map((d) => d.name);

  const result = useMemo(() => importDay(text), [text]);
  const dayName = name ?? nextDayName(names);
  const conflict = days.find((d) => normalize(d.name) === normalize(dayName));
  const replacing = conflict !== undefined && mode === 'replace';
  const finalName = conflict && !replacing ? nextDayName(names) : dayName;
  const canSave = result.ok && validMonth && dayName.trim() !== '' && !saving;

  async function onFile(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setText(decodeCsvBytes(new Uint8Array(await file.arrayBuffer())));
    setFileName(file.name);
  }

  async function save() {
    if (!result.ok) return;
    setSaving(true);
    setSaveError(undefined);
    try {
      const id = await saveImportedDay({
        month,
        name: finalName,
        items: result.items,
        sourceText: text,
        replaceDayId: replacing ? conflict.id : undefined,
      });
      onSaved(id);
    } catch (error) {
      setSaveError(`No se pudo guardar: ${error instanceof Error ? error.message : String(error)}`);
      setSaving(false);
    }
  }

  return (
    <Sheet
      open
      tall
      title={replaceDay ? `Reimportar ${replaceDay.name}` : 'Importar día'}
      onClose={onClose}
      footer={
        <>
          <Button onClick={onClose}>Cancelar</Button>
          <Button variant="primary" disabled={!canSave} onClick={save}>
            {replacing ? 'Reemplazar' : 'Guardar'}
          </Button>
        </>
      }
    >
      <Field label="CSV del día" hint={`Pegalo desde tu planilla. Columnas: ${EXPECTED_FORMAT}.`}>
        <textarea
          className="input textarea"
          rows={5}
          value={text}
          onChange={(e) => {
            setText(e.target.value);
            setFileName(undefined);
          }}
          placeholder={'Bloque\tEjercicio\tObjetivo\tPeso Base\nFuerza\tSentadilla\t5x5\tKB 24 kg'}
          spellCheck={false}
        />
      </Field>
      <div className="row">
        <Button size="sm" icon="upload" onClick={() => fileRef.current?.click()}>
          Subir archivo
        </Button>
        {fileName && <span className="muted">{fileName}</span>}
        <input
          ref={fileRef}
          type="file"
          accept=".csv,.tsv,.txt,text/csv,text/tab-separated-values,text/plain"
          hidden
          onChange={onFile}
        />
      </div>

      {text.trim() && !result.ok && <p className="notice notice--error">{result.error}</p>}

      <div className="field-row">
        <Field label="Mes">
          <input className="input" type="month" value={month} onChange={(e) => setMonth(e.target.value)} />
        </Field>
        <Field label="Nombre del día">
          <input className="input" value={dayName} onChange={(e) => setName(e.target.value)} />
        </Field>
      </div>

      {conflict && validMonth && (
        <fieldset className="notice notice--warn choice">
          <legend>
            Ya existe «{conflict.name}» en {monthLabel(month)}.
          </legend>
          <label>
            <input type="radio" checked={mode === 'replace'} onChange={() => setMode('replace')} />
            Reemplazarlo (las sesiones registradas se conservan)
          </label>
          <label>
            <input type="radio" checked={mode === 'new'} onChange={() => setMode('new')} />
            Guardarlo como «{nextDayName(names)}»
          </label>
        </fieldset>
      )}

      {saveError && <p className="notice notice--error">{saveError}</p>}

      {result.ok && (
        <section className="stack" aria-label="Vista previa">
          <h3 className="section-title">
            Vista previa · {result.items.length} {result.items.length === 1 ? 'ejercicio' : 'ejercicios'} en{' '}
            {blocksOf(result.items).length} bloques
          </h3>
          {result.warnings.length > 0 && (
            <ul className="notice notice--warn">
              {result.warnings.map((w) => (
                <li key={w}>{w}</li>
              ))}
            </ul>
          )}
          <PlanItemList items={result.items} />
        </section>
      )}
    </Sheet>
  );
}
