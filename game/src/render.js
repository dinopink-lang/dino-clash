// render.js — everything the player sees: the dinos, the HUD, the pick
// screen, the round banners and the match-end screen. All canvas vector
// art drawn from code, no image files. The arena itself is drawStage.

import { CHARACTERS } from './characters.js';
import { GROUND_Y } from './fight.js';
import { drawStage } from './stage.js';

const VIEW_W = 1280;
const VIEW_H = 720;
const CARD_W = 250;
const CARD_H = 350;
const CARD_Y = 175;
const CARD_GAP = 25;
const CARD_X0 = (VIEW_W - (CARD_W * 4 + CARD_GAP * 3)) / 2;

function roundRect(c, x, y, w, h, r) {
  c.beginPath();
  c.moveTo(x + r, y);
  c.arcTo(x + w, y, x + w, y + h, r);
  c.arcTo(x + w, y + h, x, y + h, r);
  c.arcTo(x, y + h, x, y, r);
  c.arcTo(x, y, x + w, y, r);
  c.closePath();
}

// Which pick card (if any) sits under a canvas point, or -1.
export function pickCard(px, py) {
  if (py < CARD_Y || py > CARD_Y + CARD_H) return -1;
  for (let i = 0; i < CHARACTERS.length; i++) {
    const x = CARD_X0 + i * (CARD_W + CARD_GAP);
    if (px >= x && px <= x + CARD_W) return i;
  }
  return -1;
}

function splitTwo(text) {
  const words = text.split(' ');
  let first = '';
  let second = '';
  for (const w of words) {
    if ((first + ' ' + w).trim().length <= 26 && !second) first = (first + ' ' + w).trim();
    else second = (second + ' ' + w).trim();
  }
  return [first, second];
}

export function paint(c, m) {
  c.save();
  if (m.shake > 0) {
    c.translate((Math.random() - 0.5) * m.shake, (Math.random() - 0.5) * m.shake);
  }
  drawStage(c, VIEW_W, VIEW_H, m.elapsed);
  if (m.screen === 'select') paintSelect(c, m);
  else paintFight(c, m);
  c.restore();
}

function paintFight(c, m) {
  paintProjectiles(c, m);
  paintParticles(c, m);
  paintFighter(c, m.p2, m);
  paintFighter(c, m.p1, m);
  paintHud(c, m);
  paintBanner(c, m);
}

function paintParticles(c, m) {
  for (const p of m.particles) {
    const fade = Math.max(0, 1 - p.t / p.life);
    c.globalAlpha = fade;
    c.fillStyle = p.color;
    c.beginPath();
    c.arc(p.x, p.y, Math.max(1, p.size * fade), 0, Math.PI * 2);
    c.fill();
  }
  c.globalAlpha = 1;
}

function paintProjectiles(c, m) {
  for (const p of m.projectiles) {
    c.save();
    c.globalAlpha = 0.35;
    c.fillStyle = '#ff6a00';
    c.beginPath();
    c.arc(p.x, p.y, p.radius + 10, 0, Math.PI * 2);
    c.fill();
    c.globalAlpha = 1;
    c.fillStyle = '#ffd23d';
    c.beginPath();
    c.arc(p.x, p.y, p.radius * 0.55, 0, Math.PI * 2);
    c.fill();
    c.fillStyle = '#fff3c4';
    c.beginPath();
    c.arc(p.x - p.radius * 0.2, p.y - p.radius * 0.2, p.radius * 0.25, 0, Math.PI * 2);
    c.fill();
    c.restore();
  }
}

// ---- the dinos ----

function paintTail(c, ch, f) {
  const wag = f.state === 'walk' ? Math.sin(f.walkPhase) * 6 : 0;
  c.fillStyle = ch.dark;
  c.beginPath();
  c.moveTo(-30, -38);
  c.quadraticCurveTo(-68, -28, -92, -56 + wag);
  c.quadraticCurveTo(-70, -74, -34, -58);
  c.closePath();
  c.fill();
}

function paintSpikes(c, ch) {
  c.fillStyle = ch.horn;
  const count = ch.shape === 'spiky' ? 4 : ch.shape === 'trex' ? 2 : ch.shape === 'round' ? 1 : 0;
  for (let i = 0; i < count; i++) {
    const sx = -28 + i * 16;
    const sy = -88 + i * 4;
    c.beginPath();
    c.moveTo(sx - 8, sy + 6);
    c.lineTo(sx, sy - 12);
    c.lineTo(sx + 8, sy + 6);
    c.closePath();
    c.fill();
  }
}

