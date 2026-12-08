import { useState } from 'react';
import { formatRest } from '../../../domain/timer';
import { Icon } from '../../components';
import { useSettings } from '../../hooks';
import { useNav } from '../../nav';
import { RestSheet } from '../training/RestSheet';

export function SettingsScreen() {
  const { push } = useNav();
  const settings = useSettings();
  const [editingRest, setEditingRest] = useState(false);
  return (
    <>
      <ul className="list">
        <li>
          <button type="button" className="list__row" onClick={() => setEditingRest(true)}>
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
          <button type="button" className="list__row" onClick={() => push({ screen: 'components' })}>
            <span>
              <strong>Catálogo de componentes</strong>
              <small>Vista de prueba del sistema visual</small>
            </span>
            <Icon name="chevron" />
          </button>
        </li>
      </ul>
      {editingRest && <RestSheet settings={settings} onClose={() => setEditingRest(false)} />}
    </>
  );
}
