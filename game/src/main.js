// main.js — Dino Clash: the match itself.
// Screens (pick your dino, then fight), rounds, the clock, the CPU rival,
// hitstop and K.O. slow motion. The fighting simulation lives in fight.js;
// the drawing lives in render.js. This file only decides what happens next.

import { CHARACTERS, characterById } from './characters.js';
import {
  GROUND_Y,
  createFighter,
  updateFighter,
  updateProjectiles,
  updateParticles,
} from './fight.js';
import { input, installInput, P1_KEYS, P2_KEYS } from './input.js';
import { unlockAudio, sfx, music } from './audio.js';
import { paint, pickCard } from './render.js';

const VIEW_W = 1280;
const VIEW_H = 720;
const P1_HOME = 380;
const P2_HOME = 900;
const ROUND_SECONDS = 60;
const INTRO_SECONDS = 1.1;
const BETWEEN_SECONDS = 2.2;
const SLOW_SECONDS = 0.8;
const WIN_ROUNDS = 2;
const SLOW_FACTOR = 0.3;

// A keys object with nothing pressed, copied fresh whenever a fighter
// needs one (so no two fighters ever share the same object).
const EMPTY_KEYS = {
  left: false,
  right: false,
  jump: false,
  block: false,
  claw: false,
  tail: false,
  special: false,
};

function freshKeys() {
  return { ...EMPTY_KEYS };
}

// The whole match in one object. It is also what the page exposes as
// window.__dino, so tests and the console can watch the fight live.
const match = {
  screen: 'select', // select | fight
  phase: 'intro', // intro | fight | roundEnd | over (only while screen is fight)
  round: 1,
  timer: ROUND_SECONDS,
  timeLeft: ROUND_SECONDS,
  p1: null,
  p2: null,
  particles: [],
  projectiles: [],
  hitstop: 0,
  shake: 0,
  banner: '',
  bannerT: 0,
  introT: 0,
  betweenT: 0,
  slowT: 0,
  timeScale: 1,
  cpu: false,
  winner: null,
  elapsed: 0,
  sel: { p1: 0, p2: 1, p1Lock: false, p2Lock: false },
};

window.__dino = match;

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
installInput(canvas);

window.addEventListener('keydown', () => unlockAudio());
window.addEventListener('mousedown', () => unlockAudio());

function readParams() {
  const q = new URLSearchParams(window.location.search);
  const p1 = q.get('p1');
  const p2 = q.get('p2');
  const timer = Number(q.get('timer') || ROUND_SECONDS);
  const cpu = q.get('cpu') === '1';
  return { p1, p2, timer: timer > 0 ? timer : ROUND_SECONDS, cpu };
}

// ---- starting and resetting ----

function startMatch(p1id, p2id, useCpu) {
  match.cpu = useCpu;
  match.p1 = createFighter(characterById(p1id), P1_HOME, 1);
  match.p2 = createFighter(characterById(p2id), P2_HOME, -1);
  match.round = 1;
  match.timeLeft = match.timer;
  match.particles = [];
  match.projectiles = [];
  match.hitstop = 0;
  match.shake = 0;
  match.slowT = 0;
  match.winner = null;
  match.screen = 'fight';
  match.phase = 'intro';
  match.introT = 0;
  match.banner = 'ROUND 1';
  match.bannerT = 0;
  music.start();
  sfx.round();
}

// Put the same two fighters back on their marks for the next round.
// The fighter objects are reused (never replaced) so anything holding a
// reference to them — the page's window.__dino included — keeps working.
function setupRound() {
  const marks = [
    [match.p1, P1_HOME, 1],
    [match.p2, P2_HOME, -1],
  ];
  for (const [f, home, face] of marks) {
    f.x = home;
    f.y = GROUND_Y;
    f.vx = 0;
    f.vy = 0;
    f.facing = face;
    f.hp = f.maxHp;
    f.meter = 0;
    f.state = 'idle';
    f.stateT = 0;
    f.attack = null;
    f.attackHit = false;
    f.blocking = false;
    f.onGround = true;
    f.flash = 0;
    f.dashVx = 0;
    f.specialFx = null;
    f.walkPhase = 0;
  }
  match.particles = [];
  match.projectiles = [];
  match.timeLeft = match.timer;
  match.hitstop = 0;
  match.shake = 0;
  match.slowT = 0;
  match.phase = 'intro';
  match.introT = 0;
  match.banner = 'ROUND ' + match.round;
  match.bannerT = 0;
  sfx.round();
}

