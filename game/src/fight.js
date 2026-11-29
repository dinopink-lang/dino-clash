// fight.js — the fighting simulation: fighters, moves, hitboxes, blocks,
// specials, projectiles, particles, hitstop and rounds.
// One frame is 1/60 of a second. All speeds are in pixels per second.

import { sfx } from './audio.js';

export const GROUND_Y = 620;
export const ARENA_LEFT = 60;
export const ARENA_RIGHT = 1220;
const GRAVITY = 2400;

// Normal moves: reach in pixels, damage, and their timing in seconds.
// Claw is quick and short; tail is slower, longer and heavier.
export const MOVES = {
  claw: { range: 78, damage: 6, startup: 0.10, active: 0.07, recover: 0.16, knock: 120, stun: 0.32, hitstop: 0.05 },
  tail: { range: 118, damage: 10, startup: 0.17, active: 0.08, recover: 0.27, knock: 260, stun: 0.45, hitstop: 0.08 },
};

// Special move behaviour per dino id. Each special costs a full meter.
export const SPECIALS = {
  meteor: { damage: 20, range: 150, startup: 0.22, active: 0.30, recover: 0.4, knock: 420, stun: 0.6, hitstop: 0.12 },
  fire: { damage: 16, range: 300, startup: 0.18, active: 0.35, recover: 0.35, knock: 200, stun: 0.5, hitstop: 0.1 },
  dash: { damage: 18, range: 260, startup: 0.12, active: 0.35, recover: 0.3, knock: 380, stun: 0.55, hitstop: 0.1 },
  spin: { damage: 22, range: 130, startup: 0.16, active: 0.4, recover: 0.35, knock: 320, stun: 0.55, hitstop: 0.12 },
};

export function createFighter(char, x, facing) {
  return {
    char,
    x,
    y: GROUND_Y,
    vx: 0,
    vy: 0,
    facing, // 1 = right, -1 = left
    hp: char.hp,
    maxHp: char.hp,
    meter: 0,
    state: 'idle', // idle | walk | jump | block | attack | special | hurt | ko
    stateT: 0,
    attack: null,
    attackHit: false,
    blocking: false,
    onGround: true,
    wins: 0,
    walkPhase: 0,
    flash: 0,
    dashVx: 0,
    specialFx: null,
  };
}

function startAttack(f, moveKey) {
  const m = MOVES[moveKey];
  f.state = 'attack';
  f.stateT = 0;
  f.attack = { key: moveKey, ...m };
  f.attackHit = false;
  f.vx = 0;
  sfx.whiff();
}

// The per-dino flair that plays while a special runs: a leap, a dash, a
// spin or a flame. The hit itself still goes through tryHit / projectiles.
function startSpecialFx(f, foe) {
  const id = f.char.special.id;
  if (id === 'meteor') {
    // Leap high toward the foe, then slam.
    f.vy = -950;
    f.vx = (foe.x - f.x > 0 ? 1 : -1) * 320;
    f.onGround = false;
    f.specialFx = 'leap';
  } else if (id === 'dash') {
    f.dashVx = f.facing * 900;
    f.specialFx = 'dash';
  } else if (id === 'spin') {
    f.specialFx = 'spin';
  } else if (id === 'fire') {
    f.specialFx = 'fire';
  }
}

function startSpecial(f, foe) {
  const m = SPECIALS[f.char.special.id];
  f.state = 'special';
  f.stateT = 0;
  f.attack = { key: 'special', ...m };
  f.attackHit = false;
  f.meter = 0;
  f.vx = 0;
  sfx.special();
  startSpecialFx(f, foe);
}

export function fighterCenter(f) {
  return { x: f.x, y: f.y - 55 };
}

function spawnSparks(G, x, y, color, n) {
  for (let i = 0; i < n; i++) {
    const a = Math.random() * Math.PI * 2;
    const sp = 120 + Math.random() * 320;
    G.particles.push({
      x, y,
      vx: Math.cos(a) * sp,
      vy: Math.sin(a) * sp - 80,
      life: 0.35 + Math.random() * 0.25,
      t: 0,
      color,
      size: 3 + Math.random() * 5,
      kind: 'spark',
    });
  }
}

function spawnDust(G, x, y, n) {
  for (let i = 0; i < n; i++) {
    G.particles.push({
      x: x + (Math.random() - 0.5) * 50,
      y: y - Math.random() * 6,
      vx: (Math.random() - 0.5) * 120,
      vy: -20 - Math.random() * 60,
      life: 0.4 + Math.random() * 0.2,
      t: 0,
      color: '#c9a582',
      size: 4 + Math.random() * 6,
      kind: 'dust',
    });
  }
}

