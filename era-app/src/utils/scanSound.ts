let audioCtx: AudioContext | null = null;

function getAudioContext(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  const AudioCtx =
    window.AudioContext ||
    (window as Window & { webkitAudioContext?: typeof AudioContext })
      .webkitAudioContext;
  if (!AudioCtx) return null;
  if (!audioCtx || audioCtx.state === 'closed') {
    audioCtx = new AudioCtx();
  }
  return audioCtx;
}

/**
 * Desbloquea el contexto de audio dentro de un gesto del usuario (tap),
 * necesario en WebViews de Android e iOS para permitir sonidos posteriores.
 */
export function unlockScanAudio(): void {
  try {
    const ctx = getAudioContext();
    if (ctx && ctx.state === 'suspended') {
      void ctx.resume();
    }
  } catch {
    // Si el audio no está disponible, el escaneo continúa sin interrupciones.
  }
}

/**
 * Reproduce un pitido corto agudo similar al de un lector de código de barras.
 */
export function playScanBeep(): void {
  try {
    const ctx = getAudioContext();
    if (!ctx) return;
    if (ctx.state === 'suspended') {
      void ctx.resume();
    }

    const now = ctx.currentTime;
    const oscillator = ctx.createOscillator();
    const gain = ctx.createGain();

    oscillator.type = 'sine';
    oscillator.frequency.setValueAtTime(2400, now);

    // Envolvente corta para evitar clics y emular un lector láser
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(0.25, now + 0.005);
    gain.gain.setValueAtTime(0.25, now + 0.075);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.095);

    oscillator.connect(gain);
    gain.connect(ctx.destination);

    oscillator.start(now);
    oscillator.stop(now + 0.1);
  } catch {
    // Ignora errores de audio para no interrumpir la lectura NFC.
  }
}