function paintLegs(c, ch, f) {
  const swing = f.state === 'walk' ? Math.sin(f.walkPhase) * 7 : 0;
  const tucked = !f.onGround;
  c.fillStyle = ch.dark;
  const h = tucked ? 10 : 20;
  roundRect(c, -22 + swing, -h, 15, h + 2, 6);
  c.fill();
  roundRect(c, 8 - swing, -h, 15, h + 2, 6);
  c.fill();
  // Feet.
  c.fillStyle = ch.horn;
  c.beginPath();
  c.ellipse(-14 + swing, -1, 11, 4, 0, 0, Math.PI * 2);
  c.fill();
  c.beginPath();
  c.ellipse(16 - swing, -1, 11, 4, 0, 0, Math.PI * 2);
  c.fill();
}

function paintHead(c, ch, f) {
  const longNeck = ch.shape === 'longneck';
  if (longNeck) {
    // A long neck rising from the shoulders to a small head.
    c.strokeStyle = ch.color;
    c.lineWidth = 20;
    c.lineCap = 'round';
    c.beginPath();
    c.moveTo(6, -84);
    c.quadraticCurveTo(18, -112, 30, -128);
    c.stroke();
    c.fillStyle = ch.color;
    c.beginPath();
    c.arc(32, -132, 17, 0, Math.PI * 2);
    c.fill();
    c.fillStyle = ch.belly;
    c.beginPath();
    c.ellipse(46, -128, 12, 8, 0, 0, Math.PI * 2);
    c.fill();
    c.fillStyle = '#fff';
    c.beginPath();
    c.arc(38, -138, 4.5, 0, Math.PI * 2);
    c.fill();
    c.fillStyle = '#1c1030';
    c.beginPath();
    c.arc(40, -138, 2.2, 0, Math.PI * 2);
    c.fill();
    return;
  }
  // Head, snout and a horn on top.
  c.fillStyle = ch.color;
  c.beginPath();
  c.arc(34, -96, 24, 0, Math.PI * 2);
  c.fill();
  c.fillStyle = ch.belly;
  c.beginPath();
  c.ellipse(54, -90, 16, 11, 0, 0, Math.PI * 2);
  c.fill();
  c.fillStyle = ch.horn;
  c.beginPath();
  c.moveTo(24, -116);
  c.lineTo(32, -134);
  c.lineTo(40, -116);
  c.closePath();
  c.fill();
  if (ch.shape === 'trex') {
    c.beginPath();
    c.moveTo(8, -114);
    c.lineTo(14, -128);
    c.lineTo(20, -114);
    c.closePath();
    c.fill();
  }
  // Eye (an X when knocked out).
  if (f.state === 'ko') {
    c.strokeStyle = '#1c1030';
    c.lineWidth = 2.5;
    c.beginPath();
    c.moveTo(38, -106);
    c.lineTo(48, -96);
    c.moveTo(48, -106);
    c.lineTo(38, -96);
    c.stroke();
  } else {
    c.fillStyle = '#fff';
    c.beginPath();
    c.arc(43, -101, 5, 0, Math.PI * 2);
    c.fill();
    c.fillStyle = '#1c1030';
    c.beginPath();
    c.arc(45, -101, 2.5, 0, Math.PI * 2);
    c.fill();
  }
}

function paintArms(c, ch, f) {
  const up = f.state === 'win';
  const tiny = ch.shape === 'trex';
  c.fillStyle = ch.dark;
  if (up) {
    c.beginPath();
    c.ellipse(16, -96, tiny ? 4 : 6, tiny ? 9 : 13, -0.5, 0, Math.PI * 2);
    c.fill();
    c.beginPath();
    c.ellipse(34, -96, tiny ? 4 : 6, tiny ? 9 : 13, 0.5, 0, Math.PI * 2);
    c.fill();
  } else {
    c.beginPath();
    c.ellipse(28, -58, tiny ? 4 : 7, tiny ? 8 : 13, 0.3, 0, Math.PI * 2);
    c.fill();
  }
}

