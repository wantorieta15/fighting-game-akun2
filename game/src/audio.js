// Tiny synthesized sound effects (WebAudio, no audio files, no network).
// Everything is guarded: no AudioContext exists until the first key press,
// and every call is wrapped so a headless browser or a denied context never
// breaks the game.

let ctx = null;

export function ensureAudio() {
  try {
    if (!ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      ctx = new AC();
    }
    if (ctx.state === 'suspended') void ctx.resume();
  } catch {
    ctx = null;
  }
}

function blip(freq, dur, type, vol, slideTo) {
  if (!ctx) return;
  try {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, ctx.currentTime);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, ctx.currentTime + dur);
    gain.gain.setValueAtTime(vol, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + dur);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + dur);
  } catch {
    // Sound is decoration; never let it break the game.
  }
}

export function playEvent(name) {
  if (!ctx) return;
  switch (name) {
    case 'hit':
      blip(190, 0.12, 'square', 0.12, 90);
      break;
    case 'block':
      blip(520, 0.06, 'triangle', 0.08, 380);
      break;
    case 'jump':
      blip(280, 0.1, 'sine', 0.06, 520);
      break;
    case 'special':
      blip(140, 0.3, 'sawtooth', 0.1, 720);
      break;
    case 'ko':
      blip(90, 0.5, 'sawtooth', 0.16, 40);
      blip(60, 0.6, 'square', 0.1, 30);
      break;
    case 'round':
      blip(440, 0.12, 'sine', 0.1);
      break;
    case 'fight':
      blip(660, 0.18, 'square', 0.1, 880);
      break;
    case 'roundwin':
      blip(523, 0.12, 'sine', 0.1);
      blip(659, 0.12, 'sine', 0.1);
      blip(784, 0.22, 'sine', 0.1);
      break;
    default:
      break;
  }
}
