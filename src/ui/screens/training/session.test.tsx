import 'fake-indexeddb/auto';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { beforeEach, describe, expect, it } from 'vitest';
import { App } from '../../../App';
import { db } from '../../../data/db';
import { saveImportedDay } from '../../../data/repo/days';
import { startSession } from '../../../data/repo/sessions';
import { toMonth } from '../../../domain/dates';
import { importDay } from '../../../domain/importDay';
import sample from '../../../test/fixtures/dia-ejemplo.tsv?raw';

const heading = () => screen.getByRole('heading', { level: 1 });
const card = (name: string) => screen.findByRole('article', { name });

function sampleItems() {
  const result = importDay(sample);
  if (!result.ok) throw new Error(result.error);
  return result.items;
}

async function addDay(name: string) {
  return saveImportedDay({ month: toMonth(), name, items: sampleItems(), sourceText: sample });
}

async function openDay(name: string) {
  fireEvent.click(await screen.findByRole('button', { name: new RegExp(`^${name}`) }));
  await waitFor(() => expect(heading()).toHaveTextContent(name));
}

async function startFromDay() {
  fireEvent.click(await screen.findByRole('button', { name: 'Empezar sesión' }));
  await waitFor(() => expect(heading()).toHaveTextContent('Día 1 · S1'));
}

beforeEach(async () => {
  localStorage.clear();
  sessionStorage.clear();
  await Promise.all(db.tables.map((t) => t.clear()));
});

