import type { ReactNode } from 'react';

export type ChipTone = 'neutral' | 'accent' | 'ok' | 'warn' | 'danger';

interface ChipProps {
  children: ReactNode;
  tone?: ChipTone;
  selected?: boolean;
  onClick?: () => void;
}

/** Etiqueta compacta. Con `onClick` se vuelve un botón seleccionable. */
export function Chip({ children, tone = 'neutral', selected, onClick }: ChipProps) {
  const className = `chip chip--${tone}${selected ? ' chip--selected' : ''}`;
  if (!onClick) return <span className={className}>{children}</span>;
  return (
    <button type="button" className={`${className} chip--button`} aria-pressed={selected} onClick={onClick}>
      {children}
    </button>
  );
}
