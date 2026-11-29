// audio.js — tiny WebAudio sound effects, synthesized, no audio files.
// Everything is guarded: if the browser has no audio (headless test),
// the game still plays silently.

let ctx = null;
let unlocked = false;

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

export function unlockAudio() {
  const c = ensureCtx();
  if (!c) return;
  if (c.state === 'suspended') {
    c.resume().catch(() => {});
  }
  unlocked = true;
}

// One oscillator note: a voice with its own gain envelope. Every sound in
// the game is built from this plus noiseBurst below.
function voice(freq, dur, type, vol, slideTo, when) {
  const c = ensureCtx();
  if (!c) return;
  try {
    const t = when ?? c.currentTime;
    const osc = c.createOscillator();
    const gain = c.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), t + dur);
    gain.gain.setValueAtTime(vol, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + dur);
    osc.connect(gain);
    gain.connect(c.destination);
    osc.start(t);
    osc.stop(t + dur + 0.02);
  } catch {
    // Sound is garnish; never break the game.
  }
}

// A short burst of filtered noise (hits, whooshes, impacts).
function noiseBurst(dur, vol, lowpass) {
  if (!unlocked) return;
  const c = ensureCtx();
  if (!c) return;
  try {
    const t = c.currentTime;
    const len = Math.max(1, Math.floor(c.sampleRate * dur));
    const buffer = c.createBuffer(1, len, c.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = c.createBufferSource();
    src.buffer = buffer;
    const filter = c.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = lowpass;
    const gain = c.createGain();
    gain.gain.setValueAtTime(vol, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + dur);
    src.connect(filter);
    filter.connect(gain);
    gain.connect(c.destination);
    src.start(t);
  } catch {
    // Sound is garnish; never break the game.
  }
}

// A tone is only heard once the player has interacted (browser autoplay
// policy), so every SFX checks the unlock first.
function tone(freq, dur, type, vol, slideTo) {
  if (!unlocked) return;
  voice(freq, dur, type, vol, slideTo);
}

export const sfx = {
  hit(light) {
    noiseBurst(0.08, light ? 0.25 : 0.4, light ? 3000 : 1800);
    tone(light ? 220 : 140, 0.09, 'square', 0.18, 70);
  },
  block() {
    tone(520, 0.06, 'triangle', 0.2, 380);
  },
  jump() {
    tone(280, 0.12, 'sine', 0.15, 560);
  },
  whiff() {
    noiseBurst(0.06, 0.12, 5000);
  },
  special() {
    tone(120, 0.35, 'sawtooth', 0.25, 900);
    noiseBurst(0.3, 0.3, 2400);
  },
  ko() {
    tone(90, 0.7, 'sawtooth', 0.3, 40);
    noiseBurst(0.5, 0.4, 1200);
  },
  round() {
    tone(440, 0.1, 'square', 0.2);
    setTimeout(() => tone(660, 0.14, 'square', 0.2), 110);
  },
  select() {
    tone(660, 0.07, 'triangle', 0.2, 880);
  },
  lock() {
    tone(520, 0.08, 'triangle', 0.22);
    setTimeout(() => tone(780, 0.12, 'triangle', 0.22), 90);
  },
};

// ---- Background music: a tiny WebAudio loop, no audio files. ----
// Same guarded pattern as the SFX: if there is no audio (headless test)
// everything silently does nothing and the game plays on.
// A simple 16-step loop (2 bars, A minor): a soft bass line plus a
// pentatonic lead, both kept QUIET so the SFX stay on top.
const STEP = 60 / 132 / 2; // eighth notes at 132 BPM (~0.227 s)
const BASS = [110, 0, 110, 0, 130.81, 0, 110, 0, 98, 0, 98, 0, 164.81, 0, 146.83, 0];
const LEAD = [440, 0, 523.25, 0, 659.25, 0, 523.25, 0, 587.33, 0, 659.25, 0, 783.99, 659.25, 523.25, 0];
let musicTimer = null;
let musicStep = 0;
let musicNextTime = 0;
let musicWants = false; // a match is running and wants music
let musicMuted = false;

// Schedule one step's notes, with a soft attack so the loop stays gentle.
function musicNote(freq, dur, type, vol, when) {
  const c = ensureCtx();
  if (!c) return;
  try {
    const osc = c.createOscillator();
    const gain = c.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, when);
    gain.gain.setValueAtTime(0.0001, when);
    gain.gain.linearRampToValueAtTime(vol, when + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.001, when + dur);
    osc.connect(gain);
    gain.connect(c.destination);
    osc.start(when);
    osc.stop(when + dur + 0.02);
  } catch {
    // Music is garnish; never break the game.
  }
}

function scheduleMusic() {
  const c = ensureCtx();
  if (!c || musicMuted) return;
  try {
    // Schedule a little ahead so the loop never stutters.
    while (musicNextTime < c.currentTime + 0.3) {
      const i = musicStep % 16;
      if (BASS[i]) musicNote(BASS[i], STEP * 0.95, 'triangle', 0.05, musicNextTime);
      if (LEAD[i]) musicNote(LEAD[i], STEP * 0.9, 'sine', 0.035, musicNextTime);
      musicNextTime += STEP;
      musicStep += 1;
    }
  } catch {
    // Music is garnish; never break the game.
  }
}

function startScheduler() {
  if (musicTimer !== null) return;
  const c = ensureCtx();
  if (!c) return;
  try {
    musicNextTime = c.currentTime + 0.05;
    musicStep = 0;
    musicTimer = setInterval(scheduleMusic, 100);
  } catch {
    musicTimer = null;
  }
}

function stopScheduler() {
  if (musicTimer !== null) {
    clearInterval(musicTimer);
    musicTimer = null;
  }
}

export const music = {
  get muted() {
    return musicMuted;
  },
  get playing() {
    return musicWants && !musicMuted && ensureCtx() !== null;
  },
  // A match started: want music (silent until audio is unlocked).
  start() {
    musicWants = true;
    if (!musicMuted) startScheduler();
  },
  // Back on the select screen: stop completely.
  stop() {
    musicWants = false;
    stopScheduler();
  },
  // M key: flip mute, keep the "wants music" state so unmuting resumes.
  toggleMute() {
    musicMuted = !musicMuted;
    if (musicMuted) stopScheduler();
    else if (musicWants) startScheduler();
    return musicMuted;
  },
};
