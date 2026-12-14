import { useState } from 'react';
import { saveSetting } from '../../../data/repo/settings';
import { formatKg } from '../../../domain/load';
import { formatRest } from '../../../domain/timer';
import { Button, Chip, Icon, Sheet, Stepper, parseDecimal, sanitizeDecimal } from '../../components';
import { useFoods, useProteinTargetG, useSettings } from '../../hooks';
import { useNav } from '../../nav';
import { RestSheet } from '../training/RestSheet';
import { BackupRows } from './Backup';

export function SettingsScreen() {
  const { push } = useNav();
  const settings = useSettings();
  const [editing, setEditing] = useState<'rest' | 'kb'>();
  const columns = settings.sessionColumns;
  const proteinG = useProteinTargetG();
  const foods = useFoods();

  return (
    <>
      <ul className="list">
        <li>
          <button type="button" className="list__row" onClick={() => setEditing('rest')}>
            <span>
              <strong>Descansos</strong>
              <small>
                {formatRest(settings.restBetweenSetsSec)} entre series · {formatRest(settings.restBetweenExercisesSec)} entre
                ejercicios
              </small>
            </span>
            <Icon name="chevron" />
          </button>
        </li>
        <li>
          <button type="button" className="list__row" onClick={() => setEditing('kb')}>
            <span>
              <strong>Pesas KB disponibles</strong>
              <small>{settings.kbSequence.map(formatKg).join(' · ')} kg</small>
            </span>
            <Icon name="chevron" />
          </button>
        </li>
        <li>
          <div className="list__row">
            <span>
              <strong>Columnas de sesión en la grilla</strong>
              <small>Mínimo visible, como en la planilla</small>
            </span>
            <Stepper label="Columnas" value={columns} min={1} max={12} onChange={(v) => saveSetting('sessionColumns', v)} />
          </div>
        </li>
        <li>
          <div className="list__row">
            <span>
              <strong>Objetivo de proteína</strong>
              <small>Porciones por día en el check-in</small>
            </span>
            <Stepper label="Porciones objetivo" value={settings.proteinTarget} min={1} max={12} onChange={(v) => saveSetting('proteinTarget', v)} />
          </div>
        </li>
        <li>
          <div className="list__row">
            <span>
              <strong>Proteína estimada: objetivo (g)</strong>
              <small>
                {settings.proteinTargetG === null ? (
                  '1,6 g por kg de tu último peso'
                ) : (
                  <button type="button" className="link-button" onClick={() => saveSetting('proteinTargetG', null)}>
                    Volver al automático (1,6 g/kg)
                  </button>
                )}
              </small>
            </span>
            <Stepper label="Gramos objetivo" value={proteinG} min={40} max={300} step={5} onChange={(v) => saveSetting('proteinTargetG', v)} />
          </div>
        </li>
        <li>
          <button type="button" className="list__row" onClick={() => push({ screen: 'foods' })}>
            <span>
              <strong>Alimentos</strong>
              <small>{foods ? `${foods.length} alimentos para estimar la proteína` : 'Para estimar la proteína'}</small>
            </span>
            <Icon name="chevron" />
          </button>
        </li>
      </ul>

      <h3 className="section-title settings__title">Respaldo</h3>
      <ul className="list">
        <BackupRows />
      </ul>

      <h3 className="section-title settings__title">Otros</h3>
      <ul className="list">
        <li>
          <button type="button" className="list__row" onClick={() => push({ screen: 'components' })}>
            <span>
              <strong>Catálogo de componentes</strong>
              <small>Vista de prueba del sistema visual</small>
            </span>
            <Icon name="chevron" />
          </button>
        </li>
      </ul>
      {editing === 'rest' && <RestSheet settings={settings} onClose={() => setEditing(undefined)} />}
      {editing === 'kb' && <KbSheet kbSequence={settings.kbSequence} onClose={() => setEditing(undefined)} />}
    </>
  );
}

/** Pesas KB disponibles (R6.3.1): botones rápidos al cargar y base de la sugerencia de progresión. */
function KbSheet({ kbSequence, onClose }: { kbSequence: number[]; onClose: () => void }) {
  const [list, setList] = useState(kbSequence);
  const [value, setValue] = useState('');
  const kg = parseDecimal(value) ?? 0;
  const canAdd = kg > 0 && !list.includes(kg);

  function add() {
    if (!canAdd) return;
    setList([...list, kg].sort((a, b) => a - b));
    setValue('');
  }

  async function save() {
    await saveSetting('kbSequence', list);
    onClose();
  }

  return (
    <Sheet
      open
      title="Pesas KB disponibles"
      onClose={onClose}
      footer={
        <>
          <Button onClick={onClose}>Cancelar</Button>
          <Button variant="primary" disabled={!list.length} onClick={save}>
            Guardar
          </Button>
        </>
      }
    >
      <p className="muted">Tocá una pesa para quitarla. La revisión del mes solo sugiere pesas de esta lista.</p>
      <div className="row wrap" role="group" aria-label="Pesas">
        {list.map((k) => (
          <Chip key={k} onClick={() => setList(list.filter((x) => x !== k))}>
            {formatKg(k)} kg ✕
          </Chip>
        ))}
      </div>
      <div className="row">
        <input
          className="input"
          type="text"
          inputMode="decimal"
          autoComplete="off"
          aria-label="Nueva pesa en kg"
          placeholder="kg"
          value={value}
          onChange={(e) => setValue(sanitizeDecimal(e.target.value))}
          onKeyDown={(e) => e.key === 'Enter' && add()}
        />
        <Button icon="plus" disabled={!canAdd} onClick={add}>
          Agregar
        </Button>
      </div>
    </Sheet>
  );
}
