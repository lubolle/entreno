import 'fake-indexeddb/auto';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it } from 'vitest';
import { App } from './App';

const heading = () => screen.getByRole('heading', { level: 1 });
const tab = (name: string) => screen.getByRole('button', { name });

describe('App', () => {
  beforeEach(() => localStorage.clear());

  it('arranca en Entreno y cambia de pestaña', () => {
    render(<App />);
    expect(heading()).toHaveTextContent('Entreno');
    expect(tab('Entreno')).toHaveAttribute('aria-current', 'page');

    fireEvent.click(tab('Comidas'));
    expect(heading()).toHaveTextContent('Comidas');
    expect(tab('Entreno')).not.toHaveAttribute('aria-current');
  });

  it('recuerda la última pestaña', () => {
    const { unmount } = render(<App />);
    fireEvent.click(tab('Ajustes'));
    unmount();
    render(<App />);
    expect(heading()).toHaveTextContent('Ajustes');
  });

  it('apila pantallas y vuelve con el botón atrás', async () => {
    render(<App />);
    fireEvent.click(tab('Ajustes'));
    expect(screen.queryByRole('button', { name: 'Atrás' })).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /Catálogo de componentes/ }));
    expect(heading()).toHaveTextContent('Componentes');

    fireEvent.click(screen.getByRole('button', { name: 'Atrás' }));
    await waitFor(() => expect(heading()).toHaveTextContent('Ajustes'));
  });

  it('conserva la pila de cada pestaña y tocar la pestaña activa vuelve a la raíz', () => {
    render(<App />);
    fireEvent.click(tab('Ajustes'));
    fireEvent.click(screen.getByRole('button', { name: /Catálogo de componentes/ }));

    fireEvent.click(tab('Progreso'));
    expect(heading()).toHaveTextContent('Progreso');
    fireEvent.click(tab('Ajustes'));
    expect(heading()).toHaveTextContent('Componentes');

    fireEvent.click(tab('Ajustes'));
    expect(heading()).toHaveTextContent('Ajustes');
  });
});
