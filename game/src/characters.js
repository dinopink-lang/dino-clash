// characters.js — the four playable dinos of Dino Clash.
// Each dino has its own colour, silhouette, speed, power and special move,
// so every match-up feels different.

// One builder keeps the four entries uniform: every dino declares its look
// (colours + silhouette), its body (speed, power, health, jump, meter) and
// its special move in the same shape.
function dino(id, name, title, look, body, special) {
  return { id, name, title, ...look, ...body, special };
}

export const CHARACTERS = [
  dino('meni', 'MENI', 'Balanced Brawler',
    { color: '#ff7fb0', dark: '#d14f86', belly: '#ffd6e8', horn: '#ff4d8d', shape: 'round' },
    { speed: 340, power: 1.0, hp: 100, jump: 780, meterRate: 1.0 },
    { id: 'meteor', name: 'METEOR STOMP', desc: 'Leaps up and slams the ground — shockwave both ways', color: '#ffb347' }),
  dino('rex', 'REX', 'Heavy Hitter',
    { color: '#7ddc5f', dark: '#4da337', belly: '#dcf7c8', horn: '#3f8f2a', shape: 'trex' },
    { speed: 270, power: 1.25, hp: 115, jump: 700, meterRate: 0.9 },
    { id: 'fire', name: 'FIRE BREATH', desc: 'Breathes a long flame cone straight ahead', color: '#ff6a00' }),
  dino('bimo', 'BIMO', 'Swift Striker',
    { color: '#5fb7ff', dark: '#2f7fd1', belly: '#cfe9ff', horn: '#2f7fd1', shape: 'longneck' },
    { speed: 420, power: 0.85, hp: 90, jump: 860, meterRate: 1.1 },
    { id: 'dash', name: 'TIDAL DASH', desc: 'A fast watery charge that crashes through the foe', color: '#37c8ff' }),
  dino('kiko', 'KIKO', 'Ember Spinner',
    { color: '#ff9f2e', dark: '#d1730a', belly: '#ffe3b3', horn: '#e07b00', shape: 'spiky' },
    { speed: 320, power: 1.05, hp: 95, jump: 800, meterRate: 1.35 },
    { id: 'spin', name: 'EMBER SPIN', desc: 'Spins in a ring of fire, hitting all around', color: '#ffcf3d' }),
];

export function characterById(id) {
  for (const c of CHARACTERS) {
    if (c.id === id) return c;
  }
  return CHARACTERS[0];
}
