// Emberfall Vale — sound, made from nothing but oscillators.
// One clear job: every blip, chop, growl and chime, synthesized with the
// Web Audio API so the game ships no audio files at all.
export function createSound() {
  let ctx = null;
  let muted = false;
  const ensure = () => {
    if (!ctx) {
      try {
        ctx = new (window.AudioContext || window.webkitAudioContext)();
      } catch {
        ctx = null;
      }
    }
    if (ctx && ctx.state === 'suspended') ctx.resume();
    return ctx;
  };
  const tone = (freq, dur, type = 'sine', vol = 0.12, slideTo = null, delay = 0) => {
    const c = ensure();
    if (!c || muted) return;
    const t0 = c.currentTime + delay;
    const osc = c.createOscillator();
    const gain = c.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t0);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), t0 + dur);
    gain.gain.setValueAtTime(vol, t0);
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    osc.connect(gain);
    gain.connect(c.destination);
    osc.start(t0);
    osc.stop(t0 + dur + 0.02);
  };
  const noiseBurst = (dur, vol = 0.1, lowpass = 1200) => {
    const c = ensure();
    if (!c || muted) return;
    const len = Math.floor(c.sampleRate * dur);
    const buf = c.createBuffer(1, len, c.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = c.createBufferSource();
    src.buffer = buf;
    const filter = c.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = lowpass;
    const gain = c.createGain();
    gain.gain.value = vol;
    src.connect(filter);
    filter.connect(gain);
    gain.connect(c.destination);
    src.start();
  };
  const sounds = {
    chop() { noiseBurst(0.09, 0.16, 900); tone(140, 0.08, 'triangle', 0.1, 90); },
    stone() { noiseBurst(0.07, 0.14, 2400); tone(320, 0.06, 'square', 0.05, 200); },
    pickup() { tone(660, 0.09, 'sine', 0.1, 990); },
    fell() { noiseBurst(0.25, 0.12, 500); tone(90, 0.3, 'sine', 0.1, 45); },
    swing() { noiseBurst(0.08, 0.05, 3000); },
    hit() { noiseBurst(0.08, 0.15, 1800); tone(220, 0.08, 'square', 0.07, 110); },
    bite() { tone(180, 0.16, 'sawtooth', 0.14, 70); noiseBurst(0.1, 0.1, 700); },
    wolfDown() { tone(320, 0.4, 'sawtooth', 0.09, 60); },
    howl() { tone(520, 0.9, 'sine', 0.06, 780); tone(520, 0.7, 'sine', 0.04, 700, 0.35); },
    craft() { tone(440, 0.1, 'triangle', 0.1); tone(660, 0.12, 'triangle', 0.1, null, 0.09); tone(880, 0.16, 'triangle', 0.08, null, 0.18); },
    build() { noiseBurst(0.12, 0.14, 800); tone(180, 0.12, 'triangle', 0.1, 120); },
    eat() { tone(300, 0.08, 'sine', 0.1, 420); tone(300, 0.08, 'sine', 0.09, 420, 0.12); },
    dawn() { tone(523, 0.25, 'sine', 0.09); tone(659, 0.25, 'sine', 0.09, null, 0.2); tone(784, 0.4, 'sine', 0.09, null, 0.4); },
    dusk() { tone(392, 0.3, 'sine', 0.08); tone(311, 0.4, 'sine', 0.08, null, 0.25); },
    gameOver() { tone(330, 0.4, 'triangle', 0.1, 220); tone(220, 0.6, 'triangle', 0.1, 147, 0.35); },
    click() { tone(700, 0.05, 'sine', 0.07); },
  };
  return {
    play(name) { if (sounds[name]) sounds[name](); },
    toggleMute() { muted = !muted; return muted; },
    get muted() { return muted; },
  };
}
