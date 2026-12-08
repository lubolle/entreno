import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { BlockBadge, Chip, ProgressBar, Sheet } from '.';

describe('Sheet', () => {
  it('no renderiza nada cerrada', () => {
    render(<Sheet open={false} title="Hoja" onClose={() => {}}>contenido</Sheet>);
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('se cierra con Escape, con la X y tocando el fondo, pero no tocando el panel', () => {
    const onClose = vi.fn();
    render(<Sheet open title="Cambiar carga" onClose={onClose}>contenido</Sheet>);
    const dialog = screen.getByRole('dialog', { name: 'Cambiar carga' });

    fireEvent.click(dialog);
    expect(onClose).not.toHaveBeenCalled();

    fireEvent.keyDown(document, { key: 'Escape' });
    fireEvent.click(screen.getByRole('button', { name: 'Cerrar' }));
    fireEvent.click(dialog.parentElement!);
    expect(onClose).toHaveBeenCalledTimes(3);
  });

  it('bloquea el scroll del fondo mientras está abierta', () => {
    const { rerender } = render(<Sheet open title="Hoja" onClose={() => {}}>x</Sheet>);
    expect(document.body.style.overflow).toBe('hidden');
    rerender(<Sheet open={false} title="Hoja" onClose={() => {}}>x</Sheet>);
    expect(document.body.style.overflow).toBe('');
  });
});

describe('Chip', () => {
  it('es texto sin onClick y botón con aria-pressed con onClick', () => {
    const onClick = vi.fn();
    render(
      <>
        <Chip>4 × 5</Chip>
        <Chip selected onClick={onClick}>16 kg</Chip>
      </>,
    );
    expect(screen.queryByRole('button', { name: '4 × 5' })).not.toBeInTheDocument();
    const button = screen.getByRole('button', { name: '16 kg' });
    expect(button).toHaveAttribute('aria-pressed', 'true');
    fireEvent.click(button);
    expect(onClick).toHaveBeenCalledOnce();
  });
});

describe('ProgressBar', () => {
  it('expone el valor y limita el relleno al 100 %', () => {
    const { container } = render(<ProgressBar label="Proteína" value={6} max={4} />);
    expect(screen.getByRole('progressbar', { name: 'Proteína' })).toHaveAttribute('aria-valuenow', '6');
    expect(container.querySelector<HTMLElement>('.progress__fill')!.style.width).toBe('100%');
  });
});

describe('BlockBadge', () => {
  it('aplica el color del bloque y conserva el nombre accesible en modo compacto', () => {
    const { container } = render(<BlockBadge name="Metcon" compact />);
    expect(container.firstChild).toHaveClass('block--green');
    expect(screen.getByText('Metcon')).toHaveClass('sr-only');
  });
});
