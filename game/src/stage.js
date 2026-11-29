// stage.js — the volcano arena at dusk: sky, sun, volcano, jungle and ground.
// Drawn fresh every frame from code only (no image files).

function drawSky(ctx, W, H) {
  const sky = ctx.createLinearGradient(0, 0, 0, H);
  sky.addColorStop(0, '#2b1b4d');
  sky.addColorStop(0.45, '#7a2d5e');
  sky.addColorStop(0.75, '#e2603f');
  sky.addColorStop(1, '#ffb347');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, W, H);
}

function drawSun(ctx, W, H) {
  ctx.save();
  ctx.globalAlpha = 0.9;
  ctx.fillStyle = '#ffd98a';
  ctx.beginPath();
  ctx.arc(W * 0.72, H * 0.42, 52, 0, Math.PI * 2);
  ctx.fill();
  ctx.globalAlpha = 0.25;
  ctx.beginPath();
  ctx.arc(W * 0.72, H * 0.42, 84, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawClouds(ctx, W, H, t) {
  ctx.fillStyle = 'rgba(255, 190, 150, 0.35)';
  for (let i = 0; i < 4; i++) {
    const cx = ((t * 12 + i * 340) % (W + 240)) - 120;
    const cy = 70 + i * 42;
    ctx.beginPath();
    ctx.ellipse(cx, cy, 70, 16, 0, 0, Math.PI * 2);
    ctx.ellipse(cx + 40, cy + 6, 48, 12, 0, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawVolcano(ctx, W, H, t) {
  // Cone, left side.
  ctx.fillStyle = '#3a2340';
  ctx.beginPath();
  ctx.moveTo(W * 0.02, H * 0.86);
  ctx.lineTo(W * 0.16, H * 0.30);
  ctx.lineTo(W * 0.24, H * 0.30);
  ctx.lineTo(W * 0.38, H * 0.86);
  ctx.closePath();
  ctx.fill();
  // Lava glow on the crater rim.
  ctx.fillStyle = '#ff7a1a';
  ctx.beginPath();
  ctx.moveTo(W * 0.16, H * 0.30);
  ctx.lineTo(W * 0.24, H * 0.30);
  ctx.lineTo(W * 0.225, H * 0.36);
  ctx.lineTo(W * 0.175, H * 0.36);
  ctx.closePath();
  ctx.fill();
  // Rising smoke puffs.
  ctx.fillStyle = 'rgba(90, 70, 90, 0.5)';
  for (let i = 0; i < 3; i++) {
    const py = H * 0.30 - ((t * 22 + i * 55) % 150);
    const px = W * 0.20 + Math.sin(t * 0.8 + i * 2) * 14;
    const pr = 12 + i * 7;
    ctx.beginPath();
    ctx.arc(px, py, pr, 0, Math.PI * 2);
    ctx.fill();
  }
  // Lava drips down the volcano.
  ctx.fillStyle = '#ff8c2e';
  ctx.fillRect(W * 0.185, H * 0.36, 7, 60 + Math.sin(t * 2) * 10);
  ctx.fillRect(W * 0.215, H * 0.36, 5, 44 + Math.cos(t * 1.6) * 8);
}

// Lava bubbles: blobs rising out of the lava pool at the volcano's foot
// and out of the crater. Pure decoration — no gameplay effect.
function drawLavaBubbles(ctx, W, H, t) {
  ctx.fillStyle = '#ff8c2e';
  for (let i = 0; i < 7; i++) {
    const cyc = (t * 0.35 + i * 0.19) % 1; // 0 = deep, 1 = popped
    const bx = W * (0.07 + ((i * 0.37) % 1) * 0.24);
    const by = H * 0.86 - cyc * 46;
    const br = 3 + cyc * 7;
    ctx.globalAlpha = 0.9 * (1 - cyc);
    ctx.beginPath();
    ctx.arc(bx, by, br, 0, Math.PI * 2);
    ctx.fill();
  }
  for (let i = 0; i < 4; i++) {
    const cyc = (t * 0.5 + i * 0.27) % 1;
    const bx = W * 0.20 + Math.sin(t * 1.3 + i * 2.1) * 12;
    const by = H * 0.30 - cyc * 70;
    const br = 2.5 + cyc * 6;
    ctx.globalAlpha = 0.85 * (1 - cyc);
    ctx.beginPath();
    ctx.arc(bx, by, br, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

function drawPalm(ctx, x, baseY, h, lean) {
  ctx.save();
  ctx.translate(x, baseY);
  ctx.rotate(lean);
  ctx.strokeStyle = '#241a33';
  ctx.lineWidth = 9;
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.quadraticCurveTo(6, -h * 0.6, 0, -h);
  ctx.stroke();
  ctx.lineWidth = 7;
  for (let i = 0; i < 6; i++) {
    const a = -Math.PI * (0.15 + i * 0.16);
    ctx.beginPath();
    ctx.moveTo(0, -h);
    ctx.quadraticCurveTo(Math.cos(a) * 46, -h + Math.sin(a) * 46 - 10, Math.cos(a) * 78, -h + Math.sin(a) * 78 + 26);
    ctx.stroke();
  }
  ctx.restore();
}

function drawJungle(ctx, W, H) {
  // Jungle silhouettes, right side.
  ctx.fillStyle = '#241a33';
  drawPalm(ctx, W * 0.86, H * 0.86, 150, -0.12);
  drawPalm(ctx, W * 0.94, H * 0.86, 110, 0.15);
  drawPalm(ctx, W * 0.62, H * 0.86, 90, -0.05);
  // Bushes.
  ctx.fillStyle = '#1d2b1a';
  for (let i = 0; i < 7; i++) {
    const bx = W * (0.42 + i * 0.085);
    ctx.beginPath();
    ctx.arc(bx, H * 0.86, 34, Math.PI, 0);
    ctx.fill();
  }
}

function drawGround(ctx, W, H) {
  // Rocky ledge.
  const ground = ctx.createLinearGradient(0, H * 0.86, 0, H);
  ground.addColorStop(0, '#5b3a2e');
  ground.addColorStop(1, '#33201a');
  ctx.fillStyle = ground;
  ctx.fillRect(0, H * 0.86, W, H * 0.14);
  ctx.fillStyle = '#7a4f38';
  ctx.fillRect(0, H * 0.86, W, 6);
  // Pebbles.
  ctx.fillStyle = 'rgba(255, 200, 150, 0.25)';
  for (let i = 0; i < 24; i++) {
    const px = (i * 137) % W;
    const py = H * 0.88 + ((i * 53) % 60);
    ctx.beginPath();
    ctx.ellipse(px, py, 8, 4, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  // Warm light pool under the fighters.
  ctx.fillStyle = 'rgba(255, 170, 80, 0.10)';
  ctx.beginPath();
  ctx.ellipse(W * 0.5, H * 0.88, 420, 26, 0, 0, Math.PI * 2);
  ctx.fill();
}

export function drawStage(ctx, W, H, t) {
  drawSky(ctx, W, H);
  drawSun(ctx, W, H);
  drawClouds(ctx, W, H, t);
  drawVolcano(ctx, W, H, t);
  drawLavaBubbles(ctx, W, H, t);
  drawJungle(ctx, W, H);
  drawGround(ctx, W, H);
}
