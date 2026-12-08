import { describe, expect, it } from 'vitest';
import { formatLoad, parseLoad, parseResult, type Load } from './load';

describe('parseLoad (Apéndice A)', () => {
  it('KB 16 kg', () => {
    expect(parseLoad('KB 16 kg')).toEqual({ kind: 'kg', kg: [16], equipment: 'KB' });
  });

  it('KB 16 + 15 kg → dos cargas', () => {
    expect(parseLoad('KB 16 + 15 kg')).toEqual({ kind: 'kg', kg: [16, 15], equipment: 'KB' });
  });

  it('Peso corporal', () => {
    expect(parseLoad('Peso corporal')).toEqual({ kind: 'bodyweight' });
  });

  it('Banda 10 kg', () => {
    expect(parseLoad('Banda 10 kg')).toEqual({ kind: 'kg', kg: [10], equipment: 'banda' });
  });

  it('Resistencia media → texto', () => {
    expect(parseLoad('Resistencia media')).toEqual({ kind: 'text', text: 'Resistencia media' });
  });
});

describe('parseLoad (otras variantes)', () => {
  it('formato de la planilla y decimales', () => {
    expect(parseLoad('16kb')).toEqual({ kind: 'kg', kg: [16], equipment: 'KB' });
    expect(parseLoad('22,5 kg')).toEqual({ kind: 'kg', kg: [22.5] });
    expect(parseLoad('20')).toEqual({ kind: 'kg', kg: [20] });
  });

  it('2x16 kg → dos cargas iguales', () => {
    expect(parseLoad('2x16 kg')).toEqual({ kind: 'kg', kg: [16, 16] });
  });

  it('números sin unidad dentro de un texto no son kg', () => {
    expect(parseLoad('Nivel 3')).toEqual({ kind: 'text', text: 'Nivel 3' });
  });

  it('vacío', () => {
    expect(parseLoad('  ')).toEqual({ kind: 'none' });
  });
});

describe('formatLoad', () => {
  it('formatea cada tipo', () => {
    expect(formatLoad(parseLoad('KB 16 + 15 kg'))).toBe('KB 16 + 15 kg');
    expect(formatLoad(parseLoad('22.5 kg'))).toBe('22,5 kg');
    expect(formatLoad({ kind: 'bodyweight' })).toBe('Peso corporal');
    expect(formatLoad({ kind: 'text', text: 'Resistencia media' })).toBe('Resistencia media');
    expect(formatLoad({ kind: 'none' })).toBe('');
  });
});

describe('parseResult (celdas de la planilla)', () => {
  const base: Load = { kind: 'kg', kg: [16], equipment: 'KB' };

  it('ok → hecho como estaba planeado', () => {
    expect(parseResult('ok', base)).toEqual({ status: 'done', asPlanned: true, load: base });
    expect(parseResult('OK, costó', base)).toEqual({ status: 'done', asPlanned: true, load: base, note: 'costó' });
  });

  it('16kb y 12kb → carga usada', () => {
    expect(parseResult('16kb', base)).toEqual({ status: 'done', asPlanned: false, load: base });
    expect(parseResult('12kb', base)).toEqual({
      status: 'done',
      asPlanned: false,
      load: { kind: 'kg', kg: [12], equipment: 'KB' },
    });
  });

  it('16kb solo una kb → carga + nota', () => {
    expect(parseResult('16kb solo una kb', base)).toEqual({
      status: 'done',
      asPlanned: false,
      load: { kind: 'kg', kg: [16], equipment: 'KB' },
      note: 'solo una kb',
    });
  });

  it('número sin unidad hereda el equipo del peso base', () => {
    expect(parseResult('20', base).load).toEqual({ kind: 'kg', kg: [20], equipment: 'KB' });
  });

  it('salteado y vacío', () => {
    expect(parseResult('salteado', base)).toEqual({ status: 'skipped', asPlanned: false });
    expect(parseResult('', base)).toEqual({ status: 'pending', asPlanned: false });
  });

  it('texto libre → nota', () => {
    expect(parseResult('hice 3 series', base)).toEqual({ status: 'done', asPlanned: false, note: 'hice 3 series' });
    expect(parseResult('3 series bien', base)).toEqual({ status: 'done', asPlanned: false, note: '3 series bien' });
  });
});
