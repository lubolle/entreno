import 'fake-indexeddb/auto';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { App } from '../../../App';
import { db } from '../../../data/db';
import { saveImportedDay } from '../../../data/repo/days';
import { finishSession, saveResult, startSession } from '../../../data/repo/sessions';
import { toMonth } from '../../../domain/dates';
import { draftItem, importDay } from '../../../domain/importDay';
import { toggleOk } from '../../../domain/session';
import sample from '../../../test/fixtures/dia-ejemplo.tsv?raw';

const heading = () => screen.getByRole('heading', { level: 1 });

async function dayWithOkSessions(count: number) {
  const result = importDay(sample);
  if (!result.ok) throw new Error(result.error);
  const dayId = await saveImportedDay({ month: toMonth(), name: 'Día 1', items: result.items, sourceText: sample });
  const day = (await db.days.get(dayId))!;
  for (let i = 0; i < count; i++) {
    const id = await startSession(dayId, `${toMonth()}-0${i + 1}`);
    for (const item of day.items.slice(0, 2)) {
      await saveResult(id, toggleOk({ itemUid: item.uid, exerciseId: item.exerciseId, status: 'pending', asPlanned: false }, item));
    }
    await finishSession(id);
  }
  return day;
}

beforeEach(async () => {
  localStorage.clear();
  sessionStorage.clear();
  await Promise.all(db.tables.map((t) => t.clear()));
});

afterEach(() => vi.restoreAllMocks());

describe('Mes: adherencia, revisión y exportar', () => {
  it('muestra la adherencia y la revisión con sugerencias', async () => {
    await dayWithOkSessions(2);
    render(<App />);

    expect(await screen.findByRole('progressbar', { name: 'Ejercicios completados' })).toHaveAttribute('aria-valuenow', '4');
    expect(screen.getByText('29 %')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Revisión del mes' }));
    await waitFor(() => expect(heading()).toHaveTextContent(/^Revisión · /));

    const clean = await screen.findByRole('article', { name: 'KB Clean + Push Press unilateral' });
    expect(within(clean).getByText('S1 y S2 completos con 16 kg')).toBeInTheDocument();
    expect(within(clean).getByText('→ Probá 20 kg o 4×6')).toBeInTheDocument();
    const thruster = screen.getByRole('article', { name: 'Thruster con 2 KB (rack)' });
    expect(within(thruster).getByText('→ Igualá las pesas: 16 + 16 kg')).toBeInTheDocument();
    expect(screen.getByText('· 5 sin datos')).toBeInTheDocument();

    // Sin portapapeles (jsdom / fuera de HTTPS) ofrece copiar a mano.
    fireEvent.click(screen.getByRole('button', { name: 'Copiar como texto' }));
    const sheet = await screen.findByRole('dialog', { name: 'Copiar revisión' });
    expect((within(sheet).getByRole('textbox') as HTMLTextAreaElement).value).toMatch(/^Revisión — /);
  });

  it('exporta el mes a CSV con la columna Día y las sesiones', async () => {
    await dayWithOkSessions(1);
    const blobs: Blob[] = [];
    URL.createObjectURL = vi.fn((blob: Blob) => {
      blobs.push(blob);
      return 'blob:test';
    });
    URL.revokeObjectURL = vi.fn();
    const click = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {});
    render(<App />);

    fireEvent.click(await screen.findByRole('button', { name: 'Exportar mes' }));
    expect(click).toHaveBeenCalledOnce();
    // Blob.text() descarta el BOM al decodificar: se verifica en los bytes.
    expect([...new Uint8Array(await blobs[0].arrayBuffer()).slice(0, 3)]).toEqual([0xef, 0xbb, 0xbf]);
    const text = await blobs[0].text();
    expect(text.split('\n')[0].replace(/^﻿/, '')).toBe('Día,Bloque,Ejercicio,Objetivo,Peso Base,Sesión 1,Sesión 2,Sesión 3,Sesión 4');
    expect(text).toContain('Día 1,Potencia,KB Clean + Push Press unilateral');
    expect(text.split('\n')[1].endsWith(',ok,,,')).toBe(true);
  });
});

describe('Progreso por ejercicio', () => {
  it('lista ejercicios con su última carga y abre el detalle con récords, gráfico e historial', async () => {
    await dayWithOkSessions(2);
    render(<App />);
    fireEvent.click(screen.getByRole('button', { name: 'Progreso' }));

    const row = await screen.findByRole('button', { name: /^KB Clean \+ Push Press unilateral/ });
    expect(row).toHaveTextContent(/Última: .* · 16 kg/);
    fireEvent.click(row);

    await waitFor(() => expect(heading()).toHaveTextContent('KB Clean + Push Press unilateral'));
    expect(await screen.findByText('Mayor carga')).toBeInTheDocument();
    expect(screen.getByRole('img', { name: /de 16 a 16 kg/ })).toBeInTheDocument();
    expect(screen.getByText('1RM estimado')).toBeInTheDocument();
    expect(screen.getAllByRole('row')).toHaveLength(3);
  });

  it('une un ejercicio con otro y suma su historial', async () => {
    const day = await dayWithOkSessions(1);
    await saveImportedDay({ month: toMonth(), name: 'Día 2', items: [draftItem('Core', 'TGU', '', 'KB 16 kg')], sourceText: '' });
    render(<App />);
    fireEvent.click(screen.getByRole('button', { name: 'Progreso' }));
    fireEvent.click(await screen.findByRole('button', { name: /^TGU/ }));

    fireEvent.click(await screen.findByRole('button', { name: 'Unir con otro ejercicio' }));
    const sheet = screen.getByRole('dialog', { name: 'Unir con otro ejercicio' });
    fireEvent.change(within(sheet).getByRole('searchbox', { name: 'Buscar' }), { target: { value: 'turkish' } });
    fireEvent.click(await within(sheet).findByRole('radio', { name: 'Turkish Get-Up' }));
    fireEvent.click(within(sheet).getByRole('button', { name: 'Unir' }));

    await waitFor(() => expect(heading()).toHaveTextContent('Progreso'));
    expect(screen.queryByRole('button', { name: /^TGU/ })).not.toBeInTheDocument();
    const tgu = day.items.find((i) => i.name === 'Turkish Get-Up')!;
    expect((await db.exercises.get(tgu.exerciseId))!.aliases).toEqual(['tgu']);
  });
});

describe('Ajustes', () => {
  it('edita las pesas KB y las columnas de la grilla', async () => {
    render(<App />);
    fireEvent.click(screen.getByRole('button', { name: 'Ajustes' }));

    fireEvent.click(await screen.findByRole('button', { name: /Pesas KB disponibles/ }));
    const sheet = screen.getByRole('dialog', { name: 'Pesas KB disponibles' });
    fireEvent.click(within(sheet).getByRole('button', { name: '8 kg ✕' }));
    fireEvent.change(within(sheet).getByRole('spinbutton', { name: 'Nueva pesa en kg' }), { target: { value: '18' } });
    fireEvent.click(within(sheet).getByRole('button', { name: 'Agregar' }));
    fireEvent.click(within(sheet).getByRole('button', { name: 'Guardar' }));
    await waitFor(async () =>
      expect((await db.settings.get('kbSequence'))?.value).toEqual([12, 16, 18, 20, 24, 28, 32]),
    );

    fireEvent.click(screen.getByRole('button', { name: 'Más: Columnas' }));
    await waitFor(async () => expect((await db.settings.get('sessionColumns'))?.value).toBe(5));
  });
});
