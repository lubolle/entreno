import { Icon } from '../../components';
import { useNav } from '../../nav';

export function SettingsScreen() {
  const { push } = useNav();
  return (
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
  );
}
