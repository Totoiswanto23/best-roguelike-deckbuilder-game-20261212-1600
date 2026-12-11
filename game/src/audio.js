// WebAudio synth only — no audio files. Every sound is a short oscillator
// envelope built on the fly. Muted until the first user gesture (browsers
// require one); the mute toggle is M. Safe to construct in Node-free contexts:
// creating the context is lazy and guarded.
let ctx = null;
let muted = false;

function ensureCtx() {
  if (ctx) return ctx;
  try {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    ctx = new AC();
  } catch {
    return null;
  }
  return ctx;
}

function tone(freq, dur, type, vol, slideTo) {
  if (muted) return;
  const ac = ensureCtx();
  if (!ac) return;
  try {
    if (ac.state === 'suspended') void ac.resume();
    const osc = ac.createOscillator();
    const gain = ac.createGain();
    const now = ac.currentTime;
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), now + dur);
    gain.gain.setValueAtTime(vol, now);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + dur);
    osc.connect(gain);
    gain.connect(ac.destination);
    osc.start(now);
    osc.stop(now + dur + 0.02);
  } catch {
    // Audio is decoration; never break the game for it.
  }
}

export function createAudio() {
  return {
    get muted() { return muted; },
    toggleMute() { muted = !muted; return muted; },
    click() { tone(660, 0.07, 'triangle', 0.12); },
    draw() { tone(520, 0.08, 'sine', 0.08, 780); },
    hit() { tone(180, 0.16, 'sawtooth', 0.16, 60); },
    block() { tone(320, 0.1, 'square', 0.07, 240); },
    coin() { tone(880, 0.09, 'sine', 0.1); tone(1320, 0.14, 'sine', 0.08); },
    heal() { tone(440, 0.22, 'sine', 0.1, 880); },
    power() { tone(220, 0.3, 'triangle', 0.12, 660); },
    victory() {
      [523, 659, 784, 1047].forEach((f, i) => setTimeout(() => tone(f, 0.25, 'triangle', 0.12), i * 110));
    },
    defeat() { tone(330, 0.5, 'sawtooth', 0.1, 110); },
  };
}
