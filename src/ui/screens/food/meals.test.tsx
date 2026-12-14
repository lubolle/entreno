import 'fake-indexeddb/auto';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { beforeEach, describe, expect, it } from 'vitest';
import { App } from '../../../App';
import { db } from '../../../data/db';
import { addEntries, saveFavorite } from '../../../data/repo/meals';
import { addDays, toISODate } from '../../../domain/dates';

const today = toISODate();
const yesterday = addDays(today, -1);

async function openMeals() {
  render(<App />);
  fireEvent.click(screen.getByRole('button', { name: 'Comidas' }));
  return screen.findByRole('region', { name: 'Desayuno' });
}

/** Botón de una entrada: su texto seguido de la proteína estimada. */
const entry = (text: string) => ({ name: new RegExp(`^${text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\s*(≈|\\?|$)`) });

async function addTo(section: HTMLElement, text: string) {
  const input = within(section).getByRole('textbox', { name: /^Agregar a/ });
  fireEvent.change(input, { target: { value: text } });
  fireEvent.submit(input.closest('form')!);
  await within(section).findByRole('button', entry(text));
}

beforeEach(async () => {
  localStorage.clear();
  sessionStorage.clear();
  await Promise.all(db.tables.map((t) => t.clear()));
});

describe('Comidas del día', () => {
  it('agrega entradas en texto libre, sin calorías, y sugiere lo ya cargado', async () => {
    await addEntries(yesterday, 'desayuno', ['Tostada con palta']);
    const desayuno = await openMeals();
    expect(screen.getByRole('heading', { level: 2, name: 'Hoy' })).toBeInTheDocument();

    await addTo(desayuno, 'Café con leche');
    const input = within(desayuno).getByRole('textbox', { name: 'Agregar a Desayuno' });
    expect(input).toHaveValue('');

    fireEvent.focus(input);
    fireEvent.change(input, { target: { value: 'palta' } });
    const suggestions = await within(desayuno).findByRole('list', { name: 'Sugerencias para Desayuno' });
    fireEvent.click(within(suggestions).getByRole('button', { name: 'Tostada con palta' }));

    await within(desayuno).findByRole('button', entry('Tostada con palta'));
    expect((await db.mealEntries.where('date').equals(today).toArray()).map((e) => e.text)).toEqual(['Café con leche', 'Tostada con palta']);
    expect(screen.queryByText(/kcal|calor/i)).not.toBeInTheDocument();
  });

  it('guarda lo escrito al salir del campo, sin tocar Listo', async () => {
    const desayuno = await openMeals();
    const input = within(desayuno).getByRole('textbox', { name: 'Agregar a Desayuno' });
    fireEvent.focus(input);
    fireEvent.change(input, { target: { value: '2 huevos revueltos' } });
    fireEvent.blur(input);
    await within(desayuno).findByRole('button', entry('2 huevos revueltos'));
    expect(await db.mealEntries.count()).toBe(1);
  });

  it('guarda la nota del día mientras se escribe', async () => {
    await openMeals();
    fireEvent.change(screen.getByRole('textbox', { name: 'Nota del día' }), { target: { value: 'comí afuera' } });
    await waitFor(async () => expect((await db.dayNotes.get(today))?.text).toBe('comí afuera'));
  });

  it('edita, mueve a otra comida y elimina una entrada', async () => {
    await addEntries(today, 'almuerzo', ['Milanesa', 'Ensalada']);
    await openMeals();
    const almuerzo = screen.getByRole('region', { name: 'Almuerzo' });
    fireEvent.click(await within(almuerzo).findByRole('button', entry('Milanesa')));

    let sheet = screen.getByRole('dialog', { name: 'Editar comida' });
    fireEvent.change(within(sheet).getByRole('textbox', { name: 'Qué comiste' }), { target: { value: 'Milanesa con puré' } });
    fireEvent.click(within(within(sheet).getByRole('group', { name: 'Mover a' })).getByRole('button', { name: 'Cena' }));
    fireEvent.click(within(sheet).getByRole('button', { name: 'Guardar' }));

    const cena = screen.getByRole('region', { name: 'Cena' });
    fireEvent.click(await within(cena).findByRole('button', entry('Milanesa con puré')));
    sheet = screen.getByRole('dialog', { name: 'Editar comida' });
    fireEvent.click(within(sheet).getByRole('button', { name: 'Eliminar' }));
    await waitFor(() => expect(within(cena).queryByRole('button', entry('Milanesa con puré'))).not.toBeInTheDocument());
    expect(within(almuerzo).getByRole('button', entry('Ensalada'))).toBeInTheDocument();
  });

  it('copia el desayuno de ayer, guarda y carga favoritas', async () => {
    await addEntries(yesterday, 'desayuno', ['Avena', 'Café']);
    await saveFavorite('Merienda post-entreno', 'merienda', ['Yogur', 'Banana']);
    const desayuno = await openMeals();

    fireEvent.click(within(desayuno).getByRole('button', { name: 'Opciones de Desayuno' }));
    let sheet = screen.getByRole('dialog', { name: 'Desayuno' });
    fireEvent.click(await within(sheet).findByRole('button', { name: 'Copiar 2 entradas' }));
    await within(desayuno).findByRole('button', entry('Avena'));

    fireEvent.click(within(desayuno).getByRole('button', { name: 'Opciones de Desayuno' }));
    sheet = screen.getByRole('dialog', { name: 'Desayuno' });
    fireEvent.click(within(sheet).getByRole('button', { name: 'Guardar como favorita' }));
    await waitFor(async () => expect((await db.favorites.toArray()).map((f) => f.name)).toContain('Desayuno de siempre'));

    const merienda = screen.getByRole('region', { name: 'Merienda' });
    fireEvent.click(within(merienda).getByRole('button', { name: 'Opciones de Merienda' }));
    sheet = screen.getByRole('dialog', { name: 'Merienda' });
    const fav = (await within(sheet).findByText('Merienda post-entreno')).closest<HTMLElement>('.favorite')!;
    fireEvent.click(within(fav).getByRole('button', { name: 'Cargar' }));
    await within(merienda).findByRole('button', entry('Banana'));
  });

  it('el contador de proteína es el mismo registro que el check-in, y la nota se guarda', async () => {
    await openMeals();
    fireEvent.click(await screen.findByRole('button', { name: 'Más: Porciones de proteína' }));
    fireEvent.click(screen.getByRole('button', { name: 'Más: Porciones de proteína' }));
    await waitFor(async () => expect((await db.checkins.get(today))?.proteinPortions).toBe(1));

    const note = screen.getByRole('textbox', { name: 'Nota del día' });
    fireEvent.change(note, { target: { value: 'Asado familiar' } });
    fireEvent.blur(note);
    await waitFor(async () => expect((await db.dayNotes.get(today))?.text).toBe('Asado familiar'));
  });
});