function paintSpecialFx(c, ch, f, m) {
  if (f.state !== 'special') return;
  if (f.specialFx === 'spin') {
    c.save();
    c.translate(0, -55);
    c.rotate(m.elapsed * 11);
    c.strokeStyle = ch.special.color;
    c.lineWidth = 7;
    c.setLineDash([12, 9]);
    c.beginPath();
    c.arc(0, 0, 62, 0, Math.PI * 2);
    c.stroke();
    c.restore();
  } else if (f.specialFx === 'fire') {
    const flick = Math.sin(m.elapsed * 42) * 8;
    c.fillStyle = '#ff6a00';
    c.beginPath();
    c.moveTo(56, -96);
    c.lineTo(150 + flick, -104);
    c.lineTo(150 + flick, -82);
    c.closePath();
    c.fill();
    c.fillStyle = '#ffd23d';
    c.beginPath();
    c.moveTo(56, -94);
    c.lineTo(118 + flick, -100);
    c.lineTo(118 + flick, -86);
    c.closePath();
    c.fill();
  } else if (f.specialFx === 'dash') {
    c.strokeStyle = 'rgba(55, 200, 255, 0.8)';
    c.lineWidth = 4;
    for (let i = 0; i < 3; i++) {
      const ly = -30 - i * 22;
      c.beginPath();
      c.moveTo(-70, ly);
      c.lineTo(-120 - i * 12, ly);
      c.stroke();
    }
  } else if (f.specialFx === 'leap') {
    c.strokeStyle = 'rgba(255, 255, 255, 0.55)';
    c.lineWidth = 3;
    for (let i = 0; i < 2; i++) {
      c.beginPath();
      c.moveTo(-20 - i * 16, 6 - i * 8);
      c.lineTo(-44 - i * 16, 26 - i * 8);
      c.stroke();
    }
  }
}

function paintFighter(c, f, m) {
  const ch = f.char;
  // Soft shadow on the ground.
  c.fillStyle = 'rgba(0, 0, 0, 0.35)';
  c.beginPath();
  c.ellipse(f.x, f.y + 10, 48, 9, 0, 0, Math.PI * 2);
  c.fill();

  c.save();
  c.translate(f.x, f.y);
  c.scale(f.facing, 1);
  if (f.state === 'ko') {
    c.rotate(1.35);
    c.translate(0, 4);
  } else {
    const bob = f.state === 'walk' ? Math.abs(Math.sin(f.walkPhase)) * -3 : 0;
    c.translate(0, bob);
    if (f.state === 'attack') {
      const lunge = Math.sin(Math.min(1, f.stateT / 0.22) * Math.PI) * 9;
      c.translate(lunge, 0);
    }
    if (f.specialFx === 'spin' && f.state === 'special') {
      c.translate(0, -55);
      c.rotate(f.stateT * 12);
      c.translate(0, 55);
    }
  }
  if (f.blocking || f.state === 'block') {
    c.strokeStyle = 'rgba(159, 216, 255, 0.8)';
    c.lineWidth = 6;
    c.beginPath();
    c.arc(12, -55, 64, -1.1, 1.1);
    c.stroke();
  }
  paintTail(c, ch, f);
  paintLegs(c, ch, f);
  // Body and belly.
  c.fillStyle = ch.color;
  c.beginPath();
  c.ellipse(0, -52, 46, 38, 0, 0, Math.PI * 2);
  c.fill();
  c.fillStyle = ch.belly;
  c.beginPath();
  c.ellipse(14, -44, 26, 24, 0, 0, Math.PI * 2);
  c.fill();
  paintSpikes(c, ch);
  paintHead(c, ch, f);
  paintArms(c, ch, f);
  paintSpecialFx(c, ch, f, m);
  // A fresh hit flashes the dino white for a blink.
  if (f.flash > 0) {
    c.globalAlpha = Math.min(0.7, f.flash * 5);
    c.fillStyle = '#fff';
    c.beginPath();
    c.ellipse(0, -52, 46, 38, 0, 0, Math.PI * 2);
    c.fill();
    c.beginPath();
    c.arc(34, -96, 24, 0, Math.PI * 2);
    c.fill();
    c.globalAlpha = 1;
  }
  // Full meter: a pulsing ring of the special's colour.
  if (f.meter >= 100 && f.state !== 'ko') {
    c.globalAlpha = 0.45 + 0.3 * Math.sin(m.elapsed * 6);
    c.strokeStyle = ch.special.color;
    c.lineWidth = 3;
    c.beginPath();
    c.ellipse(0, 12, 54, 10, 0, 0, Math.PI * 2);
    c.stroke();
    c.globalAlpha = 1;
  }
  c.restore();
}

// ---- the HUD ----

function paintBar(c, x, y, w, h, frac, fill, mirror) {
  c.fillStyle = 'rgba(0, 0, 0, 0.55)';
  roundRect(c, x, y, w, h, 6);
  c.fill();
  const fw = Math.max(0, Math.min(1, frac)) * w;
  if (fw > 2) {
    c.fillStyle = fill;
    if (mirror) c.fillRect(x + w - fw, y + 2, fw, h - 4);
    else c.fillRect(x, y + 2, fw, h - 4);
  }
  c.strokeStyle = 'rgba(255, 255, 255, 0.75)';
  c.lineWidth = 2;
  roundRect(c, x, y, w, h, 6);
  c.stroke();
}

