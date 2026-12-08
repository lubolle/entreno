import { describe, expect, it } from 'vitest';
import sample from '../test/fixtures/dia-ejemplo.tsv?raw';
import { decodeCsvBytes, detectDelimiter, parseCsv, serializeCsv } from './csv';

describe('parseCsv', () => {
  it('lee comillas, comillas escapadas y saltos de línea dentro de un campo', () => {
    const text = 'a,b\n"uno, dos","dijo ""hola"""\n"línea 1\nlínea 2",x';
    expect(parseCsv(text, ',')).toEqual([
      ['a', 'b'],
      ['uno, dos', 'dijo "hola"'],
      ['línea 1\nlínea 2', 'x'],
    ]);
  });

  it('acepta CRLF, BOM y omite líneas vacías', () => {
    expect(parseCsv('﻿a;b\r\n\r\n1;2\r\n', ';')).toEqual([
      ['a', 'b'],
      ['1', '2'],
    ]);
  });

  it('conserva celdas vacías intermedias y finales', () => {
    expect(parseCsv('a\t\tc\t', '\t')).toEqual([['a', '', 'c', '']]);
  });
});

describe('detectDelimiter', () => {
  it('detecta tab en el ejemplo real aunque los objetivos tengan comas', () => {
    expect(detectDelimiter(sample)).toBe('\t');
  });

  it('detecta punto y coma (Excel en español)', () => {
    expect(detectDelimiter('Bloque;Ejercicio;Objetivo\nFuerza;Thruster;4x8, sentadilla')).toBe(';');
  });

  it('detecta coma con campos entre comillas', () => {
    expect(detectDelimiter('Bloque,Ejercicio,Objetivo\nFuerza,Thruster,"4x8, sentadilla"')).toBe(',');
  });

  it('usa coma si no hay ningún separador', () => {
    expect(detectDelimiter('Ejercicio\nSentadilla')).toBe(',');
  });
});

describe('serializeCsv', () => {
  it('pone comillas solo cuando hace falta y vuelve a leerse igual', () => {
    const rows = [
      ['Bloque', 'Objetivo'],
      ['Fuerza', '4x8, sentadilla + press'],
      ['Core', 'dijo "ok"'],
    ];
    const text = serializeCsv(rows);
    expect(text).toBe('Bloque,Objetivo\nFuerza,"4x8, sentadilla + press"\nCore,"dijo ""ok"""');
    expect(parseCsv(text, ',')).toEqual(rows);
  });
});

describe('decodeCsvBytes', () => {
  it('lee UTF-8', () => {
    expect(decodeCsvBytes(new TextEncoder().encode('Sesión'))).toBe('Sesión');
  });

  it('cae a Windows-1252 si el archivo no es UTF-8 válido', () => {
    // "Sesión" en Windows-1252: ó = 0xF3
    const bytes = new Uint8Array([0x53, 0x65, 0x73, 0x69, 0xf3, 0x6e]);
    expect(decodeCsvBytes(bytes)).toBe('Sesión');
  });
});
