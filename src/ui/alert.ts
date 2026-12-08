let audio: AudioContext | undefined;

/** Llamar desde un toque: iOS solo deja sonar audio si el contexto se crea o reanuda en un gesto del usuario. */
export function unlockAudio(): void {
  try {
    audio ??= new AudioContext();
    void audio.resume();
  } catch {
    // Sin Web Audio: queda solo la vibración.
  }
}

/** Aviso del temporizador: vibración (Android) y beep (si el audio está desbloqueado). */
export function signal(kind: 'tick' | 'end'): void {
  try {
    navigator.vibrate?.(kind === 'end' ? [250, 120, 250] : 120);
  } catch {
    // Vibración no disponible (iOS).
  }
  if (!audio) return;
  try {
    for (const offset of kind === 'end' ? [0, 0.3] : [0]) {
      const start = audio.currentTime + offset;
      const osc = audio.createOscillator();
      const gain = audio.createGain();
      osc.frequency.value = kind === 'end' ? 880 : 660;
      gain.gain.setValueAtTime(0.25, start);
      gain.gain.exponentialRampToValueAtTime(0.001, start + 0.18);
      osc.connect(gain).connect(audio.destination);
      osc.start(start);
      osc.stop(start + 0.2);
    }
  } catch {
    // Ignorado: el aviso es una ayuda, no crítico.
  }
}
