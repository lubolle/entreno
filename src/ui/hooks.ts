import { useState } from 'react';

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