function paintHud(c, m) {
  const p1 = m.p1;
  const p2 = m.p2;
  // Health.
  paintBar(c, 36, 26, 520, 26, p1.hp / p1.maxHp, p1.char.color, false);
  paintBar(c, 724, 26, 520, 26, p2.hp / p2.maxHp, p2.char.color, true);
  // Names.
  c.textAlign = 'left';
  c.textBaseline = 'alphabetic';
  c.font = 'bold 20px "Trebuchet MS", sans-serif';
  c.fillStyle = '#fff';
  c.fillText(p1.char.name, 36, 18);
  c.textAlign = 'right';
  c.fillText(p2.char.name, 1244, 18);
  // Round pips.
  for (let i = 0; i < 2; i++) {
    c.beginPath();
    c.arc(44 + i * 24, 84, 7, 0, Math.PI * 2);
    c.fillStyle = i < p1.wins ? p1.char.color : 'rgba(255, 255, 255, 0.25)';
    c.fill();
    c.beginPath();
    c.arc(1236 - i * 24, 84, 7, 0, Math.PI * 2);
    c.fillStyle = i < p2.wins ? p2.char.color : 'rgba(255, 255, 255, 0.25)';
    c.fill();
  }
  // Meters.
  paintBar(c, 36, 58, 520, 10, p1.meter / 100, p1.char.special.color, false);
  paintBar(c, 724, 58, 520, 10, p2.meter / 100, p2.char.special.color, true);
  if (p1.meter >= 100) {
    c.globalAlpha = 0.6 + 0.4 * Math.sin(m.elapsed * 6);
    c.fillStyle = p1.char.special.color;
    c.font = 'bold 13px "Trebuchet MS", sans-serif';
    c.textAlign = 'left';
    c.fillText('SPECIAL READY — H', 36, 82);
    c.globalAlpha = 1;
  }
  if (p2.meter >= 100) {
    c.globalAlpha = 0.6 + 0.4 * Math.sin(m.elapsed * 6);
    c.fillStyle = p2.char.special.color;
    c.font = 'bold 13px "Trebuchet MS", sans-serif';
    c.textAlign = 'right';
    c.fillText('SPECIAL READY — /', 1244, 82);
    c.globalAlpha = 1;
  }
  // The clock.
  c.fillStyle = 'rgba(0, 0, 0, 0.6)';
  roundRect(c, 600, 22, 80, 42, 8);
  c.fill();
  c.strokeStyle = '#ffd98a';
  c.lineWidth = 2;
  roundRect(c, 600, 22, 80, 42, 8);
  c.stroke();
  c.fillStyle = '#fff';
  c.font = 'bold 30px "Trebuchet MS", sans-serif';
  c.textAlign = 'center';
  c.fillText(String(Math.ceil(m.timeLeft)), 640, 53);
  c.fillStyle = '#ffd98a';
  c.font = 'bold 14px "Trebuchet MS", sans-serif';
  c.fillText('ROUND ' + m.round, 640, 82);
}

function paintBanner(c, m) {
  if (!m.banner) return;
  const pop = Math.min(1, m.bannerT * 5);
  const alpha = Math.min(1, m.bannerT * 4);
  c.save();
  c.translate(VIEW_W / 2, 300);
  c.scale(0.75 + 0.25 * pop, 0.75 + 0.25 * pop);
  c.globalAlpha = alpha;
  c.textAlign = 'center';
  c.font = '900 84px "Trebuchet MS", sans-serif';
  const tint =
    m.banner === 'FIGHT!'
      ? '#ff5a3c'
      : m.banner === 'K.O.!'
        ? '#ffd23d'
        : '#ffffff';
  c.lineWidth = 10;
  c.strokeStyle = 'rgba(20, 5, 30, 0.9)';
  c.strokeText(m.banner, 0, 0);
  c.fillStyle = tint;
  c.fillText(m.banner, 0, 0);
  c.restore();
  if (m.phase === 'over') {
    c.globalAlpha = Math.min(1, m.bannerT);
    c.fillStyle = '#ffd98a';
    c.font = 'bold 20px "Trebuchet MS", sans-serif';
    c.textAlign = 'center';
    c.fillText('press F for a rematch', VIEW_W / 2, 372);
    c.globalAlpha = 1;
  }
}

// ---- the pick screen ----

