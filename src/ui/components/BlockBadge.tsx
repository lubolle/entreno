import { blockStyle } from '../blocks';
import { Icon } from './Icon';

interface BlockBadgeProps {
  name: string;
  /** `compact` muestra solo el ícono (p. ej. en las tarjetas de días). */
  compact?: boolean;
}

export function BlockBadge({ name, compact }: BlockBadgeProps) {
  const { color, icon } = blockStyle(name);
  return (
    <span className={`block-badge block--${color}${compact ? ' block-badge--compact' : ''}`} title={name}>
      <Icon name={icon} size={compact ? 14 : 16} />
      {compact ? <span className="sr-only">{name}</span> : name}
    </span>
  );
}
