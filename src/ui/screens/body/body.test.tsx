import 'fake-indexeddb/auto';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { beforeEach, describe, expect, it } from 'vitest';
import { App } from '../../../App';
import { db } from '../../../data/db';
import { saveCheckin, saveWeight } from '../../../data/repo/body';
import { saveImportedDay } from '../../../data/repo/days';
import { addDays, toISODate, toMonth } from '../../../domain/dates';
import { draftItem } from '../../../domain/importDay';

const today = toISODate();

beforeEach(async () => {
  localStorage.clear();
  sessionStorage.clear();
  await Promise.all(db.tables.map((t) => t.clear()));
});

describe('Peso de hoy', () => {
  it('se registra en 2 toques con el último peso precargado y se ve en el inicio', async () => {
    await saveWeight(addDays(today, -1), 81.4);
    render(<App />);

    fireEvent.click(await screen.findByRole('button', { name: '⚖ Peso de hoy' }));
    const sheet = await screen.findByRole('dialog', { name: 'Peso de hoy' });
    await waitFor(() => expect(within(sheet).getByRole('spinbutton', { name: 'Peso en kg' })).toHaveValue(81.4));
    fireEvent.click(within(sheet).getByRole('button', { name: 'Restar 0,1 kg' }));
    fireEvent.click(within(sheet).getByRole('button', { name: 'Guardar' }));

    expect(await screen.findByRole('button', { name: '⚖ 81,3 kg' })).toBeInTheDocument();
    expect(await db.bodyWeights.get(today)).toMatchObject({ kg: 81.3 });
  });

  it('avisa si la fecha elegida ya tiene un registro', async () => {
    await saveWeight(addDays(today, -1), 81.4);
    render(<App />);
    fireEvent.click(await screen.findByRole('button', { name: '⚖ Peso de hoy' }));
    const sheet = await screen.findByRole('dialog', { name: 'Peso de hoy' });
    fireEvent.change(await within(sheet).findByLabelText('Fecha'), { target: { value: addDays(today, -1) } });
    expect(within(sheet).getByText(/Ya registraste 81,4 kg/)).toBeInTheDocument();
  });
});

describe('Check-in', () => {
  it('guarda cada campo al tocarlo y resume el día en el inicio', async () => {
    render(<App />);
    fireEvent.click(await screen.findByRole('button', { name: '☀ Check-in' }));
    const sheet = screen.getByRole('dialog', { name: 'Check-in de hoy' });

    fireEvent.click(await within(sheet).findByRole('button', { name: 'Sueño 4' }));
    await waitFor(async () => expect((await db.checkins.get(today))?.sleep).toBe(4));
    fireEvent.click(within(sheet).getByRole('button', { name: 'Energía 3' }));
    for (let i = 0; i < 3; i++) {
      fireEvent.click(within(sheet).getByRole('button', { name: 'Más: Porciones de proteína' }));
      await waitFor(async () => expect((await db.checkins.get(today))?.proteinPortions).toBe(i));
    }
    // Tocar de nuevo el valor elegido lo borra.
    fireEvent.click(within(sheet).getByRole('button', { name: 'Energía 3' }));
    await waitFor(async () => expect((await db.checkins.get(today))?.energy).toBeUndefined());
    fireEvent.click(within(sheet).getByRole('button', { name: 'Listo' }));

    expect(await screen.findByRole('button', { name: '😴 4 · 🥩 2/4' })).toBeInTheDocument();
  });
});

describe('Progreso: peso y bienestar', () => {
  it('muestra último peso, tendencia, meses y registros', async () => {
    await saveWeight(addDays(today, -8), 82);
    await saveWeight(addDays(today, -1), 81);
    await saveWeight(today, 80.6);
    render(<App />);
    fireEvent.click(screen.getByRole('button', { name: 'Progreso' }));
    fireEvent.click(await screen.findByRole('button', { name: 'Peso' }));

    const lastCard = (await screen.findByText('Peso', { selector: '.stat__label' })).closest<HTMLElement>('.stat')!;
    expect(within(lastCard).getByText('80,6 kg')).toBeInTheDocument();
    expect(within(lastCard).getByText(/\(bajando\)/)).toBeInTheDocument();
    expect(screen.getByRole('img', { name: 'Peso corporal: último 80,6 kg' })).toBeInTheDocument();
    expect(screen.getByText('Promedio 7 días')).toBeInTheDocument();
    expect(screen.getAllByRole('button', { name: /kg$/ })).toHaveLength(3);
  });

  it('% de grasa opcional: se carga, muestra composición y su propio gráfico', async () => {
    await saveWeight(addDays(today, -1), 81, { bodyFatPct: 18.4 });
    render(<App />);
    fireEvent.click(await screen.findByRole('button', { name: '⚖ Peso de hoy' }));
    const sheet = await screen.findByRole('dialog', { name: 'Peso de hoy' });
    const fat = within(sheet).getByRole('spinbutton', { name: '% de grasa (opcional)' });
    expect(fat).toHaveValue(null);
    expect(fat).toHaveAttribute('placeholder', 'último: 18,4');
    fireEvent.change(fat, { target: { value: '18' } });
    expect(within(sheet).getByText(/≈ 14,6 kg de grasa · 66,4 kg de masa magra/)).toBeInTheDocument();
    fireEvent.click(within(sheet).getByRole('button', { name: 'Guardar' }));
    await waitFor(async () => expect(await db.bodyWeights.get(today)).toMatchObject({ kg: 81, bodyFatPct: 18 }));

    fireEvent.click(screen.getByRole('button', { name: 'Progreso' }));
    fireEvent.click(await screen.findByRole('button', { name: 'Peso' }));
    expect(await screen.findByRole('img', { name: '% de grasa: último 18 %' })).toBeInTheDocument();
    expect(screen.getByText(/≈ 14,6 kg grasa · 66,4 kg magra/)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /: 81 kg · 18 %$/ })).toBeInTheDocument();
  });

  it('muestra los gráficos de bienestar y abre un check-in pasado', async () => {
    await saveCheckin(addDays(today, -2), { sleep: 3, proteinPortions: 4 });
    await saveCheckin(today, { energy: 5 });
    render(<App />);
    fireEvent.click(screen.getByRole('button', { name: 'Progreso' }));
    fireEvent.click(await screen.findByRole('button', { name: 'Bienestar' }));

    expect(await screen.findByRole('img', { name: /^Sueño/ })).toBeInTheDocument();
    expect(screen.getByRole('img', { name: /^Energía/ })).toBeInTheDocument();
    expect(screen.getByRole('img', { name: /^Porciones de proteína/ })).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /😴 3 · 🥩 4\/4/ }));
    expect(screen.getByRole('dialog', { name: /^Check-in del / })).toBeInTheDocument();
  });
});

describe('Revisión del mes', () => {
  it('incluye peso y check-in del mes', async () => {
    await saveImportedDay({ month: toMonth(), name: 'Día 1', items: [draftItem('Core', 'Swing', '5x10', 'KB 24 kg')], sourceText: '' });
    await saveWeight(today, 80);
    await saveCheckin(today, { sleep: 4, proteinPortions: 5 });
    render(<App />);
    fireEvent.click(await screen.findByRole('button', { name: 'Revisión del mes' }));

    const body = await screen.findByRole('region', { name: 'Cuerpo y bienestar' });
    expect(within(body).getByText('Peso: promedio 80 kg (80–80 kg)')).toBeInTheDocument();
    expect(within(body).getByText('Check-in: sueño 4 · proteína 5 porciones/día (objetivo cumplido 1 de 1 días)')).toBeInTheDocument();
  });
});