// A round is over. winner is the fighter who takes it, or null for a draw.
function finishRound(winner, reason) {
  match.phase = 'roundEnd';
  match.betweenT = 0;
  match.banner = reason === 'time' ? 'TIME UP!' : 'K.O.!';
  match.bannerT = 0;
  if (winner) {
    winner.wins += 1;
    winner.state = 'win';
    winner.stateT = 0;
    if (winner.wins >= WIN_ROUNDS) match.winner = winner;
    sfx.ko();
    match.slowT = SLOW_SECONDS;
  }
  match.lastDraw = winner === null;
}

// ---- controls ----

// Turn a control map (P1_KEYS / P2_KEYS) into this frame's keys object:
// movement and block are held, the rest fire once per press.
function keysFromInput(map) {
  const k = freshKeys();
  k.left = input.isDown(map.left);
  k.right = input.isDown(map.right);
  k.block = input.isDown(map.block);
  k.jump = input.justPressed(map.jump);
  k.claw = input.justPressed(map.claw);
  k.tail = input.justPressed(map.tail);
  k.special = input.justPressed(map.special);
  return k;
}

// The CPU rival: walk up to the foe, hit when close, block when the foe
// winds up, and spend a full meter on its special.
function cpuKeys(me, foe) {
  const k = freshKeys();
  const gap = foe.x - me.x;
  const dist = Math.abs(gap);
  const roll = Math.random();
  if (dist > 150) {
    if (gap > 0) k.right = true;
    else k.left = true;
    if (roll < 0.03) k.jump = true;
  } else if (dist > 105) {
    if (gap > 0) k.right = true;
    else k.left = true;
    if (roll < 0.25) k.tail = true;
  } else if (foe.state === 'attack' || foe.state === 'special') {
    if (roll < 0.45) k.block = true;
    else if (roll < 0.7) k.claw = true;
  } else if (me.meter >= 100 && roll < 0.55) {
    k.special = true;
  } else if (roll < 0.5) {
    k.claw = true;
  } else if (roll < 0.65) {
    k.tail = true;
  } else if (roll < 0.72) {
    k.block = true;
  }
  return k;
}

// ---- the select screen ----

function selectStep() {
  const sel = match.sel;
  const n = CHARACTERS.length;

  // Player 1 moves with A/D and locks with F.
  if (!sel.p1Lock) {
    if (input.justPressed('KeyA')) sel.p1 = (sel.p1 + n - 1) % n;
    if (input.justPressed('KeyD')) sel.p1 = (sel.p1 + 1) % n;
    if (input.justPressed('KeyF')) {
      sel.p1Lock = true;
      sfx.lock();
    }
  }
  // Player 2 moves with the arrows and locks with comma.
  if (!sel.p2Lock) {
    if (input.justPressed('ArrowLeft')) sel.p2 = (sel.p2 + n - 1) % n;
    if (input.justPressed('ArrowRight')) sel.p2 = (sel.p2 + 1) % n;
    if (input.justPressed('Comma')) {
      sel.p2Lock = true;
      sfx.lock();
    }
  }
  // C hands player 2 to the CPU, which picks a random dino.
  if (input.justPressed('KeyC') && !match.cpu) {
    match.cpu = true;
    sel.p2 = Math.floor(Math.random() * n);
    sel.p2Lock = true;
    sfx.lock();
  }
  // Clicking a card locks it: first click is player 1, second is player 2.
  if (input.mouse.clicked) {
    const hit = pickCard(input.mouse.clickX, input.mouse.clickY);
    if (hit >= 0) {
      if (!sel.p1Lock) {
        sel.p1 = hit;
        sel.p1Lock = true;
        sfx.lock();
      } else if (!sel.p2Lock && !match.cpu) {
        sel.p2 = hit;
        sel.p2Lock = true;
        sfx.lock();
      }
    }
  }
  if (sel.p1Lock && sel.p2Lock) {
    startMatch(CHARACTERS[sel.p1].id, CHARACTERS[sel.p2].id, match.cpu);
  }
}

