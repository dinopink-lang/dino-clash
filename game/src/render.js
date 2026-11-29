// render.js — everything the player sees: the dinos, the HUD, the character
// select screen, the round banners and the match-end screen. All canvas
// vector art drawn from code, no image files.

import { CHARACTERS } from './characters.js';
import { GROUND_Y } from './fight.js';

// Tail, drawn behind the body, wagging while the dino walks.
function drawDinoTail(ctx, c, f) {
  ctx.fillStyle = c.dark;
  ctx.beginPath();
  ctx.moveTo(-34, -52);
  ctx.quadraticCurveTo(-78, -58, -96, -30 + (f.state === 'walk' ? Math.sin(f.walkPhase) * 6 : 0));
  ctx.quadraticCurveTo(-70, -30, -38, -34);
  ctx.closePath();
  ctx.fill();
}

// Back spikes / plates, one set per silhouette.
function drawDinoSpikes(ctx, c) {
  ctx.fillStyle = c.horn;
  if (c.shape === 'spiky') {
    for (let i = 0; i < 4; i++) {
      const sx = -26 + i * 15;
      const sy = -96 + i * 5;
      ctx.beginPath();
      ctx.moveTo(sx - 8, sy + 12);
      ctx.lineTo(sx, sy - 12);
      ctx.lineTo(sx + 8, sy + 12);
      ctx.closePath();
      ctx.fill();
    }
  } else if (c.shape === 'trex') {
    for (let i = 0; i < 3; i++) {
      const sx = -20 + i * 18;
      ctx.beginPath();
      ctx.moveTo(sx - 9, -88 + i * 4);
      ctx.lineTo(sx, -104 + i * 4);
      ctx.lineTo(sx + 9, -88 + i * 4);
      ctx.closePath();
      ctx.fill();
    }
  } else if (c.shape === 'longneck') {
    ctx.beginPath();
    ctx.moveTo(-30, -88);
    ctx.lineTo(-10, -112);
    ctx.lineTo(6, -88);
    ctx.closePath();
    ctx.fill();
  }
}

