// main.js — Dino Clash game loop and screens.
// Screens: select → fight (best of 3, 60s rounds) → match end.
// URL params (for testing and screenshots): ?p1=meni&p2=rex&timer=60&hp=100
// &meter=0&attract=1 — attract mode plays itself, P1 vs P2 AI.

import { CHARACTERS, characterById } from './characters.js';
import { input, installInput, P1_KEYS, P2_KEYS } from './input.js';
import { sfx, unlockAudio, music } from './audio.js';
import { drawStage } from './stage.js';
import {
  GROUND_Y,
  createFighter,
  updateFighter,
  updateProjectiles,
  updateParticles,
} from './fight.js';
import {
  drawDino,
  drawHUD,
  drawParticles,
  drawProjectiles,
  drawBanner,
  drawSelect,
  drawMatchEnd,
} from './render.js';

const W = 1280;
const H = 720;
const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
installInput(canvas);

const params = new URLSearchParams(location.search);
const attract = params.get('attract') === '1';
const cpuParam = params.get('cpu') === '1'; // ?cpu=1: P2 is CPU, skip select
const startHp = Number(params.get('hp') || '0') || 0;
const startMeter = Number(params.get('meter') || '0') || 0;
const startTimer = Number(params.get('timer') || '0') || 60;

// All keys off: used while a round is ending and nobody should move.
const NO_KEYS = { left: false, right: false, jump: false, block: false, claw: false, tail: false, special: false };

const G = {
  screen: 'select',
  mouse: input.mouse,
  select: { p1: null, p2: null, p1Cursor: 0, p2Cursor: 3, cpuP2: false },
  cpuP2: false, // this match: P2 is driven by the AI (aiKeys)
  p1: null,
  p2: null,
  round: 1,
  timer: startTimer,
  particles: [],
  projectiles: [],
  hitstop: 0,
  shake: 0,
  banner: null,
  bannerT: 0,
  phase: 'intro', // intro | fight | roundEnd | matchEnd
  phaseT: 0,
  roundWinner: null,
  matchWinner: null,
  time: 0,
  timeScale: 1, // slow-mo after a K.O. (1 = normal speed)
  slowmoT: 0,
  musicMuted: false,
  musicPlaying: false,
  ai: { p1: { t: 0, move: null }, p2: { t: 0, move: null } },
};

function startMatch() {
  const c1 = CHARACTERS[G.select.p1];
  const c2 = CHARACTERS[G.select.p2];
  G.p1 = createFighter(c1, 380, 1);
  G.p2 = createFighter(c2, 900, -1);
  unlockAudio();
  music.start();
  G.musicMuted = music.muted;
  G.musicPlaying = music.playing;
  if (startHp > 0) {
    G.p1.hp = Math.min(startHp, G.p1.maxHp);
    G.p2.hp = Math.min(startHp, G.p2.maxHp);
  }
  G.p1.meter = startMeter;
  G.p2.meter = startMeter;
  G.p1.wins = 0;
  G.p2.wins = 0;
  G.cpuP2 = G.select.cpuP2;
  G.round = 1;
  G.screen = 'fight';
  startRound();
}

// Put one fighter back on its mark, full health, ready to fight.
function resetFighterForRound(f, x) {
  f.x = x;
  f.y = GROUND_Y;
  f.vx = 0;
  f.vy = 0;
  f.hp = f.maxHp;
  if (startHp > 0) f.hp = Math.min(startHp, f.maxHp);
  f.state = 'idle';
  f.stateT = 0;
  f.attack = null;
}

function startRound() {
  resetFighterForRound(G.p1, 380);
  resetFighterForRound(G.p2, 900);
  G.timeScale = 1;
  G.slowmoT = 0;
  G.timer = startTimer;
  G.particles = [];
  G.projectiles = [];
  G.phase = 'intro';
  G.phaseT = 0;
  G.banner = 'ROUND ' + G.round;
  G.roundWinner = null;
  sfx.round();
}

function endRound(winner, loser, byTimeout) {
  G.phase = 'roundEnd';
  G.phaseT = 0;
  G.roundWinner = winner;
  winner.wins += 1;
  G.banner = byTimeout ? 'TIME UP!' : 'K.O.!';
  sfx.ko();
  // Winner's victory pose: a little hop with the arm raised (drawn by
  // drawDino for state 'win'), played in brief slow motion. The round
  // clock (phaseT, 2.2 s) keeps running on real time, so the round
  // always advances on schedule.
  winner.state = 'win';
  winner.stateT = 0;
  winner.attack = null;
  winner.specialFx = null;
  winner.dashVx = 0;
  winner.vx = 0;
  winner.vy = -380;
  winner.onGround = false;
  winner.facing = loser.x >= winner.x ? 1 : -1;
  G.timeScale = 0.3;
  G.slowmoT = 0.8;
  if (winner.wins >= 2) {
    G.matchWinner = winner;
    G.phase = 'matchEnd';
    G.screen = 'match';
  }
}

