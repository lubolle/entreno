import { useLiveQuery } from 'dexie-react-hooks';
import { useState } from 'react';
import { DEFAULT_SETTINGS, getSettings, type Settings } from '../data/repo/settings';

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