// Apply one landed hit: chip damage through a block, full damage and a
// hurt state otherwise, then meter for both fighters and a K.O. if the
// defender's health ran out. Returns true when damage was dealt.
function dealDamage(attacker, defender, G, raw, knock, hitstop, heavy) {
  const blocked = defender.blocking && defender.state !== 'hurt' && defender.state !== 'ko';
  const dmg = blocked ? Math.max(1, Math.round(raw * 0.1)) : raw;
  defender.hp = Math.max(0, defender.hp - dmg);
  defender.flash = 0.12;
  if (blocked) {
    defender.vx = attacker.facing * 90;
    sfx.block();
    spawnSparks(G, defender.x - attacker.facing * 34, defender.y - 70, '#9fd8ff', 6);
  } else {
    defender.state = 'hurt';
    defender.stateT = 0;
    defender.vx = attacker.facing * knock;
    defender.vy = -60;
    G.hitstop = hitstop;
    G.shake = hitstop > 0.09 ? 7 : 4;
    sfx.hit(heavy);
    spawnSparks(G, defender.x - attacker.facing * 30, defender.y - 70, '#ffe14d', heavy ? 14 : 9);
    spawnSparks(G, defender.x, defender.y - 20, attacker.char.special.color, 5);
  }
  attacker.meter = Math.min(100, attacker.meter + 14);
  defender.meter = Math.min(100, defender.meter + 7);
  if (defender.hp <= 0) {
    defender.state = 'ko';
    defender.stateT = 0;
    defender.vx = attacker.facing * 160;
    defender.vy = -260;
  }
  return true;
}

function tryHit(attacker, defender, G) {
  if (attacker.attackHit || !attacker.attack) return;
  const a = attacker.attack;
  // dx: how far the defender's centre is in front of the attacker
  // (negative = behind). A hit lands when the defender is roughly in
  // front and within the move's reach plus a body-width grace.
  const dx = (defender.x - attacker.x) * attacker.facing;
  const inFront = dx >= -24;
  const close = dx <= a.range + 44;
  const vertical = Math.abs(defender.y - attacker.y) < 120;
  if (!inFront || !close || !vertical) return;
  attacker.attackHit = true;
  const raw = Math.round(a.damage * attacker.char.power);
  dealDamage(attacker, defender, G, raw, a.knock, a.hitstop, a.damage >= 10);
}