function readKeys(which) {
  const k = which === 1 ? P1_KEYS : P2_KEYS;
  return {
    left: input.isDown(k.left),
    right: input.isDown(k.right),
    jump: input.justPressed(k.jump),
    block: input.isDown(k.block),
    claw: input.justPressed(k.claw),
    tail: input.justPressed(k.tail),
    special: input.justPressed(k.special),
  };
}

// Simple attract-mode brain: walk to the foe, strike in range, block sometimes.
function aiKeys(f, foe, slot, dt) {
  const brain = G.ai[slot];
  brain.t -= dt;
  const dist = Math.abs(foe.x - f.x);
  const out = { ...NO_KEYS };
  if (brain.t <= 0) {
    brain.t = 0.25 + Math.random() * 0.35;
    const r = Math.random();
    if (f.meter >= 100 && dist < 320 && r < 0.5) brain.move = 'special';
    else if (dist < 95 && r < 0.45) brain.move = 'claw';
    else if (dist < 150 && r < 0.6) brain.move = 'tail';
    else if (r < 0.12) brain.move = 'jump';
    else if (r < 0.2) brain.move = 'block';
    else brain.move = 'chase';
  }
  const toward = foe.x > f.x ? 'right' : 'left';
  if (brain.move === 'chase' || dist > 150) out[toward] = true;
  if (brain.move === 'claw') out.claw = true;
  if (brain.move === 'tail') out.tail = true;
  if (brain.move === 'special') out.special = true;
  if (brain.move === 'jump') {
    out.jump = true;
    out[toward] = true;
  }
  if (brain.move === 'block') out.block = true;
  return out;
}

function updateSelect() {
  const s = G.select;
  if (input.justPressed(P1_KEYS.left)) { s.p1Cursor = (s.p1Cursor + 3) % 4; sfx.select(); }
  if (input.justPressed(P1_KEYS.right)) { s.p1Cursor = (s.p1Cursor + 1) % 4; sfx.select(); }
  if (input.justPressed(P2_KEYS.left)) { s.p2Cursor = (s.p2Cursor + 3) % 4; sfx.select(); }
  if (input.justPressed(P2_KEYS.right)) { s.p2Cursor = (s.p2Cursor + 1) % 4; sfx.select(); }
  if (input.justPressed(P1_KEYS.claw) && s.p1 === null) { s.p1 = s.p1Cursor; sfx.lock(); }
  if (input.justPressed(P2_KEYS.claw) && s.p2 === null) { s.p2 = s.p2Cursor; sfx.lock(); }
  // C: P2 becomes the CPU (press again for a human P2). Only before P2 locks in.
  if (input.justPressed('KeyC') && s.p2 === null) {
    s.cpuP2 = !s.cpuP2;
    sfx.select();
  }
  // Mouse: click a card — first click locks P1, second locks P2.
  if (input.mouse.clicked) {
    const cardW = 250;
    const gap = 28;
    const totalW = cardW * 4 + gap * 3;
    const x0 = (W - totalW) / 2;
    const y0 = 190;
    for (let i = 0; i < 4; i++) {
      const cx = x0 + i * (cardW + gap);
      if (input.mouse.clickX >= cx && input.mouse.clickX <= cx + cardW && input.mouse.clickY >= y0 && input.mouse.clickY <= y0 + 330) {
        if (s.p1 === null) { s.p1 = i; sfx.lock(); }
        else if (s.p2 === null && i !== s.p1) { s.p2 = i; sfx.lock(); }
      }
    }
  }
  if (s.p1 !== null && s.p2 !== null && input.justPressed('Enter')) {
    unlockAudio();
    startMatch();
  }
  // CPU mode: P1 locked is enough — ENTER auto-locks P2's cursor pick.
  if (s.cpuP2 && s.p1 !== null && s.p2 === null && input.justPressed('Enter')) {
    s.p2 = s.p2Cursor;
    sfx.lock();
    unlockAudio();
    startMatch();
  }
  if (attract && s.p1 === null && s.p2 === null) {
    // Attract mode picks two different dinos by itself.
    s.p1 = Math.floor(Math.random() * 4);
    let p2 = Math.floor(Math.random() * 4);
    if (p2 === s.p1) p2 = (p2 + 1) % 4;
    s.p2 = p2;
    setTimeout(() => {}, 0);
    startMatch();
  }
}

