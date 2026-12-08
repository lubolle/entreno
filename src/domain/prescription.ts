import { normalize } from './normalize';

export interface Prescription {
  sets?: number;
  reps?: number;
  /** Tope de un rango de reps ("4x8-10"). */
  repsMax?: number;
  /** Trabajo por ronda en minutos ("4x2'"). */
  minutes?: number;
  restMin?: number;
  emomMin?: number;
  perSide: boolean;
  toFailure: boolean;
}

/** Unifica apóstrofos (’ ′ ´) y el signo × para que las expresiones regulares sean simples. */
function clean(text: string): string {
  return normalize(text).replace(/[’′´`]/g, "'").replace(/×/g, 'x');
}

const ROUNDS = /(\d+)\s*x\s*(\d+)\s*(?:'|min\b)/;
const SETS_REPS = /(\d+)\s*x\s*(\d+)(?:\s*(?:-|a)\s*(\d+))?(?![\d']|\s*')(?!\s*min\b)/;
const REST = /(\d+)\s*(?:'|min)\s*(?:de\s+)?desc/;
const EMOM = /emom\s*(\d+)/;

/** Interpreta la prescripción buscando primero en el objetivo y después en el nombre (R2.2). */
export function parsePrescription(objective: string, name: string): Prescription {
  const sources = [clean(objective), clean(name)];
  const both = sources.join(' ');
  const result: Prescription = {
    perSide: /\bpor lado\b|\bcada lado\b|c\/lado/.test(both),
    toFailure: /\bal fallo\b/.test(both),
  };

  for (const text of sources) {
    const rounds = text.match(ROUNDS);
    if (rounds) {
      result.sets = Number(rounds[1]);
      result.minutes = Number(rounds[2]);
      break;
    }
    const setsReps = text.match(SETS_REPS);
    if (setsReps) {
      result.sets = Number(setsReps[1]);
      result.reps = Number(setsReps[2]);
      if (setsReps[3]) result.repsMax = Number(setsReps[3]);
      break;
    }
  }

  const rest = both.match(REST);
  if (rest) result.restMin = Number(rest[1]);
  const emom = both.match(EMOM);
  if (emom) result.emomMin = Number(emom[1]);
  return result;
}

/** Textos cortos para mostrar como chips: ["4 × 5", "por lado"]. */
export function formatPrescription(p: Prescription): string[] {
  const chips: string[] = [];
  if (p.emomMin) chips.push(`EMOM ${p.emomMin}'`);
  if (p.sets && p.minutes) chips.push(`${p.sets} × ${p.minutes}'`);
  if (p.sets && p.reps) chips.push(`${p.sets} × ${p.reps}${p.repsMax ? `–${p.repsMax}` : ''}`);
  if (p.restMin) chips.push(`desc. ${p.restMin}'`);
  if (p.perSide) chips.push('por lado');
  if (p.toFailure) chips.push('al fallo');
  return chips;
}
