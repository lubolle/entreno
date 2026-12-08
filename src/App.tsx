import { useEffect } from 'react';
import { Button, Icon } from './ui/components';
import { NavProvider, TABS, useNav } from './ui/nav';
import { SCREENS } from './ui/screens/registry';

function Shell() {
  const { tab, route, depth, screenTitle, selectTab, back } = useNav();
  const { title, component: Screen } = SCREENS[route.screen];

  useEffect(() => {
    window.scrollTo(0, 0);
  }, [route]);

  return (
    <div className="app">
      <header className="topbar">
        {depth > 0 && <Button variant="ghost" icon="back" aria-label="Atrás" onClick={back} />}
        <h1>{screenTitle ?? title}</h1>
      </header>

      <main className="content">
        {/* La clave fuerza un estado nuevo por pantalla apilada (p. ej. dos sesiones seguidas). */}
        <Screen key={`${tab}-${depth}`} />
      </main>

      <nav className="tabbar" aria-label="Secciones">
        {TABS.map((t) => (
          <button
            key={t.id}
            type="button"
            className="tabbar__item"
            aria-current={t.id === tab ? 'page' : undefined}
            onClick={() => selectTab(t.id)}
          >
            <Icon name={t.icon} size={22} />
            <span>{t.label}</span>
          </button>
        ))}
      </nav>
    </div>
  );
}

export function App() {
  return (
    <NavProvider>
      <Shell />
    </NavProvider>
  );
}
