// Emberfall Vale — every sound, synthesized live with WebAudio.
// One job: turn game events into bleeps, thunks and howls. No audio files.
let ctx = null;
let master = null;
let muted = false;
let wind = null;

export function initAudio() {
  if (ctx) {
    if (ctx.state === 'suspended') ctx.resume();
    return;
  }
  try {
    ctx = new (window.AudioContext || window.webkitAudioContext)();
    master = ctx.createGain();
    master.gain.value = muted ? 0 : 0.5;
    master.connect(ctx.destination);
    // A low wind that never stops: filtered noise, barely there.
    const len = ctx.sampleRate * 2;
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i += 1) data[i] = Math.random() * 2 - 1;
    const src = ctx.createBufferSource();
    src.buffer = buf;
    src.loop = true;
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 320;
    wind = ctx.createGain();
    wind.gain.value = 0.035;
    src.connect(filter);
    filter.connect(wind);
    wind.connect(master);
    src.start();
  } catch {
    ctx = null;
  }
}

export function toggleMute() {
  muted = !muted;
  if (master) master.gain.value = muted ? 0 : 0.5;
  return muted;
}

function tone(freq, dur, type = 'sine', vol = 0.2, slideTo = null) {
  if (!ctx || muted) return;
  const t = ctx.currentTime;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t);
  if (slideTo !== null) osc.frequency.exponentialRampToValueAtTime(slideTo, t + dur);
  gain.gain.setValueAtTime(vol, t);
  gain.gain.exponentialRampToValueAtTime(0.001, t + dur);
  osc.connect(gain);
  gain.connect(master);
  osc.start(t);
  osc.stop(t + dur + 0.02);
}

function noiseBurst(dur, vol, freq = 1200) {
  if (!ctx || muted) return;
  const t = ctx.currentTime;
  const len = Math.floor(ctx.sampleRate * dur);
  const buf = ctx.createBuffer(1, len, ctx.sampleRate);
  const data = buf.getChannelData(0);
  for (let i = 0; i < len; i += 1) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
  const src = ctx.createBufferSource();
  src.buffer = buf;
  const filter = ctx.createBiquadFilter();
  filter.type = 'bandpass';
  filter.frequency.value = freq;
  const gain = ctx.createGain();
  gain.gain.value = vol;
  src.connect(filter);
  filter.connect(gain);
  gain.connect(master);
  src.start(t);
}

// One call per game event name the sim emits.
export function playEvent(name) {
  if (!ctx) return;
  if (name === 'chop') { noiseBurst(0.08, 0.5, 900); tone(180, 0.07, 'triangle', 0.25, 90); }
  else if (name === 'mine') { noiseBurst(0.06, 0.5, 2400); tone(320, 0.06, 'square', 0.12, 180); }
  else if (name === 'pick') { tone(660, 0.09, 'sine', 0.2, 990); }
  else if (name === 'swingHit') { noiseBurst(0.1, 0.5, 700); tone(140, 0.12, 'sawtooth', 0.18, 70); }
  else if (name === 'hurt') { tone(220, 0.25, 'sawtooth', 0.3, 90); noiseBurst(0.15, 0.4, 300); }
  else if (name === 'eat') { tone(420, 0.08, 'sine', 0.2, 300); tone(520, 0.08, 'sine', 0.15, 380); }
  else if (name === 'craft') { tone(523, 0.1, 'triangle', 0.2); tone(784, 0.14, 'triangle', 0.2); }
  else if (name === 'build') { noiseBurst(0.12, 0.4, 500); tone(196, 0.12, 'triangle', 0.25, 130); }
  else if (name === 'cook') { noiseBurst(0.2, 0.3, 1800); tone(880, 0.12, 'sine', 0.12, 660); }
  else if (name === 'howl') {
    tone(520, 1.4, 'sine', 0.12, 780);
    setTimeout(() => tone(620, 1.2, 'sine', 0.1, 880), 500);
  } else if (name === 'win') {
    [523, 659, 784, 1047].forEach((f, i) => setTimeout(() => tone(f, 0.3, 'triangle', 0.22), i * 140));
  } else if (name === 'lose') {
    [392, 330, 262, 196].forEach((f, i) => setTimeout(() => tone(f, 0.4, 'triangle', 0.2), i * 180));
  }
}
