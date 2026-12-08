import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import type { IconName } from './components';
import type { ScreenId } from './screens/registry';

export type TabId = 'entreno' | 'progreso' | 'comidas' | 'ajustes';

export interface Route {
  screen: ScreenId;
  params?: Record<string, unknown>;
}

export const TABS: { id: TabId; label: string; icon: IconName; root: ScreenId }[] = [
  { id: 'entreno', label: 'Entreno', icon: 'dumbbell', root: 'month' },
  { id: 'progreso', label: 'Progreso', icon: 'chart', root: 'progress' },
  { id: 'comidas', label: 'Comidas', icon: 'bowl', root: 'meals' },
  { id: 'ajustes', label: 'Ajustes', icon: 'gear', root: 'settings' },
];

const TAB_KEY = 'nav.tab';

interface NavValue {
  tab: TabId;
  route: Route;
  /** Cantidad de pantallas apiladas sobre la raíz de la pestaña. */
  depth: number;
  selectTab: (tab: TabId) => void;
  push: (route: Route) => void;
  back: () => void;
}

const NavContext = createContext<NavValue | null>(null);

function readTab(): TabId {
  try {
    const saved = localStorage.getItem(TAB_KEY);
    if (TABS.some((t) => t.id === saved)) return saved as TabId;
  } catch {
    // Sin almacenamiento disponible: se usa la pestaña por defecto.
  }
  return 'entreno';
}

type Stacks = Record<TabId, Route[]>;
const emptyStacks = (): Stacks => ({ entreno: [], progreso: [], comidas: [], ajustes: [] });

/**
 * Navegación con una pila por pestaña. Cada `push` agrega una entrada al historial del navegador,
 * así el botón atrás del sistema (Android) vuelve a la pantalla anterior en lugar de cerrar la app.
 */
export function NavProvider({ children }: { children: ReactNode }) {
  const [tab, setTab] = useState<TabId>(readTab);
  const [stacks, setStacks] = useState<Stacks>(emptyStacks);

  useEffect(() => {
    const onPop = () => setStacks((s) => (s[tab].length ? { ...s, [tab]: s[tab].slice(0, -1) } : s));
    window.addEventListener('popstate', onPop);
    return () => window.removeEventListener('popstate', onPop);
  }, [tab]);

  const selectTab = useCallback(
    (next: TabId) => {
      if (next === tab) {
        // Tocar la pestaña activa vuelve a su raíz.
        setStacks((s) => ({ ...s, [next]: [] }));
        return;
      }
      setTab(next);
      try {
        localStorage.setItem(TAB_KEY, next);
      } catch {
        // Ignorado: recordar la pestaña es solo una comodidad.
      }
    },
    [tab],
  );

  const push = useCallback(
    (route: Route) => {
      window.history.pushState({ nav: true }, '');
      setStacks((s) => ({ ...s, [tab]: [...s[tab], route] }));
    },
    [tab],
  );

  const back = useCallback(() => {
    if (stacks[tab].length) window.history.back();
  }, [stacks, tab]);

  const value = useMemo<NavValue>(() => {
    const stack = stacks[tab];
    const root = TABS.find((t) => t.id === tab)!.root;
    return { tab, route: stack.at(-1) ?? { screen: root }, depth: stack.length, selectTab, push, back };
  }, [tab, stacks, selectTab, push, back]);

  return <NavContext.Provider value={value}>{children}</NavContext.Provider>;
}

export function useNav(): NavValue {
  const nav = useContext(NavContext);
  if (!nav) throw new Error('useNav debe usarse dentro de <NavProvider>');
  return nav;
}