function paintSelect(c, m) {
  c.fillStyle = 'rgba(12, 6, 26, 0.6)';
  c.fillRect(0, 0, VIEW_W, VIEW_H);
  c.textAlign = 'center';
  const titleGrad = c.createLinearGradient(340, 60, 940, 60);
  titleGrad.addColorStop(0, '#ff7fb0');
  titleGrad.addColorStop(1, '#ffb347');
  c.font = '900 88px "Trebuchet MS", sans-serif';
  c.lineWidth = 10;
  c.strokeStyle = 'rgba(20, 5, 30, 0.9)';
  c.strokeText('DINO CLASH', VIEW_W / 2, 118);
  c.fillStyle = titleGrad;
  c.fillText('DINO CLASH', VIEW_W / 2, 118);
  c.fillStyle = '#ffd98a';
  c.font = 'bold 20px "Trebuchet MS", sans-serif';
  c.fillText('TWO-PLAYER FIGHTING  •  BEST OF 3  •  60 SECOND ROUNDS', VIEW_W / 2, 152);

  const sel = m.sel;
  CHARACTERS.forEach((ch, i) => {
    const x = CARD_X0 + i * (CARD_W + CARD_GAP);
    const y = CARD_Y;
    c.fillStyle = 'rgba(18, 10, 32, 0.88)';
    roundRect(c, x, y, CARD_W, CARD_H, 14);
    c.fill();
    c.lineWidth = sel.p1 === i || sel.p2 === i ? 4 : 2;
    c.strokeStyle =
      sel.p1 === i ? '#ff7fb0' : sel.p2 === i ? '#7ddc5f' : 'rgba(255, 255, 255, 0.25)';
    roundRect(c, x, y, CARD_W, CARD_H, 14);
    c.stroke();

    // Player tags above the card.
    if (sel.p1 === i) {
      c.fillStyle = '#ff7fb0';
      roundRect(c, x + 10, y - 14, sel.p1Lock ? 78 : 44, 24, 12);
      c.fill();
      c.fillStyle = '#1c1030';
      c.font = 'bold 15px "Trebuchet MS", sans-serif';
      c.fillText(sel.p1Lock ? 'P1 ✓' : 'P1', x + 10 + (sel.p1Lock ? 39 : 22), y + 3);
    }
    if (sel.p2 === i) {
      const label = m.cpu ? 'CPU' : sel.p2Lock ? 'P2 ✓' : 'P2';
      const w = m.cpu ? 52 : sel.p2Lock ? 78 : 44;
      c.fillStyle = '#7ddc5f';
      roundRect(c, x + CARD_W - 10 - w, y - 14, w, 24, 12);
      c.fill();
      c.fillStyle = '#1c1030';
      c.font = 'bold 15px "Trebuchet MS", sans-serif';
      c.fillText(label, x + CARD_W - 10 - w / 2, y + 3);
    }

    c.fillStyle = ch.color;
    c.font = 'bold 30px "Trebuchet MS", sans-serif';
    c.fillText(ch.name, x + CARD_W / 2, y + 38);
    c.fillStyle = '#cfd2ff';
    c.font = '16px "Trebuchet MS", sans-serif';
    c.fillText(ch.title, x + CARD_W / 2, y + 62);

    const dummy = {
      char: ch,
      x: x + CARD_W / 2,
      y: y + 250,
      vx: 0,
      vy: 0,
      facing: 1,
      hp: 100,
      maxHp: 100,
      meter: 0,
      state: 'idle',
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
    paintFighter(c, dummy, m);

    c.fillStyle = ch.special.color;
    c.font = 'bold 16px "Trebuchet MS", sans-serif';
    c.fillText(ch.special.name, x + CARD_W / 2, y + 292);
    const [line1, line2] = splitTwo(ch.special.desc);
    c.fillStyle = '#e8e4f5';
    c.font = '13px "Trebuchet MS", sans-serif';
    c.fillText(line1, x + CARD_W / 2, y + 314);
    if (line2) c.fillText(line2, x + CARD_W / 2, y + 332);
  });

  c.fillStyle = '#ffd98a';
  c.font = '17px "Trebuchet MS", sans-serif';
  c.fillText('P1: A/D choose  •  F lock      P2: ←/→ choose  •  , lock      C: CPU foe      M: mute', VIEW_W / 2, 600);
  c.fillStyle = '#ffffff';
  c.font = '15px "Trebuchet MS", sans-serif';
  c.fillText('Click a card to lock it  •  First to 2 rounds takes the volcano!', VIEW_W / 2, 628);
}