// ---- the fight ----

function fightStep(realDt, scaledDt) {
  if (match.phase === 'intro') {
    match.introT += realDt;
    match.banner = match.introT < 0.7 ? 'ROUND ' + match.round : 'FIGHT!';
    if (match.introT >= INTRO_SECONDS) {
      match.phase = 'fight';
      match.banner = '';
    }
    return;
  }

  if (match.phase === 'fight') {
    match.timeLeft -= realDt;
    if (match.timeLeft <= 0) {
      match.timeLeft = 0;
      const winner =
        match.p1.hp === match.p2.hp
          ? null
          : match.p1.hp > match.p2.hp
            ? match.p1
            : match.p2;
      finishRound(winner, 'time');
      return;
    }
    if (match.hitstop > 0) {
      match.hitstop -= realDt;
    } else {
      const k1 = keysFromInput(P1_KEYS);
      const k2 = match.cpu
        ? cpuKeys(match.p2, match.p1)
        : keysFromInput(P2_KEYS);
      updateFighter(match.p1, match.p2, k1, scaledDt, match);
      updateFighter(match.p2, match.p1, k2, scaledDt, match);
      updateProjectiles(match, scaledDt);
    }
    updateParticles(match, scaledDt);
    if (match.p1.hp <= 0 || match.p2.hp <= 0) {
      const winner =
        match.p1.hp > 0
          ? match.p1
          : match.p2.hp > 0
            ? match.p2
            : null;
      finishRound(winner, 'ko');
    }
    return;
  }

  if (match.phase === 'roundEnd') {
    updateParticles(match, scaledDt);
    match.betweenT += realDt;
    if (match.betweenT >= BETWEEN_SECONDS) {
      if (match.winner) {
        match.phase = 'over';
        match.banner = match.winner.char.name + ' WINS!';
        match.bannerT = 0;
      } else if (match.lastDraw) {
        setupRound();
      } else {
        match.round += 1;
        setupRound();
      }
    }
    return;
  }

  // phase 'over': any fight key or click goes back to the select screen.
  if (
    input.justPressed('KeyF') ||
    input.justPressed('Enter') ||
    input.mouse.clicked
  ) {
    match.screen = 'select';
    match.phase = 'intro';
    match.banner = '';
    match.cpu = false;
    match.winner = null;
    match.sel = { p1: 0, p2: 1, p1Lock: false, p2Lock: false };
    music.stop();
  }
}

// ---- the frame loop ----

let lastNow = performance.now();

function frame(now) {
  requestAnimationFrame(frame);
  const realDt = Math.min((now - lastNow) / 1000, 1 / 30);
  lastNow = now;
  match.elapsed += realDt;
  match.bannerT += realDt;

  if (match.slowT > 0) {
    match.slowT -= realDt;
    match.timeScale = SLOW_FACTOR;
  } else {
    match.timeScale = 1;
  }
  const scaledDt = realDt * match.timeScale;

  if (input.justPressed('KeyM')) {
    music.toggleMute();
  }
  if (match.shake > 0) {
    match.shake = Math.max(0, match.shake - realDt * 26);
  }

  if (match.screen === 'select') {
    selectStep();
  } else {
    fightStep(realDt, scaledDt);
  }

  paint(ctx, match);
  input.endFrame();
}

// ---- boot ----

(function boot() {
  const { p1, p2, timer, cpu } = readParams();
  match.timer = timer;
  match.timeLeft = timer;
  if (p1 && p2) {
    startMatch(p1, p2, cpu);
  }
  requestAnimationFrame(frame);
})();
