import { useCallback, useEffect, useRef, useState } from 'react';
import { intervalState, type IntervalPlan } from '../../../domain/timer';
import { signal, unlockAudio } from '../../alert';

type TimerState =
  | { kind: 'rest'; label: string; endsAt: number; totalSec: number }
  | { kind: 'interval'; label: string; plan: IntervalPlan; startedAt: number };

export interface TimerView {
  kind: TimerState['kind'];
  title: string;
  detail: string;
  phase: 'work' | 'rest' | 'done';
  remainingSec: number;
  /** 0..1 de la fase actual. */
  progress: number;
  key: string;
}

function describe(timer: TimerState, now: number): TimerView {
  if (timer.kind === 'rest') {
    const remainingSec = Math.max(0, (timer.endsAt - now) / 1000);
    const done = remainingSec <= 0;
    return {
      kind: 'rest',
      title: done ? 'Descanso terminado' : timer.label,
      detail: done ? '¡A la próxima serie!' : 'Descanso',
      phase: done ? 'done' : 'rest',
      remainingSec,
      progress: 1 - remainingSec / timer.totalSec,
      key: done ? 'done' : 'rest',
    };
  }
  const { plan } = timer;
  const state = intervalState(plan, (now - timer.startedAt) / 1000);
  const phaseSec = state.phase === 'rest' ? plan.restSec : plan.workSec;
  let detail: string;
  if (state.phase === 'done') detail = 'Terminado';
  else if (plan.kind === 'emom') detail = `Minuto ${state.round}/${plan.rounds} · ${state.round % 2 ? 'impar' : 'par'}`;
  else detail = `Ronda ${state.round}/${plan.rounds} · ${state.phase === 'work' ? 'trabajo' : 'descanso'}`;
  return {
    kind: 'interval',
    title: timer.label,
    detail,
    phase: state.phase,
    remainingSec: state.remainingSec,
    progress: state.phase === 'done' ? 1 : 1 - state.remainingSec / phaseSec,
    key: `${state.round}-${state.phase}`,
  };
}

/**
 * Temporizador de la sesión (R4.6): descanso o intervalos (EMOM / rondas). Vive en memoria y se calcula
 * desde marcas de tiempo, así sigue siendo correcto si el celular suspende la pestaña un rato.
 */
export function useSessionTimer() {
  const [timer, setTimer] = useState<TimerState | null>(null);
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    if (!timer) return;
    setNow(Date.now());
    const id = window.setInterval(() => setNow(Date.now()), 250);
    return () => window.clearInterval(id);
  }, [timer]);

  const view = timer ? describe(timer, now) : null;

  // Avisa en cada cambio de fase (no al arrancar).
  const lastKey = useRef<string>(undefined);
  useEffect(() => {
    if (!view) {
      lastKey.current = undefined;
      return;
    }
    if (lastKey.current !== undefined && lastKey.current !== view.key) signal(view.phase === 'done' ? 'end' : 'tick');
    lastKey.current = view.key;
  }, [view?.key, view?.phase]);

  // Un descanso terminado se oculta solo a los 5 s.
  const restDone = view?.kind === 'rest' && view.phase === 'done';
  useEffect(() => {
    if (!restDone) return;
    const id = window.setTimeout(() => setTimer(null), 5000);
    return () => window.clearTimeout(id);
  }, [restDone]);

  const startRest = useCallback((seconds: number, label = 'Descanso') => {
    unlockAudio();
    setTimer({ kind: 'rest', label, endsAt: Date.now() + seconds * 1000, totalSec: seconds });
  }, []);

  const startInterval = useCallback((plan: IntervalPlan, label: string) => {
    unlockAudio();
    setTimer({ kind: 'interval', label, plan, startedAt: Date.now() });
  }, []);

  const addSeconds = useCallback((delta: number) => {
    setTimer((t) => {
      if (t?.kind !== 'rest') return t;
      const endsAt = Math.max(Date.now(), t.endsAt + delta * 1000);
      return { ...t, endsAt, totalSec: Math.max(1, t.totalSec + delta) };
    });
  }, []);

  const stop = useCallback(() => setTimer(null), []);

  return { view, startRest, startInterval, addSeconds, stop };
}

export type SessionTimer = ReturnType<typeof useSessionTimer>;
