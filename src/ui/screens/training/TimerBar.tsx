import { formatClock } from '../../../domain/timer';
import { Button } from '../../components';
import type { SessionTimer } from './useSessionTimer';

/** Barra del temporizador, fija arriba mientras se hace scroll. */
export function TimerBar({ timer }: { timer: SessionTimer }) {
  const { view } = timer;
  if (!view) return null;
  return (
    <div className={`timer timer--${view.phase}`} role="timer" aria-label={view.title}>
      <div className="timer__text">
        <strong>{view.title}</strong>
        <span>{view.detail}</span>
      </div>
      <span className="timer__clock">{formatClock(view.remainingSec)}</span>
      {view.kind === 'rest' && view.phase !== 'done' && (
        <>
          <Button size="sm" onClick={() => timer.addSeconds(-15)} aria-label="Restar 15 segundos">
            −15
          </Button>
          <Button size="sm" onClick={() => timer.addSeconds(15)} aria-label="Sumar 15 segundos">
            +15
          </Button>
        </>
      )}
      <Button size="sm" variant="ghost" icon="close" aria-label="Detener temporizador" onClick={timer.stop} />
      <span className="timer__progress" style={{ width: `${Math.min(1, view.progress) * 100}%` }} />
    </div>
  );
}