describe('Sesión en el gimnasio', () => {
  it('OK en un toque, Cambiar carga y nota, y se guarda al momento', async () => {
    await addDay('Día 1');
    render(<App />);
    await openDay('Día 1');
    await startFromDay();

    const tgu = await card('Turkish Get-Up');
    const ok = within(tgu).getByRole('button', { name: 'OK' });
    fireEvent.click(ok);
    await waitFor(() => expect(ok).toHaveAttribute('aria-pressed', 'true'));

    const thruster = await card('Thruster con 2 KB (rack)');
    fireEvent.click(within(thruster).getByRole('button', { name: 'Cambiar' }));
    const sheet = screen.getByRole('dialog', { name: 'Thruster con 2 KB (rack)' });
    expect(within(sheet).getByRole('spinbutton', { name: 'Carga 1 en kg' })).toHaveValue(16);
    expect(within(sheet).getByRole('spinbutton', { name: 'Carga 2 en kg' })).toHaveValue(15);
    fireEvent.click(within(within(sheet).getByRole('group', { name: 'Pesas para carga 2' })).getByRole('button', { name: '16' }));
    fireEvent.change(within(sheet).getByRole('textbox', { name: 'Nota' }), { target: { value: 'costó' } });
    fireEvent.click(within(sheet).getByRole('button', { name: 'Guardar' }));

    expect(await within(thruster).findByText('Registrado: 16 + 16 kg · costó')).toBeInTheDocument();
    const [session] = await db.sessions.toArray();
    expect(session.results.filter((r) => r.status === 'done')).toHaveLength(2);
  });

  it('series precargadas: marcar una arranca el descanso y deja el ítem parcial', async () => {
    await addDay('Día 1');
    render(<App />);
    await openDay('Día 1');
    await startFromDay();

    const clean = await card('KB Clean + Push Press unilateral');
    fireEvent.click(within(clean).getByRole('button', { name: 'Series' }));
    const sheet = screen.getByRole('dialog', { name: 'KB Clean + Push Press unilateral' });
    expect(within(sheet).getAllByRole('spinbutton', { name: /kg$/ }).map((i) => (i as HTMLInputElement).value)).toEqual([
      '16',
      '16',
      '16',
      '16',
    ]);
    expect(within(sheet).getByRole('spinbutton', { name: 'Serie 1: reps' })).toHaveValue(5);

    fireEvent.click(within(sheet).getByRole('button', { name: 'Serie 1 hecha' }));
    const timer = within(sheet).getByRole('timer', { name: 'Descanso entre series' });
    expect(within(timer).getByText('0:30')).toBeInTheDocument();
    fireEvent.click(within(sheet).getByRole('button', { name: 'Listo' }));

    expect(await within(clean).findByRole('button', { name: 'Series 1/4' })).toBeInTheDocument();
    expect(within(clean).getByText('Parcial · 16 kg · 1/4 series')).toBeInTheDocument();
  });

  it('OK completa todas las series con la carga base y arranca el descanso entre ejercicios', async () => {
    await addDay('Día 1');
    render(<App />);
    await openDay('Día 1');
    await startFromDay();

    const clean = await card('KB Clean + Push Press unilateral');
    fireEvent.click(within(clean).getByRole('button', { name: 'OK' }));

    expect(await within(clean).findByRole('button', { name: 'Series 4/4' })).toBeInTheDocument();
    const timer = screen.getByRole('timer', { name: 'Descanso entre ejercicios' });
    expect(within(timer).getByText('1:00')).toBeInTheDocument();
    const [session] = await db.sessions.toArray();
    expect(session.results.find((r) => r.sets)?.sets).toEqual(Array(4).fill({ kg: 16, reps: 5, done: true }));
  });

  it('completar las series indicadas marca el ejercicio sin tocar OK', async () => {
    await addDay('Día 1');
    render(<App />);
    await openDay('Día 1');
    await startFromDay();

    const tgu = await card('Turkish Get-Up');
    fireEvent.click(within(tgu).getByRole('button', { name: 'Series' }));
    const sheet = screen.getByRole('dialog', { name: 'Turkish Get-Up' });
    fireEvent.change(within(sheet).getByRole('spinbutton', { name: 'Serie 3: kg' }), { target: { value: '20' } });
    for (const n of [1, 2, 3]) fireEvent.click(within(sheet).getByRole('button', { name: `Serie ${n} hecha` }));
    expect(within(sheet).getByRole('timer', { name: 'Descanso entre ejercicios' })).toBeInTheDocument();
    fireEvent.click(within(sheet).getByRole('button', { name: 'Listo' }));

    await waitFor(() => expect(within(tgu).getByRole('button', { name: 'OK' })).toHaveAttribute('aria-pressed', 'true'));
    expect(within(tgu).getByText('Registrado: 16–20 kg · 2/2/2')).toBeInTheDocument();
  });

  it('los descansos se cambian desde la sesión y quedan guardados', async () => {
    await addDay('Día 1');
    render(<App />);
    await openDay('Día 1');
    await startFromDay();

    const summary = await screen.findByText('30 s entre series · 1 min entre ejercicios');
    fireEvent.click(within(summary.closest<HTMLElement>('.rest-card')!).getByRole('button', { name: 'Cambiar' }));
    const sheet = screen.getByRole('dialog', { name: 'Descansos' });
    fireEvent.click(within(within(sheet).getByRole('group', { name: 'Entre series: opciones' })).getByRole('button', { name: '45 s' }));
    fireEvent.change(within(sheet).getByRole('spinbutton', { name: 'Entre ejercicios en segundos' }), { target: { value: '90' } });
    fireEvent.click(within(sheet).getByRole('button', { name: 'Guardar' }));

    expect(await screen.findByText('45 s entre series · 1:30 min entre ejercicios')).toBeInTheDocument();
    expect(await db.settings.get('restBetweenSetsSec')).toEqual({ key: 'restBetweenSetsSec', value: 45 });

    fireEvent.click(within(await card('Turkish Get-Up')).getByRole('button', { name: 'OK' }));
    expect(await screen.findByRole('timer', { name: 'Descanso entre ejercicios' })).toHaveTextContent('1:30');
  });

  it('el EMOM arranca un temporizador por minuto', async () => {
    await addDay('Día 1');
    render(<App />);
    await openDay('Día 1');
    await startFromDay();

    const emom = await card("EMOM 12': min impar 10 swings, min par 6 burpees");
    fireEvent.click(within(emom).getByRole('button', { name: 'EMOM' }));
    const timer = screen.getByRole('timer');
    expect(within(timer).getByText('Minuto 1/12 · impar')).toBeInTheDocument();
    expect(within(timer).getByText('1:00')).toBeInTheDocument();
  });

  it('se restaura desde el inicio si se cierra la app', async () => {
    const dayId = await addDay('Día 1');
    await startSession(dayId);
    render(<App />);

    fireEvent.click(await screen.findByRole('button', { name: /Sesión en curso/ }));
    await waitFor(() => expect(heading()).toHaveTextContent('Día 1 · S1'));
  });

  it('finaliza con resumen y aparece en la grilla con 4 columnas', async () => {
    await addDay('Día 1');
    render(<App />);
    await openDay('Día 1');
    await startFromDay();

    fireEvent.click(within(await card('Turkish Get-Up')).getByRole('button', { name: 'OK' }));
    await waitFor(async () => expect((await db.sessions.toArray())[0].results.some((r) => r.status === 'done')).toBe(true));
    fireEvent.click(screen.getByRole('button', { name: 'Finalizar sesión' }));

    const summary = await screen.findByRole('region', { name: 'Resumen de la sesión' });
    expect(within(summary).getByText('1 hechos')).toBeInTheDocument();
    expect(within(summary).getByText('6 sin registrar')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Listo' }));
    await waitFor(() => expect(heading()).toHaveTextContent(/^Día 1$/));
    fireEvent.click(await screen.findByRole('button', { name: 'Grilla' }));

    const table = await screen.findByRole('table');
    expect(within(table).getAllByRole('columnheader').map((h) => h.textContent?.slice(0, 2))).toEqual([
      'Ej',
      'Pe',
      'S1',
      'S2',
      'S3',
      'S4',
    ]);
    expect(within(table).getByRole('button', { name: 'S1 Turkish Get-Up: ok' })).toHaveTextContent('✓');
  });

  it('con otra sesión en curso ofrece continuarla o descartarla', async () => {
    const day1 = await addDay('Día 1');
    await addDay('Día 2');
    await startSession(day1);
    render(<App />);
    await openDay('Día 2');

    fireEvent.click(await screen.findByRole('button', { name: 'Empezar sesión' }));
    const dialog = screen.getByRole('dialog', { name: 'Hay una sesión en curso' });
    fireEvent.click(within(dialog).getByRole('button', { name: 'Descartarla y empezar' }));

    await waitFor(() => expect(heading()).toHaveTextContent('Día 2 · S1'));
    expect(await db.sessions.count()).toBe(1);
  });
});
