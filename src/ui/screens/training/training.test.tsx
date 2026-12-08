import 'fake-indexeddb/auto';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { beforeEach, describe, expect, it } from 'vitest';
import { App } from '../../../App';
import { db } from '../../../data/db';
import sample from '../../../test/fixtures/dia-ejemplo.tsv?raw';

const heading = () => screen.getByRole('heading', { level: 1 });

async function importSample(text = sample) {
  fireEvent.click(await screen.findByRole('button', { name: 'Importar día' }));
  const dialog = screen.getByRole('dialog', { name: 'Importar día' });
  fireEvent.change(within(dialog).getByRole('textbox', { name: /CSV del día/ }), { target: { value: text } });
  return dialog;
}

beforeEach(async () => {
  localStorage.clear();
  sessionStorage.clear();
  await Promise.all(db.tables.map((t) => t.clear()));
});

describe('Importar un día', () => {
  it('muestra la vista previa, guarda y abre el día agrupado por bloque', async () => {
    render(<App />);
    expect(await screen.findByText('No hay días cargados en este mes')).toBeInTheDocument();

    const dialog = await importSample();
    const preview = within(dialog).getByRole('region', { name: 'Vista previa' });
    expect(within(preview).getByText(/7 ejercicios en 6 bloques/)).toBeInTheDocument();
    expect(within(preview).getByText('Turkish Get-Up')).toBeInTheDocument();
    expect(await within(dialog).findByRole('textbox', { name: 'Nombre del día' })).toHaveValue('Día 1');

    fireEvent.click(within(dialog).getByRole('button', { name: 'Guardar' }));

    await waitFor(() => expect(heading()).toHaveTextContent('Día 1'));
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(screen.getByText('KB 16 + 15 kg')).toBeInTheDocument();
    expect(screen.getAllByText('4 × 5')).toHaveLength(1);
    expect(screen.getByText('Resistencia media')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Atrás' }));
    await waitFor(() => expect(heading()).toHaveTextContent('Entreno'));
    expect(await screen.findByText(/7 ejercicios · Sin sesiones todavía/)).toBeInTheDocument();
  });

  it('muestra el error si falta la columna Ejercicio y no deja guardar', async () => {
    render(<App />);
    const dialog = await importSample('Bloque,Objetivo\nFuerza,5x5');
    expect(within(dialog).getByText(/No encontré la columna «Ejercicio»/)).toBeInTheDocument();
    expect(within(dialog).getByRole('button', { name: 'Guardar' })).toBeDisabled();
  });

  it('con el mismo nombre ofrece reemplazar y no duplica el día', async () => {
    render(<App />);
    let dialog = await importSample();
    fireEvent.click(within(dialog).getByRole('button', { name: 'Guardar' }));
    await waitFor(() => expect(heading()).toHaveTextContent('Día 1'));
    fireEvent.click(screen.getByRole('button', { name: 'Atrás' }));

    dialog = await importSample();
    const nameInput = within(dialog).getByRole('textbox', { name: 'Nombre del día' });
    await waitFor(() => expect(nameInput).toHaveValue('Día 2'));
    fireEvent.change(nameInput, { target: { value: 'día 1' } });
    expect(within(dialog).getByText(/Ya existe «Día 1»/)).toBeInTheDocument();

    fireEvent.click(within(dialog).getByRole('button', { name: 'Reemplazar' }));
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    expect(await db.days.count()).toBe(1);
  });
});

describe('Día', () => {
  async function openImportedDay() {
    render(<App />);
    const dialog = await importSample();
    fireEvent.click(within(dialog).getByRole('button', { name: 'Guardar' }));
    await waitFor(() => expect(heading()).toHaveTextContent('Día 1'));
  }

  it('se edita: nombre, ejercicio eliminado y validación', async () => {
    await openImportedDay();
    fireEvent.click(screen.getByRole('button', { name: /Editar día/ }));
    await waitFor(() => expect(heading()).toHaveTextContent('Editar día'));

    const card = await screen.findByRole('article', { name: 'Turkish Get-Up' });
    fireEvent.click(within(card).getByRole('button', { name: 'Eliminar ejercicio' }));
    fireEvent.click(screen.getByRole('button', { name: 'Agregar ejercicio' }));
    fireEvent.click(screen.getByRole('button', { name: 'Guardar cambios' }));
    expect(await screen.findByText(/Hay ejercicios sin nombre/)).toBeInTheDocument();

    const empty = screen.getByRole('article', { name: 'Ejercicio 7' });
    fireEvent.change(within(empty).getByRole('textbox', { name: 'Ejercicio' }), { target: { value: 'Plancha' } });
    fireEvent.change(within(empty).getByRole('textbox', { name: 'Objetivo' }), { target: { value: '3x30s' } });
    fireEvent.change(screen.getByRole('textbox', { name: 'Nombre del día' }), { target: { value: 'Potencia' } });
    fireEvent.click(screen.getByRole('button', { name: 'Guardar cambios' }));

    await waitFor(() => expect(heading()).toHaveTextContent('Potencia'));
    expect(screen.queryByText('Turkish Get-Up')).not.toBeInTheDocument();
    expect(screen.getByText('Plancha')).toBeInTheDocument();
  });

  it('se elimina con confirmación', async () => {
    await openImportedDay();
    fireEvent.click(screen.getByRole('button', { name: /Eliminar día/ }));
    const dialog = screen.getByRole('dialog', { name: '¿Eliminar Día 1?' });
    fireEvent.click(within(dialog).getByRole('button', { name: 'Eliminar' }));

    await waitFor(() => expect(heading()).toHaveTextContent('Entreno'));
    expect(await screen.findByText('No hay días cargados en este mes')).toBeInTheDocument();
    expect(await db.days.count()).toBe(0);
  });
});
