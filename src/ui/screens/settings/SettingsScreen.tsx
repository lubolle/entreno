import { useState } from 'react';
import { saveSetting } from '../../../data/repo/settings';
import { formatKg } from '../../../domain/load';
import { formatRest } from '../../../domain/timer';
import { Button, Chip, Icon, Sheet } from '../../components';
import { useSettings } from '../../hooks';
import { useNav } from '../../nav';
import { RestSheet } from '../training/RestSheet';

export function SettingsScreen() {
  const { push } = useNav();
  const settings = useSettings();
  const [editing, setEditing] = useState<'rest' | 'kb'>();
  const columns = settings.sessionColumns;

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
            <span className="row stepper">
              <Button size="sm" aria-label="Menos columnas" disabled={columns <= 1} onClick={() => saveSetting('sessionColumns', columns - 1)}>
                −
              </Button>
              <strong aria-live="polite">{columns}</strong>
              <Button size="sm" aria-label="Más columnas" disabled={columns >= 12} onClick={() => saveSetting('sessionColumns', columns + 1)}>
                +
              </Button>
            </span>
          </div>
        </li>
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
  const kg = Number(value.replace(',', '.'));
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
          type="number"
          inputMode="decimal"
          min={1}
          aria-label="Nueva pesa en kg"
          placeholder="kg"
          value={value}
          onChange={(e) => setValue(e.target.value)}
          onKeyDown={(e) => e.key === 'Enter' && add()}
        />
        <Button icon="plus" disabled={!canAdd} onClick={add}>
          Agregar
        </Button>
      </div>
    </Sheet>
  );
}