function updateFight(dt) {
  G.phaseT += dt;
  if (G.phase === 'intro') {
    if (G.phaseT >= 1.1) {
      G.phase = 'fight';
      G.phaseT = 0;
      G.banner = 'FIGHT!';
      G.bannerT = 0;
    }
    return;
  }
  if (G.phase === 'roundEnd') {
    // Slow-mo counts down on real time; only the fighters move slowly.
    if (G.slowmoT > 0) {
      G.slowmoT -= dt;
      if (G.slowmoT <= 0) G.timeScale = 1;
    }
    const sdt = dt * G.timeScale;
    if (G.roundWinner) {
      const loser = G.roundWinner === G.p1 ? G.p2 : G.p1;
      updateFighter(G.roundWinner, loser, NO_KEYS, sdt, G);
      updateFighter(loser, G.roundWinner, NO_KEYS, sdt, G);
    }
    if (G.phaseT >= 2.2) {
      if (G.matchWinner) return;
      G.round += 1;
      startRound();
    }
    return;
  }
  // Active fight.
  G.timer -= dt;
  const k1 = attract ? aiKeys(G.p1, G.p2, 'p1', dt) : readKeys(1);
  const k2 = (attract || G.cpuP2) ? aiKeys(G.p2, G.p1, 'p2', dt) : readKeys(2);
  updateFighter(G.p1, G.p2, k1, dt, G);
  updateFighter(G.p2, G.p1, k2, dt, G);
  updateProjectiles(G, dt);

  if (G.p1.hp <= 0 && G.p2.hp <= 0) {
    // Double KO: the round replays.
    G.roundWinner = null;
    G.phase = 'roundEnd';
    G.phaseT = 0;
    G.banner = 'DOUBLE K.O.!';
    sfx.ko();
  } else if (G.p1.hp <= 0) {
    endRound(G.p2, G.p1, false);
  } else if (G.p2.hp <= 0) {
    endRound(G.p1, G.p2, false);
  } else if (G.timer <= 0) {
    G.timer = 0;
    if (G.p1.hp === G.p2.hp) {
      G.phase = 'roundEnd';
      G.phaseT = 0;
      G.banner = 'DRAW!';
      sfx.ko();
    } else if (G.p1.hp > G.p2.hp) {
      endRound(G.p1, G.p2, true);
    } else {
      endRound(G.p2, G.p1, true);
    }
  }
}

function update(dt) {
  G.time += dt;
  // M: toggle background music on/off (works on every screen).
  if (input.justPressed('KeyM')) {
    G.musicMuted = music.toggleMute();
    G.musicPlaying = music.playing;
  }
  if (G.hitstop > 0) {
    G.hitstop -= dt;
    return; // Frozen frames: the hit lands harder.
  }
  if (G.shake > 0) G.shake = Math.max(0, G.shake - dt * 30);
  if (G.bannerT !== null) G.bannerT += dt;

  if (G.screen === 'select') updateSelect();
  else if (G.screen === 'fight') updateFight(dt);
  else if (G.screen === 'match') {
    if (input.justPressed('Enter')) {
      G.p1.wins = 0;
      G.p2.wins = 0;
      G.round = 1;
      G.screen = 'fight';
      startRound();
    }
    if (input.justPressed('Escape')) {
      music.stop();
      G.musicPlaying = false;
      G.cpuP2 = false;
      G.screen = 'select';
      G.select = { p1: null, p2: null, p1Cursor: 0, p2Cursor: 3, cpuP2: false };
      G.matchWinner = null;
    }
  }
  updateParticles(G, dt);
  input.endFrame();
}

function render() {
  ctx.save();
  if (G.shake > 0) {
    ctx.translate((Math.random() - 0.5) * G.shake, (Math.random() - 0.5) * G.shake);
  }
  drawStage(ctx, W, H, G.time);
  if (G.screen === 'select') {
    drawSelect(ctx, G, W, H, G.time);
  } else {
    drawProjectiles(ctx, G);
    drawDino(ctx, G.p1, G.time);
    drawDino(ctx, G.p2, G.time);
    drawParticles(ctx, G);
    drawHUD(ctx, G, W);
    if (G.banner && G.phase !== 'fight') {
      const sub = G.phase === 'intro' ? (G.round === 1 ? 'First to 2 rounds wins!' : '') : null;
      drawBanner(ctx, G.banner, sub, W, H);
    } else if (G.phase === 'fight' && G.bannerT < 0.7 && G.banner === 'FIGHT!') {
      drawBanner(ctx, 'FIGHT!', null, W, H);
    }
    if (G.screen === 'match') {
      drawMatchEnd(ctx, G, W, H);
    }
  }
  ctx.restore();
}

// Fixed-step loop at 60 Hz.
let last = performance.now();
let acc = 0;
function loop(now) {
  const dt = Math.min(0.1, (now - last) / 1000);
  last = now;
  acc += dt;
  const step = 1 / 60;
  let n = 0;
  while (acc >= step && n < 5) {
    update(step);
    acc -= step;
    n++;
  }
  render();
  requestAnimationFrame(loop);
}

// URL params can skip the select screen for a quick fight.
// ?cpu=1 also makes P2 the CPU (no select screen at all).
if (cpuParam) G.select.cpuP2 = true;
if (params.get('p1') || params.get('p2') || cpuParam) {
  const i1 = CHARACTERS.findIndex((c) => c.id === params.get('p1'));
  const i2 = CHARACTERS.findIndex((c) => c.id === params.get('p2'));
  G.select.p1 = i1 >= 0 ? i1 : 0;
  G.select.p2 = i2 >= 0 ? i2 : 1;
  startMatch();
}
// Debug hook for automated play-tests (read-only state, no network).
window.__dino = G;
window.addEventListener('keydown', unlockAudio, { once: true });
window.addEventListener('mousedown', unlockAudio, { once: true });
requestAnimationFrame(loop);
