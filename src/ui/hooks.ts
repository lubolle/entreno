import { useLiveQuery } from 'dexie-react-hooks';
import { useEffect, useState } from 'react';
import { db } from '../data/db';
import { listFoods, seedFoods } from '../data/repo/foods';
import { DEFAULT_SETTINGS, getSettings, type Settings } from '../data/repo/settings';
import type { Food } from '../data/types';
import { proteinTargetGrams } from '../domain/protein';

/** Estado que sobrevive a que la pantalla se desmonte, mientras dure la pestaña del navegador. */
export function useSessionState(key: string, initial: string): [string, (value: string) => void] {
  const [value, setValue] = useState(() => {
    try {
      return sessionStorage.getItem(key) ?? initial;
    } catch {
      return initial;
    }
  });
  const update = (next: string) => {
    setValue(next);
    try {
      sessionStorage.setItem(key, next);
    } catch {
      // Sin almacenamiento: el valor vive solo en memoria.
    }
  };
  return [value, update];
}

/** Ajustes con sus valores por defecto mientras cargan. */
export function useSettings(): Settings {
  return useLiveQuery(getSettings) ?? DEFAULT_SETTINGS;
}

/** Alimentos estándar (R13.1); la primera vez carga los precargados. */
export function useFoods(): Food[] | undefined {
  useEffect(() => void seedFoods(), []);
  return useLiveQuery(listFoods);
}

/** Objetivo de proteína en gramos: el configurado o el calculado con el último peso (R13.6). */
export function useProteinTargetG(): number {
  const { proteinTargetG } = useSettings();
  const lastKg = useLiveQuery(async () => (await db.bodyWeights.orderBy('date').last())?.kg ?? null);
  return proteinTargetGrams(proteinTargetG, lastKg ?? undefined);
}