// Head: skull, snout, horn or crest, eye and mouth.
function drawDinoHead(ctx, c, f, t) {
  const headY = c.shape === 'longneck' ? -118 : -104;
  const headX = c.shape === 'longneck' ? 22 : 18;
  ctx.fillStyle = c.color;
  ctx.beginPath();
  ctx.ellipse(headX, headY, 26, 21, 0, 0, Math.PI * 2);
  ctx.fill();
  // Snout.
  ctx.beginPath();
  ctx.ellipse(headX + 20, headY + 6, 14, 10, 0, 0, Math.PI * 2);
  ctx.fill();
  // Horn / crest.
  ctx.fillStyle = c.horn;
  if (c.shape === 'round') {
    ctx.beginPath();
    ctx.moveTo(headX - 12, headY - 16);
    ctx.lineTo(headX - 4, headY - 32);
    ctx.lineTo(headX + 4, headY - 16);
    ctx.closePath();
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(headX + 8, headY - 18);
    ctx.lineTo(headX + 16, headY - 32);
    ctx.lineTo(headX + 22, headY - 16);
    ctx.closePath();
    ctx.fill();
  } else if (c.shape === 'spiky') {
    ctx.beginPath();
    ctx.moveTo(headX - 16, headY - 12);
    ctx.lineTo(headX - 2, headY - 34);
    ctx.lineTo(headX + 12, headY - 12);
    ctx.closePath();
    ctx.fill();
  }
  // Eye.
  const eyeY = headY - 4 + (f.state === 'hurt' ? 2 : 0);
  ctx.fillStyle = '#fff';
  ctx.beginPath();
  ctx.arc(headX + 8, eyeY, 6.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#1c1020';
  ctx.beginPath();
  ctx.arc(headX + 10, eyeY, 3.2, 0, Math.PI * 2);
  ctx.fill();
  // Mouth.
  ctx.strokeStyle = '#5b2333';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(headX + 12, headY + 12);
  ctx.quadraticCurveTo(headX + 24, headY + 15, headX + 32, headY + 10);
  ctx.stroke();
  return { headX, headY };
}

// Front arm: extended while attacking, raised high while winning, with
// claws out on a claw attack.
function drawDinoArm(ctx, c, f, armReach) {
  const attacking = f.state === 'attack' || f.state === 'special';
  ctx.fillStyle = c.dark;
  const armY = f.state === 'win' ? -88 : -66 + (attacking ? -4 : 0);
  ctx.beginPath();
  if (f.state === 'win') ctx.ellipse(26 + armReach, armY, 16, 7, -1.2, 0, Math.PI * 2);
  else ctx.ellipse(30 + armReach, armY, 16, 7, attacking ? -0.25 : 0.5, 0, Math.PI * 2);
  ctx.fill();
  if (attacking && f.attack && f.attack.key === 'claw') {
    ctx.strokeStyle = '#fff';
    ctx.lineWidth = 3;
    for (let i = 0; i < 3; i++) {
      ctx.beginPath();
      ctx.moveTo(44 + armReach, armY - 6 + i * 6);
      ctx.lineTo(58 + armReach, armY - 8 + i * 6);
      ctx.stroke();
    }
  }
}

// Draw one dino. pose: {crouch, attack, attackKey, hurt, ko, walkPhase, blocking}
export function drawDino(ctx, f, t) {
  const c = f.char;
  const x = f.x;
  const y = f.y;
  const dir = f.facing;
  const bob = f.state === 'walk' ? Math.sin(f.walkPhase) * 3 : Math.sin(t * 2.4) * 1.5;
  const hurtTilt = f.state === 'hurt' ? -0.18 * dir : 0;
  const koTilt = f.state === 'ko' ? -1.35 * dir : 0;

  ctx.save();
  ctx.translate(x, y + bob);
  // A knocked-out dino lies on the ground, not through it.
  if (f.state === 'ko') ctx.translate(0, -36);
  ctx.rotate(hurtTilt + koTilt);
  ctx.scale(dir, 1);
  if (f.flash > 0 && Math.floor(t * 24) % 2 === 0) {
    ctx.globalAlpha = 0.55;
  }

  const body = c.color;
  const dark = c.dark;
  const belly = c.belly;
  const horn = c.horn;
  const attacking = f.state === 'attack' || f.state === 'special';
  const armReach = attacking && f.attack ? (f.attack.key === 'tail' ? 0 : 26) : 0;

  drawDinoTail(ctx, c, f);
  drawDinoSpikes(ctx, c);

  // Legs.
  const step = f.state === 'walk' ? Math.sin(f.walkPhase) * 10 : 0;
  ctx.fillStyle = dark;
  ctx.fillRect(-26 + step, -34, 14, 34);
  ctx.fillRect(12 - step, -34, 14, 34);
  ctx.fillStyle = '#2b1b2e';
  ctx.fillRect(-28 + step, -6, 18, 6);
  ctx.fillRect(10 - step, -6, 18, 6);

  // Body.
  ctx.fillStyle = body;
  ctx.beginPath();
  if (c.shape === 'trex') {
    ctx.ellipse(0, -62, 42, 40, 0, 0, Math.PI * 2);
  } else if (c.shape === 'longneck') {
    ctx.ellipse(-4, -58, 36, 42, -0.08, 0, 0, Math.PI * 2);
  } else {
    ctx.ellipse(0, -60, 44, 42, 0, 0, Math.PI * 2);
  }
  ctx.fill();
  // Belly.
  ctx.fillStyle = belly;
  ctx.beginPath();
  ctx.ellipse(12, -52, 24, 26, 0, 0, Math.PI * 2);
  ctx.fill();

  drawDinoArm(ctx, c, f, armReach);
  drawDinoHead(ctx, c, f, t);

  // Blocking shield shimmer.
  if (f.state === 'block') {
    ctx.strokeStyle = 'rgba(159, 216, 255, 0.85)';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(30, -62, 62, -1.1, 1.1);
    ctx.stroke();
  }
  // Special aura.
  if (f.state === 'special') {
    ctx.strokeStyle = c.special.color;
    ctx.lineWidth = 3;
    ctx.globalAlpha = 0.7 + Math.sin(t * 20) * 0.3;
    ctx.beginPath();
    ctx.arc(0, -62, 74, 0, Math.PI * 2);
    ctx.stroke();
    ctx.globalAlpha = 1;
  }
  ctx.restore();

  // Shadow.
  ctx.fillStyle = 'rgba(0, 0, 0, 0.30)';
  ctx.beginPath();
  ctx.ellipse(x, GROUND_Y + 4, 46, 7, 0, 0, Math.PI * 2);
  ctx.fill();
}

function healthBar(ctx, x, y, w, h, frac, color, flip) {
  ctx.fillStyle = 'rgba(10, 8, 16, 0.85)';
  ctx.fillRect(x - 3, y - 3, w + 6, h + 6);
  ctx.fillStyle = '#3d1620';
  ctx.fillRect(x, y, w, h);
  const grad = ctx.createLinearGradient(x, y, x + w, y);
  grad.addColorStop(0, color);
  grad.addColorStop(1, '#ffd23d');
  ctx.fillStyle = grad;
  const fw = Math.max(0, w * frac);
  if (flip) ctx.fillRect(x + w - fw, y, fw, h);
  else ctx.fillRect(x, y, fw, h);
  // Segment ticks.
  ctx.fillStyle = 'rgba(0,0,0,0.35)';
  for (let i = 1; i < 10; i++) {
    ctx.fillRect(x + (w * i) / 10, y, 2, h);
  }
}

function meterBar(ctx, x, y, w, h, frac, color, flip) {
  ctx.fillStyle = 'rgba(10, 8, 16, 0.85)';
  ctx.fillRect(x - 2, y - 2, w + 4, h + 4);
  ctx.fillStyle = '#222';
  ctx.fillRect(x, y, w, h);
  ctx.fillStyle = color;
  const fw = Math.max(0, w * frac);
  if (flip) ctx.fillRect(x + w - fw, y, fw, h);
  else ctx.fillRect(x, y, fw, h);
}

export function drawHUD(ctx, G, W) {
  const p1 = G.p1;
  const p2 = G.p2;
  // Names.
  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
  ctx.font = 'bold 22px "Trebuchet MS", sans-serif';
  ctx.fillStyle = '#fff';
  ctx.fillText(p1.char.name, 40, 40);
  ctx.textAlign = 'right';
  ctx.fillText(p2.char.name, W - 40, 40);
  // Health bars.
  healthBar(ctx, 40, 50, 480, 26, p1.hp / p1.maxHp, p1.char.color, false);
  healthBar(ctx, W - 520, 50, 480, 26, p2.hp / p2.maxHp, p2.char.color, true);
  // Round pips.
  for (let i = 0; i < 2; i++) {
    ctx.fillStyle = i < p1.wins ? '#ffd23d' : 'rgba(255,255,255,0.25)';
    ctx.beginPath();
    ctx.arc(60 + i * 26, 92, 9, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = i < p2.wins ? '#ffd23d' : 'rgba(255,255,255,0.25)';
    ctx.beginPath();
    ctx.arc(W - 60 - i * 26, 92, 9, 0, Math.PI * 2);
    ctx.fill();
  }
  // Timer.
  ctx.fillStyle = 'rgba(10, 8, 16, 0.85)';
  ctx.beginPath();
  ctx.arc(W / 2, 64, 34, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#ffd23d';
  ctx.lineWidth = 3;
  ctx.stroke();
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 30px "Trebuchet MS", sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(String(Math.max(0, Math.ceil(G.timer))), W / 2, 75);
  // Special meters.
  ctx.font = 'bold 13px "Trebuchet MS", sans-serif';
  ctx.textAlign = 'left';
  ctx.fillStyle = '#ffd98a';
  ctx.fillText('SPECIAL', 40, 122);
  ctx.textAlign = 'right';
  ctx.fillText('SPECIAL', W - 40, 122);
  meterBar(ctx, 40, 128, 220, 10, p1.meter / 100, p1.char.special.color, false);
  meterBar(ctx, W - 260, 128, 220, 10, p2.meter / 100, p2.char.special.color, true);
  // Special names when ready.
  if (p1.meter >= 100) {
    ctx.fillStyle = p1.char.special.color;
    ctx.textAlign = 'left';
    ctx.font = 'bold 14px "Trebuchet MS", sans-serif';
    ctx.fillText('READY: ' + p1.char.special.name + ' [H]', 40, 156);
  }
  if (p2.meter >= 100) {
    ctx.fillStyle = p2.char.special.color;
    ctx.textAlign = 'right';
    ctx.fillText('READY: ' + p2.char.special.name + ' [/]', W - 40, 156);
  }
  // Music mute indicator (M toggles it).
  if (G.musicMuted) {
    ctx.fillStyle = 'rgba(255, 255, 255, 0.6)';
    ctx.font = 'bold 15px "Trebuchet MS", sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText('MUSIC OFF  [M]', 40, 700);
  }
}

export function drawParticles(ctx, G) {
  for (const p of G.particles) {
    const a = 1 - p.t / p.life;
    ctx.globalAlpha = a;
    ctx.fillStyle = p.color;
    if (p.kind === 'spark') {
      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.rotate(p.t * 9);
      ctx.fillRect(-p.size / 2, -p.size / 2, p.size, p.size);
      ctx.restore();
    } else {
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.size * a, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.globalAlpha = 1;
}

export function drawProjectiles(ctx, G) {
  for (const p of G.projectiles) {
    ctx.save();
    ctx.globalAlpha = 0.9;
    ctx.fillStyle = p.color;
    ctx.beginPath();
    ctx.ellipse(p.x, p.y, 34, 20, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ffd23d';
    ctx.beginPath();
    ctx.ellipse(p.x, p.y, 20, 11, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
}

export function drawBanner(ctx, text, sub, W, H) {
  ctx.save();
  ctx.textAlign = 'center';
  ctx.shadowColor = 'rgba(0,0,0,0.6)';
  ctx.shadowBlur = 18;
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 84px "Trebuchet MS", sans-serif';
  ctx.fillText(text, W / 2, H * 0.42);
  if (sub) {
    ctx.font = 'bold 30px "Trebuchet MS", sans-serif';
    ctx.fillStyle = '#ffd23d';
    ctx.fillText(sub, W / 2, H * 0.42 + 52);
  }
  ctx.restore();
}

function wrapText(ctx, text, cx, y, maxW, lh) {
  const words = text.split(' ');
  let line = '';
  let yy = y;
  for (const w of words) {
    const test = line ? line + ' ' + w : w;
    if (ctx.measureText(test).width > maxW && line) {
      ctx.fillText(line, cx, yy);
      line = w;
      yy += lh;
    } else {
      line = test;
    }
  }
  if (line) ctx.fillText(line, cx, yy);
}

// One character card on the select screen: frame, mini dino, name,
// title, special — then the lock markers and cursors on top.
function drawCard(ctx, G, c, i, cx, cy, cardW, cardH, t) {
  const hover = G.mouse.x >= cx && G.mouse.x <= cx + cardW && G.mouse.y >= cy && G.mouse.y <= cy + cardH;
  ctx.fillStyle = hover ? 'rgba(255,255,255,0.16)' : 'rgba(12, 8, 20, 0.72)';
  ctx.fillRect(cx, cy, cardW, cardH);
  ctx.strokeStyle = c.color;
  ctx.lineWidth = 3;
  ctx.strokeRect(cx, cy, cardW, cardH);
  // Mini dino preview.
  const fake = { char: c, x: cx + cardW / 2, y: cy + 235, facing: 1, state: 'idle', walkPhase: 0, onGround: true, flash: 0, attack: null };
  drawDino(ctx, fake, t + i);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 30px "Trebuchet MS", sans-serif';
  ctx.fillText(c.name, cx + cardW / 2, cy + 46);
  ctx.fillStyle = c.color;
  ctx.font = 'bold 16px "Trebuchet MS", sans-serif';
  ctx.fillText(c.title, cx + cardW / 2, cy + 72);
  // Special name + description hide once the card is locked, so they
  // never collide with the LOCKED markers at the card's foot.
  if (G.select.p1 !== i && G.select.p2 !== i) {
    ctx.fillStyle = '#ffd98a';
    ctx.font = '15px "Trebuchet MS", sans-serif';
    ctx.fillText(c.special.name, cx + cardW / 2, cy + 282);
    ctx.fillStyle = '#ddd';
    ctx.font = '13px "Trebuchet MS", sans-serif';
    wrapText(ctx, c.special.desc, cx + cardW / 2, cy + 302, cardW - 20, 16);
  }
  // Lock markers.
  if (G.select.p1 === i) {
    ctx.fillStyle = '#ff7fb0';
    ctx.font = 'bold 20px "Trebuchet MS", sans-serif';
    ctx.fillText('◀ P1 LOCKED', cx + cardW / 2, cy + cardH - 12);
    ctx.strokeStyle = '#ff7fb0';
    ctx.lineWidth = 5;
    ctx.strokeRect(cx, cy, cardW, cardH);
  }
  if (G.select.p2 === i) {
    const cpu = G.select.cpuP2;
    ctx.fillStyle = cpu ? '#ff9f2e' : '#7ddc5f';
    ctx.font = 'bold 20px "Trebuchet MS", sans-serif';
    ctx.fillText(cpu ? 'CPU LOCKED' : 'P2 LOCKED ▶', cx + cardW / 2, cy + cardH - 34);
    ctx.strokeStyle = cpu ? '#ff9f2e' : '#7ddc5f';
    ctx.lineWidth = 5;
    ctx.strokeRect(cx + 4, cy + 4, cardW - 8, cardH - 8);
  }
  // CPU badge: P2's cursor card (or locked card) is driven by the computer.
  if (G.select.cpuP2 && (G.select.p2Cursor === i || G.select.p2 === i)) {
    ctx.fillStyle = '#ff9f2e';
    ctx.fillRect(cx + cardW - 66, cy + 10, 56, 30);
    ctx.fillStyle = '#1c1020';
    ctx.font = 'bold 19px "Trebuchet MS", sans-serif';
    ctx.fillText('CPU', cx + cardW - 38, cy + 32);
  }
  // Cursors.
  if (G.select.p1Cursor === i && G.select.p1 === null) {
    ctx.strokeStyle = '#ff7fb0';
    ctx.lineWidth = 4;
    ctx.setLineDash([10, 6]);
    ctx.strokeRect(cx + 6, cy + 6, cardW - 12, cardH - 12);
    ctx.setLineDash([]);
  }
  if (G.select.p2Cursor === i && G.select.p2 === null) {
    ctx.strokeStyle = G.select.cpuP2 ? '#ff9f2e' : '#7ddc5f';
    ctx.lineWidth = 4;
    ctx.setLineDash([10, 6]);
    ctx.strokeRect(cx + 12, cy + 12, cardW - 24, cardH - 24);
    ctx.setLineDash([]);
  }
}

export function drawSelect(ctx, G, W, H, t) {
  ctx.fillStyle = 'rgba(20, 10, 30, 0.55)';
  ctx.fillRect(0, 0, W, H);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 76px "Trebuchet MS", sans-serif';
  ctx.shadowColor = 'rgba(0,0,0,0.6)';
  ctx.shadowBlur = 16;
  ctx.fillText('DINO CLASH', W / 2, 118);
  ctx.shadowBlur = 0;
  ctx.font = 'bold 22px "Trebuchet MS", sans-serif';
  ctx.fillStyle = '#ffd98a';
  ctx.fillText('Pick your dino — two players, one volcano', W / 2, 152);

  const cardW = 250;
  const cardH = 330;
  const gap = 28;
  const totalW = cardW * 4 + gap * 3;
  const x0 = (W - totalW) / 2;
  const y0 = 190;
  CHARACTERS.forEach((c, i) => {
    drawCard(ctx, G, c, i, x0 + i * (cardW + gap), y0, cardW, cardH, t);
  });

  ctx.fillStyle = '#fff';
  ctx.font = 'bold 20px "Trebuchet MS", sans-serif';
  ctx.fillText('P1:  A / D to move  •  F to lock in        P2:  ← / → to move  •  , to lock in        C: P2 is CPU', W / 2, 566);
  ctx.fillStyle = '#ffd98a';
  ctx.font = '18px "Trebuchet MS", sans-serif';
  ctx.fillText('or click a card — first click is P1, second is P2.  Fight: WASD + F G H  vs  Arrows + , . /', W / 2, 596);
  if (G.select.p1 !== null && G.select.p2 !== null) {
    ctx.fillStyle = '#ffd23d';
    ctx.font = 'bold 30px "Trebuchet MS", sans-serif';
    ctx.fillText('Both locked — press ENTER to FIGHT!', W / 2, 648);
  } else if (G.select.cpuP2 && G.select.p1 !== null) {
    ctx.fillStyle = '#ffd23d';
    ctx.font = 'bold 30px "Trebuchet MS", sans-serif';
    ctx.fillText('P1 locked — press ENTER to fight the CPU!', W / 2, 648);
  }
}

export function drawMatchEnd(ctx, G, W, H) {
  ctx.fillStyle = 'rgba(20, 10, 30, 0.6)';
  ctx.fillRect(0, 0, W, H);
  const w = G.matchWinner;
  ctx.textAlign = 'center';
  ctx.fillStyle = w.char.color;
  ctx.font = 'bold 84px "Trebuchet MS", sans-serif';
  ctx.shadowColor = 'rgba(0,0,0,0.6)';
  ctx.shadowBlur = 18;
  ctx.fillText(w.char.name + ' WINS!', W / 2, H * 0.4);
  ctx.shadowBlur = 0;
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 28px "Trebuchet MS", sans-serif';
  ctx.fillText(w.char.name + ' takes the volcano — ' + w.wins + ' rounds to ' + (w === G.p1 ? G.p2.wins : G.p1.wins), W / 2, H * 0.4 + 52);
  ctx.fillStyle = '#ffd98a';
  ctx.font = '22px "Trebuchet MS", sans-serif';
  ctx.fillText('Press ENTER for a rematch  •  Press ESC to pick new dinos', W / 2, H * 0.4 + 110);
}
