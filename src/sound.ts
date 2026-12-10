// Tiny sound effects made on the fly with Web Audio (no files to download). Off unless switched on in Me › Look.
const KEY = 'noodle-sounds';
let ctx: AudioContext | null = null;

export const soundsOn = () => { try { return localStorage.getItem(KEY) === '1'; } catch { return false; } };
export const setSounds = (on: boolean) => { try { localStorage.setItem(KEY, on ? '1' : '0'); } catch { /* */ } if (on) play('ding'); };

function ac() {
  ctx ??= new (window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext)();
  if (ctx.state === 'suspended') ctx.resume();
  return ctx;
}

function tone(freq: number, dur: number, type: OscillatorType = 'sine', gain = 0.18, delay = 0, slideTo?: number) {
  const a = ac(), t0 = a.currentTime + delay;
  const o = a.createOscillator(), g = a.createGain();
  o.type = type; o.frequency.setValueAtTime(freq, t0);
  if (slideTo) o.frequency.exponentialRampToValueAtTime(slideTo, t0 + dur);
  g.gain.setValueAtTime(0.0001, t0); g.gain.exponentialRampToValueAtTime(gain, t0 + 0.01); g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  o.connect(g).connect(a.destination); o.start(t0); o.stop(t0 + dur + 0.02);
}

function slurp() {
  const a = ac(), t0 = a.currentTime, dur = 0.45;
  const buf = a.createBuffer(1, a.sampleRate * dur, a.sampleRate), d = buf.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / d.length);
  const src = a.createBufferSource(); src.buffer = buf;
  const f = a.createBiquadFilter(); f.type = 'bandpass'; f.Q.value = 6;
  f.frequency.setValueAtTime(400, t0); f.frequency.exponentialRampToValueAtTime(2400, t0 + dur);
  const g = a.createGain(); g.gain.setValueAtTime(0.0001, t0); g.gain.exponentialRampToValueAtTime(0.5, t0 + 0.05); g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  src.connect(f).connect(g).connect(a.destination); src.start(t0);
}

export function play(name: 'slurp' | 'ding' | 'tick' | 'pop' | 'win' | 'nope') {
  if (!soundsOn()) return;
  try {
    if (name === 'slurp') slurp();
    else if (name === 'ding') { tone(880, 0.35); tone(1320, 0.4, 'sine', 0.12, 0.08); }
    else if (name === 'tick') tone(1800, 0.04, 'square', 0.05);
    else if (name === 'pop') tone(500, 0.12, 'sine', 0.2, 0, 900);
    else if (name === 'win') [523, 659, 784, 1047].forEach((f, i) => tone(f, 0.22, 'triangle', 0.16, i * 0.09));
    else if (name === 'nope') tone(300, 0.25, 'sawtooth', 0.08, 0, 140);
  } catch { /* audio blocked */ }
}
