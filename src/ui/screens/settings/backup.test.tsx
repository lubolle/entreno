import 'fake-indexeddb/auto';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { App } from '../../../App';
import { exportBackup } from '../../../data/backup';
import { db } from '../../../data/db';
import { saveWeight } from '../../../data/repo/body';
import { toISODate } from '../../../domain/dates';

beforeEach(async () => {
  localStorage.clear();
  sessionStorage.clear();
  await Promise.all(db.tables.map((t) => t.clear()));
});

afterEach(() => vi.restoreAllMocks());

function captureDownloads() {
  const blobs: Blob[] = [];
  URL.createObjectURL = vi.fn((blob: Blob) => {
    blobs.push(blob);
    return 'blob:test';
  });
  URL.revokeObjectURL = vi.fn();
  vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {});
  return blobs;
}

describe('Respaldo', () => {
  it('avisa en el inicio y al exportar desaparece el aviso', async () => {
    await saveWeight(toISODate(), 81);
    const blobs = captureDownloads();
    render(<App />);

    const reminder = await screen.findByText(/Todavía no hiciste un respaldo/);
    fireEvent.click(within(reminder.parentElement!).getByRole('button', { name: 'Exportar' }));

    await waitFor(() => expect(blobs).toHaveLength(1));
    const backup = JSON.parse(await blobs[0].text());
    expect(backup).toMatchObject({ app: 'rutina-alimento', version: 1 });
    expect(backup.data.bodyWeights).toHaveLength(1);
    await waitFor(() => expect(screen.queryByText(/Todavía no hiciste un respaldo/)).not.toBeInTheDocument());
  });

  it('importa un respaldo después de confirmar', async () => {
    await saveWeight('2026-12-01', 82);
    const text = JSON.stringify(await exportBackup());
    await Promise.all(db.tables.map((t) => t.clear()));
    await saveWeight('2026-12-05', 79);

    render(<App />);
    fireEvent.click(screen.getByRole('button', { name: 'Ajustes' }));
    fireEvent.change(await screen.findByLabelText('Archivo de respaldo'), {
      target: { files: [new File([text], 'entreno-respaldo.json', { type: 'application/json' })] },
    });

    const sheet = await screen.findByRole('dialog', { name: 'Importar respaldo' });
    expect(within(sheet).getByText(/1 registros de peso/)).toBeInTheDocument();
    fireEvent.click(within(sheet).getByRole('button', { name: 'Reemplazar mis datos' }));

    expect(await screen.findByRole('dialog', { name: 'Respaldo importado' })).toBeInTheDocument();
    expect((await db.bodyWeights.toArray()).map((w) => w.date)).toEqual(['2026-12-01']);
  });

  it('muestra el error si el archivo no es un respaldo', async () => {
    render(<App />);
    fireEvent.click(screen.getByRole('button', { name: 'Ajustes' }));
    fireEvent.change(await screen.findByLabelText('Archivo de respaldo'), {
      target: { files: [new File(['{"hola":1}'], 'otro.json')] },
    });
    expect(await screen.findByText('El archivo no es un respaldo de esta app.')).toBeInTheDocument();
  });
});