export function updateFighter(f, foe, keys, dt, G) {
  f.stateT += dt;
  if (f.flash > 0) f.flash -= dt;

  const busy = f.state === 'attack' || f.state === 'special' || f.state === 'hurt' || f.state === 'ko' || f.state === 'win';
  const left = keys.left;
  const right = keys.right;

  if (!busy) {
    // Face the foe.
    f.facing = foe.x >= f.x ? 1 : -1;
    f.blocking = keys.block && f.onGround;
    if (f.blocking) {
      f.state = 'block';
      f.vx = 0;
    } else if (left || right) {
      f.state = 'walk';
      const dir = (right ? 1 : 0) - (left ? 1 : 0);
      f.vx = dir * f.char.speed;
      f.walkPhase += dt * 11;
    } else {
      f.state = 'idle';
      f.vx = 0;
    }
    if (keys.jump && f.onGround) {
      f.vy = -f.char.jump;
      f.onGround = false;
      f.state = 'jump';
      sfx.jump();
      spawnDust(G, f.x, f.y, 5);
    }
    if (keys.claw) startAttack(f, 'claw');
    else if (keys.tail) startAttack(f, 'tail');
    else if (keys.special && f.meter >= 100) startSpecial(f, foe);
  } else if (f.state === 'attack' || f.state === 'special') {
    const a = f.attack;
    const t = f.stateT;
    if (f.char.special.id === 'dash' && f.state === 'special') {
      f.vx = f.dashVx;
      if (t > 0.1 && t < 0.35) spawnDust(G, f.x, f.y, 1);
    } else if (f.char.special.id === 'meteor' && f.state === 'special' && f.specialFx === 'leap') {
      // Slam: when we land, the shockwave hits. The leap carries Meni
      // 150+ px into the air through the whole active window, so the
      // normal vertical hit check can never connect mid-leap — the slam
      // itself is the hit, and it lands on the ground.
      if (f.onGround && t > 0.25) {
        f.specialFx = 'slam';
        G.shake = 9;
        spawnDust(G, f.x, f.y, 12);
        sfx.hit(true);
        if (!f.attackHit && foe.state !== 'ko'
          && Math.abs(foe.x - f.x) <= a.range + 90
          && Math.abs(foe.y - f.y) < 140) {
          f.attackHit = true;
          const raw = Math.round(a.damage * f.char.power);
          dealDamage(f, foe, G, raw, a.knock, a.hitstop, true);
        }
      }
    } else {
      f.vx = 0;
    }
    // Active window: the attack can land.
    if (t >= a.startup && t <= a.startup + a.active) {
      if (f.char.special.id === 'fire' && f.state === 'special' && !f.attackHit) {
        // Fire breath: a travelling flame projectile.
        G.projectiles.push({
          x: f.x + f.facing * 50,
          y: f.y - 78,
          vx: f.facing * 640,
          life: 0.5,
          t: 0,
          damage: Math.round(a.damage * f.char.power),
          owner: f,
          color: '#ff6a00',
          radius: 26,
        });
        f.attackHit = true;
      } else {
        tryHit(f, foe, G);
      }
    }
    if (t >= a.startup + a.active + a.recover) {
      f.state = 'idle';
      f.stateT = 0;
      f.attack = null;
      f.specialFx = null;
      f.dashVx = 0;
    }
  } else if (f.state === 'hurt') {
    if (f.stateT >= 0.32) {
      f.state = 'idle';
      f.stateT = 0;
    }
  }

  // Gravity and ground.
  f.vy += GRAVITY * dt;
  f.x += f.vx * dt;
  f.y += f.vy * dt;
  if (f.y >= GROUND_Y) {
    if (!f.onGround && f.vy > 300) spawnDust(G, f.x, f.y, 4);
    f.y = GROUND_Y;
    f.vy = 0;
    f.onGround = true;
    if (f.state === 'jump') {
      f.state = 'idle';
      f.stateT = 0;
    }
  }
  // Arena walls.
  if (f.x < ARENA_LEFT) f.x = ARENA_LEFT;
  if (f.x > ARENA_RIGHT) f.x = ARENA_RIGHT;
  // Fighters never pass through each other.
  const gap = 64;
  if (Math.abs(f.x - foe.x) < gap && Math.abs(f.y - foe.y) < 100) {
    if (f.x < foe.x) f.x = foe.x - gap;
    else f.x = foe.x + gap;
  }
  if (f.state === 'ko' && f.y >= GROUND_Y) {
    f.vx *= 0.9;
  }
}

export function updateProjectiles(G, dt) {
  for (const p of G.projectiles) {
    p.t += dt;
    p.x += p.vx * dt;
    if (Math.random() < 0.6) {
      G.particles.push({
        x: p.x + (Math.random() - 0.5) * 20,
        y: p.y + (Math.random() - 0.5) * 20,
        vx: (Math.random() - 0.5) * 60,
        vy: -40 - Math.random() * 60,
        life: 0.3,
        t: 0,
        color: Math.random() < 0.5 ? '#ffb347' : '#ff6a00',
        size: 3 + Math.random() * 5,
        kind: 'spark',
      });
    }
    const foe = p.owner === G.p1 ? G.p2 : G.p1;
    if (foe.state !== 'ko' && Math.abs(p.x - foe.x) < 46 && Math.abs(p.y - (foe.y - 60)) < 70) {
      p.life = 0;
      const blocked = foe.blocking;
      const dmg = blocked ? Math.max(1, Math.round(p.damage * 0.1)) : p.damage;
      foe.hp = Math.max(0, foe.hp - dmg);
      foe.flash = 0.12;
      if (!blocked) {
        foe.state = 'hurt';
        foe.stateT = 0;
        foe.vx = (p.vx > 0 ? 1 : -1) * 200;
        G.hitstop = 0.08;
        G.shake = 5;
        sfx.hit(true);
        spawnSparks(G, foe.x, foe.y - 70, '#ffe14d', 12);
      } else {
        sfx.block();
      }
      if (foe.hp <= 0) {
        foe.state = 'ko';
        foe.stateT = 0;
        foe.vy = -260;
      }
    }
    if (p.x < 0 || p.x > 1280) p.life = 0;
  }
  G.projectiles = G.projectiles.filter((p) => p.t < p.life);
}

export function updateParticles(G, dt) {
  for (const p of G.particles) {
    p.t += dt;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.vy += p.kind === 'dust' ? -40 * dt : 500 * dt;
    p.vx *= 0.98;
  }
  G.particles = G.particles.filter((p) => p.t < p.life);
}