describe('Semana y búsqueda', () => {
  it('la semana resume cada día y abre el día al tocarlo', async () => {
    await addEntries(today, 'cena', ['Pescado al horno']);
    await openMeals();
    fireEvent.click(screen.getByRole('button', { name: 'Semana' }));

    const todayCard = await screen.findByRole('button', { name: /^Hoy/ });
    expect(todayCard).toHaveTextContent('Cena: Pescado al horno');
    fireEvent.click(todayCard);
    expect(await screen.findByRole('region', { name: 'Cena' })).toHaveTextContent('Pescado al horno');
  });

  it('busca en el historial sin tildes y abre el día del resultado', async () => {
    await addEntries(addDays(today, -3), 'almuerzo', ['Salmón con arroz']);
    await openMeals();
    fireEvent.click(screen.getByRole('button', { name: 'Buscar en el historial' }));

    fireEvent.change(await screen.findByRole('searchbox', { name: 'Buscar comida' }), { target: { value: 'salmon' } });
    fireEvent.click(await screen.findByRole('button', { name: /Almuerzo.*Salmón con arroz/ }));

    await waitFor(() => expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('Comidas'));
    expect(await screen.findByRole('region', { name: 'Almuerzo' })).toHaveTextContent('Salmón con arroz');
  });
});
