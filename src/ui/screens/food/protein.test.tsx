import 'fake-indexeddb/auto';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { beforeEach, describe, expect, it } from 'vitest';
import { App } from '../../../App';
import { db } from '../../../data/db';
import { saveWeight } from '../../../data/repo/body';
import { addEntries } from '../../../data/repo/meals';
import { toISODate } from '../../../domain/dates';

const today = toISODate();

async function openMeals() {
  render(<App />);
  fireEvent.click(screen.getByRole('button', { name: 'Comidas' }));
  return screen.findByRole('region', { name: 'Desayuno' });
}

const estimateBar = () => screen.findByRole('progressbar', { name: 'Proteína estimada' });

beforeEach(async () => {
  localStorage.clear();
  sessionStorage.clear();
  await Promise.all(db.tables.map((t) => t.clear()));
});

describe('Proteína estimada (R13)', () => {
  it('estima cada entrada, la comida y el día contra el objetivo por peso', async () => {
    await saveWeight(today, 80);
    await addEntries(today, 'desayuno', ['2 huevos revueltos + 2 tostadas con mantequilla de maní']);
    await addEntries(today, 'almuerzo', ['150 g de pollo con arroz']);
    const desayuno = await openMeals();

    expect(await within(desayuno).findByRole('button', { name: /^2 huevos revueltos.*≈ 22 g$/ })).toBeInTheDocument();
    expect(within(screen.getByRole('region', { name: 'Almuerzo' })).getAllByText('≈ 49 g')).toHaveLength(2);
    const bar = await estimateBar();
    expect(bar).toHaveAttribute('aria-valuenow', '71');
    expect(bar).toHaveAttribute('aria-valuemax', '130');
    expect(screen.getByText('≈ 71 / 130 g')).toBeInTheDocument();
  });

  it('una parte sin dato se asigna a un alimento y queda aprendida', async () => {
    await addEntries(today, 'merienda', ['Yogurísimo pro con banana']);
    await openMeals();
    const merienda = screen.getByRole('region', { name: 'Merienda' });
    fireEvent.click(await within(merienda).findByRole('button', { name: /^Yogurísimo pro/ }));
    expect(await screen.findByText(/\+ 1 sin dato/)).toBeInTheDocument();

    let sheet = screen.getByRole('dialog', { name: 'Editar comida' });
    fireEvent.click(await within(sheet).findByRole('button', { name: '«yogurisimo pro» es…' }));
    sheet = screen.getByRole('dialog', { name: '«yogurisimo pro» es…' });
    fireEvent.change(within(sheet).getByRole('searchbox', { name: 'Buscar alimento' }), { target: { value: 'proteico' } });
    fireEvent.click(within(sheet).getByRole('radio', { name: /^Yogur alto en proteína/ }));
    fireEvent.click(within(sheet).getByRole('button', { name: 'Elegir' }));

    sheet = await screen.findByRole('dialog', { name: 'Editar comida' });
    expect(await within(sheet).findByText('1 × Yogur alto en proteína')).toBeInTheDocument();
    fireEvent.click(within(sheet).getByRole('button', { name: 'Guardar' }));
    expect(await within(merienda).findByRole('button', { name: /≈ 16 g$/ })).toBeInTheDocument();
    expect((await db.foods.where('name').equals('Yogur alto en proteína').first())!.aliases).toContain('yogurisimo pro');
  });

  it('crea un alimento nuevo desde una parte sin dato y fija gramos a mano', async () => {
    await addEntries(today, 'snack', ['barrita de cereal', 'algo raro']);
    await openMeals();
    const snacks = screen.getByRole('region', { name: 'Snacks' });

    fireEvent.click(await within(snacks).findByRole('button', { name: /^barrita de cereal/ }));
    fireEvent.click(await screen.findByRole('button', { name: 'Nuevo alimento: barrita de cereal' }));
    const foodSheet = screen.getByRole('dialog', { name: 'Nuevo alimento' });
    expect(within(foodSheet).getByRole('textbox', { name: 'Nombre' })).toHaveValue('Barrita de cereal');
    fireEvent.change(within(foodSheet).getByRole('textbox', { name: 'Proteína por unidad (g)' }), { target: { value: '2,5' } });
    fireEvent.click(within(foodSheet).getByRole('button', { name: 'Guardar' }));
    fireEvent.click(within(await screen.findByRole('dialog', { name: 'Editar comida' })).getByRole('button', { name: 'Guardar' }));
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    expect(within(snacks).getByRole('button', { name: /^barrita de cereal.*≈ 3 g$/ })).toBeInTheDocument();

    fireEvent.click(within(snacks).getByRole('button', { name: /^algo raro/ }));
    const sheet = await screen.findByRole('dialog', { name: 'Editar comida' });
    fireEvent.change(within(sheet).getByRole('textbox', { name: /Fijar gramos a mano/ }), { target: { value: '10' } });
    fireEvent.click(within(sheet).getByRole('button', { name: 'Guardar' }));
    expect(await within(snacks).findByRole('button', { name: /^algo raro.*≈ 10 g$/ })).toBeInTheDocument();
    await waitFor(async () => expect((await estimateBar()).getAttribute('aria-valuenow')).toBe('13'));
  });

  it('editar un alimento en Ajustes recalcula lo cargado', async () => {
    await addEntries(today, 'desayuno', ['2 huevos']);
    render(<App />);
    fireEvent.click(screen.getByRole('button', { name: 'Ajustes' }));
    fireEvent.click(await screen.findByRole('button', { name: /^Alimentos/ }));
    fireEvent.change(await screen.findByRole('searchbox', { name: 'Buscar alimento' }), { target: { value: 'huevo' } });
    fireEvent.click(await screen.findByRole('button', { name: /^Huevo6 g por unidad/ }));
    const sheet = screen.getByRole('dialog', { name: 'Editar alimento' });
    fireEvent.change(within(sheet).getByRole('textbox', { name: 'Proteína por unidad (g)' }), { target: { value: '7' } });
    fireEvent.click(within(sheet).getByRole('button', { name: 'Guardar' }));
    await screen.findByRole('button', { name: /^Huevo7 g por unidad/ });

    fireEvent.click(screen.getByRole('button', { name: 'Comidas' }));
    const desayuno = await screen.findByRole('region', { name: 'Desayuno' });
    expect(await within(desayuno).findByRole('button', { name: /^2 huevos.*≈ 14 g$/ })).toBeInTheDocument();
  });
});
