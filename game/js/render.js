// HEXBOUND rendering: the honeycomb board and the keeper's parchment chart.
import { DIRS, keyOf } from './hex.js';

const SQRT3 = Math.sqrt(3);
// Edge (corner pair) facing each axial direction E, NE, NW, W, SW, SE.
const EDGES = [[0, 1], [5, 0], [4, 5], [3, 4], [2, 3], [1, 2]];

export function layout(comb, width, height, pad = 18) {
  // Odd-r offset rectangle: odd rows shift half a hex right. The comb is
  // wider than the board is tall, so cells stretch vertically (capped) to
  // fill the frame instead of leaving empty bands above and below.
  const spanQ = comb.W + 0.5;
  const spanR = 1.5 * (comb.H - 1) + 2;
  let size = (width - pad * 2) / (SQRT3 * spanQ);
  let sizeY = Math.min(size * 1.38, (height - pad * 2) / spanR);
  if (sizeY < size) { size = sizeY; }
  const boardW = SQRT3 * size * spanQ;
  const boardH = sizeY * spanR;
  return {
    size,
    sizeY,
    ox: (width - boardW) / 2 + (SQRT3 * size) / 2,
    oy: (height - boardH) / 2 + sizeY,
  };
}

export function center(lay, q, r) {
  return {
    x: lay.ox + SQRT3 * lay.size * (q + 0.5 * (r & 1)),
    y: lay.oy + 1.5 * lay.sizeY * r,
  };
}

function corner(lay, q, r, i, scale = 1) {
  const c = center(lay, q, r);
  const a = ((60 * i - 30) * Math.PI) / 180;
  return {
    x: c.x + lay.size * scale * Math.cos(a),
    y: c.y + lay.sizeY * scale * Math.sin(a),
  };
}

function hexPath(ctx, lay, q, r, scale = 1) {
  ctx.beginPath();
  for (let i = 0; i < 6; i++) {
    const p = corner(lay, q, r, i, scale);
    if (i === 0) ctx.moveTo(p.x, p.y); else ctx.lineTo(p.x, p.y);
  }
  ctx.closePath();
}

function pill(ctx, x, y, text, fill, fg = '#fff6df') {
  ctx.font = 'bold 13px Georgia, serif';
  const w = ctx.measureText(text).width + 18;
  ctx.fillStyle = fill;
  ctx.strokeStyle = 'rgba(255,246,223,.85)';
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.roundRect(x - w / 2, y - 11, w, 22, 11);
  ctx.fill(); ctx.stroke();
  ctx.fillStyle = fg;
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText(text, x, y + 0.5);
}

function drawFlower(ctx, x, y, s, petal = '#ff9ecb', core = '#ffe08a') {
  ctx.save();
  ctx.translate(x, y);
  for (let i = 0; i < 6; i++) {
    const a = (i * Math.PI) / 3;
    ctx.fillStyle = petal;
    ctx.beginPath();
    ctx.ellipse(Math.cos(a) * s * 0.52, Math.sin(a) * s * 0.52, s * 0.42, s * 0.26, a, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.fillStyle = core;
  ctx.beginPath(); ctx.arc(0, 0, s * 0.34, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
}

function drawKey(ctx, x, y, s) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(-0.5);
  ctx.strokeStyle = '#ffc93c'; ctx.fillStyle = '#ffc93c';
  ctx.lineWidth = s * 0.22; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.arc(-s * 0.45, 0, s * 0.42, 0, Math.PI * 2); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(-s * 0.05, 0); ctx.lineTo(s * 0.85, 0); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(s * 0.55, 0); ctx.lineTo(s * 0.55, s * 0.42); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(s * 0.85, 0); ctx.lineTo(s * 0.85, s * 0.5); ctx.stroke();
  ctx.restore();
}

function drawBee(ctx, x, y, s, t, facing = 1) {
  // Keeper marker: pulsing white-gold ring + glow, so the player is found
  // at a glance and never confused with a wasp.
  const pulse = 1 + Math.sin(t * 5) * 0.07;
  const glow = ctx.createRadialGradient(x, y, 2, x, y, s * 1.7);
  glow.addColorStop(0, 'rgba(255,236,170,.75)');
  glow.addColorStop(1, 'rgba(255,236,170,0)');
  ctx.fillStyle = glow;
  ctx.beginPath(); ctx.arc(x, y, s * 1.7, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = '#fff6df'; ctx.lineWidth = Math.max(2.6, s * 0.13);
  ctx.beginPath(); ctx.arc(x, y, s * 1.18 * pulse, 0, Math.PI * 2); ctx.stroke();
  ctx.strokeStyle = 'rgba(255,201,60,.9)'; ctx.lineWidth = Math.max(1.6, s * 0.07);
  ctx.beginPath(); ctx.arc(x, y, s * 1.34 * pulse, 0, Math.PI * 2); ctx.stroke();
  ctx.save();
  ctx.translate(x, y + Math.sin(t * 6) * s * 0.06);
  ctx.scale(facing, 1);
  // wings
  const flap = 0.55 + Math.sin(t * 34) * 0.25;
  ctx.fillStyle = 'rgba(220,245,255,.82)';
  for (const side of [-1, 1]) {
    ctx.beginPath();
    ctx.ellipse(-s * 0.08, -s * 0.52, s * 0.52, s * 0.24 * flap + s * 0.1, side * -0.55, 0, Math.PI * 2);
    ctx.fill();
  }
  // body
  const grad = ctx.createLinearGradient(0, -s * 0.6, 0, s * 0.6);
  grad.addColorStop(0, '#ffe08a'); grad.addColorStop(0.55, '#ffc93c'); grad.addColorStop(1, '#f59e0b');
  ctx.fillStyle = grad;
  ctx.beginPath(); ctx.ellipse(0, 0, s * 0.78, s * 0.6, 0, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = 'rgba(90,50,0,.55)'; ctx.lineWidth = 1.6; ctx.stroke();
  // stripes clipped to body
  ctx.save();
  ctx.beginPath(); ctx.ellipse(0, 0, s * 0.78, s * 0.6, 0, 0, Math.PI * 2); ctx.clip();
  ctx.fillStyle = '#3a2a12';
  for (const dx of [-0.42, -0.05]) {
    ctx.beginPath(); ctx.ellipse(s * dx, 0, s * 0.16, s * 0.66, 0.12, 0, Math.PI * 2); ctx.fill();
  }
  ctx.restore();
  // stinger + eye + smile
  ctx.fillStyle = '#3a2a12';
  ctx.beginPath();
  ctx.moveTo(-s * 0.78, -s * 0.14); ctx.lineTo(-s * 1.08, 0); ctx.lineTo(-s * 0.78, s * 0.14);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#2a1c08';
  ctx.beginPath(); ctx.arc(s * 0.42, -s * 0.14, s * 0.11, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#fff';
  ctx.beginPath(); ctx.arc(s * 0.46, -s * 0.18, s * 0.04, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = '#2a1c08'; ctx.lineWidth = s * 0.07; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.arc(s * 0.42, s * 0.08, s * 0.2, 0.25, 1.65); ctx.stroke();
  // Red keeper scarf + gold crown: the player's uniform.
  ctx.fillStyle = '#d90429';
  ctx.beginPath();
  ctx.moveTo(s * 0.18, s * 0.34); ctx.lineTo(s * 0.52, s * 0.3);
  ctx.lineTo(s * 0.3, s * 0.78); ctx.closePath(); ctx.fill();
  ctx.strokeStyle = '#8f021c'; ctx.lineWidth = 1.4; ctx.stroke();
  ctx.fillStyle = '#ffd76a';
  ctx.strokeStyle = '#7a4a00'; ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.moveTo(s * 0.14, -s * 0.52);
  ctx.lineTo(s * 0.2, -s * 0.86); ctx.lineTo(s * 0.38, -s * 0.62);
  ctx.lineTo(s * 0.52, -s * 0.9); ctx.lineTo(s * 0.62, -s * 0.58);
  ctx.lineTo(s * 0.78, -s * 0.8); ctx.lineTo(s * 0.76, -s * 0.44);
  ctx.closePath(); ctx.fill(); ctx.stroke();
  ctx.restore();
}

function drawWasp(ctx, x, y, s, t) {
  ctx.save();
  ctx.translate(x, y + Math.sin(t * 9 + 2) * s * 0.08);
  ctx.fillStyle = 'rgba(190,200,215,.55)';
  for (const side of [-1, 1]) {
    ctx.beginPath();
    ctx.ellipse(-s * 0.1, -s * 0.5, s * 0.68, s * 0.16, side * -0.85, 0, Math.PI * 2);
    ctx.fill();
  }
  const grad = ctx.createLinearGradient(0, -s * 0.5, 0, s * 0.5);
  grad.addColorStop(0, '#8a3b12'); grad.addColorStop(0.55, '#5c2408'); grad.addColorStop(1, '#381503');
  ctx.fillStyle = grad;
  ctx.beginPath(); ctx.ellipse(0, 0, s * 0.85, s * 0.48, 0, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = 'rgba(60,20,0,.6)'; ctx.lineWidth = 1.6; ctx.stroke();
  ctx.save();
  ctx.beginPath(); ctx.ellipse(0, 0, s * 0.85, s * 0.48, 0, 0, Math.PI * 2); ctx.clip();
  ctx.fillStyle = '#e85d04';
  for (const dx of [-0.5, -0.12, 0.26]) {
    ctx.beginPath(); ctx.ellipse(s * dx, 0, s * 0.13, s * 0.55, 0.18, 0, Math.PI * 2); ctx.fill();
  }
  ctx.restore();
  ctx.fillStyle = '#1c0d02';
  ctx.beginPath();
  ctx.moveTo(-s * 0.85, -s * 0.13); ctx.lineTo(-s * 1.45, 0); ctx.lineTo(-s * 0.85, s * 0.13);
  ctx.closePath(); ctx.fill();
  // Two red eyes under an angry brow — never the keeper's friendly face.
  for (const dx of [0.36, 0.62]) {
    ctx.fillStyle = '#fff';
    ctx.beginPath(); ctx.arc(s * dx, -s * 0.08, s * 0.15, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#d90429';
    ctx.beginPath(); ctx.arc(s * (dx + 0.04), -s * 0.06, s * 0.085, 0, Math.PI * 2); ctx.fill();
  }
  ctx.strokeStyle = '#1c0d02'; ctx.lineWidth = s * 0.11; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(s * 0.22, -s * 0.36); ctx.lineTo(s * 0.78, -s * 0.18); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(s * 0.34, s * 0.3); ctx.lineTo(s * 0.66, s * 0.22); ctx.stroke();
  ctx.restore();
}

export function drawBoard(ctx, state, t) {
  const { comb, width, height } = state;
  const lay = layout(comb, width, height);
  state.layout = lay;
  const bg = ctx.createRadialGradient(width * 0.72, height * 0.12, 60, width / 2, height / 2, width * 0.75);
  bg.addColorStop(0, '#17544a'); bg.addColorStop(0.55, '#0e3a34'); bg.addColorStop(1, '#082520');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, width, height);

  // cells
  for (const cell of comb.cells.values()) {
    const k = keyOf(cell.q, cell.r);
    const seen = state.revealed.has(k);
    const alt = ((cell.q + cell.r) % 2 + 2) % 2 === 0;
    hexPath(ctx, lay, cell.q, cell.r, 0.985);
    if (cell === comb.exit) ctx.fillStyle = '#8a5a00';
    else if (cell.gate >= 0 && !state.openedGates.has(cell.gate)) ctx.fillStyle = '#6e4510';
    else ctx.fillStyle = seen ? (alt ? '#1d6a5c' : '#18594e') : (alt ? '#14463e' : '#113d36');
    ctx.fill();
    // honey sheen on revealed cells
    if (seen && cell !== comb.exit) {
      const c = center(lay, cell.q, cell.r);
      const g = ctx.createRadialGradient(c.x, c.y, 2, c.x, c.y, lay.size);
      g.addColorStop(0, 'rgba(255,214,106,.16)');
      g.addColorStop(1, 'rgba(255,214,106,0)');
      hexPath(ctx, lay, cell.q, cell.r, 0.985);
      ctx.fillStyle = g; ctx.fill();
    }
  }

  // scent trail of where the keeper has walked
  ctx.fillStyle = 'rgba(255,224,138,.5)';
  for (const k of state.visited) {
    const [q, r] = k.split(',').map(Number);
    const c = center(lay, q, r);
    ctx.beginPath(); ctx.arc(c.x, c.y, Math.max(2, lay.size * 0.09), 0, Math.PI * 2); ctx.fill();
  }

  // hint thread
  if (state.hintPath && state.hintPath.length > 1) {
    ctx.strokeStyle = 'rgba(255,201,60,.95)';
    ctx.lineWidth = 3.4; ctx.setLineDash([2, 9]); ctx.lineCap = 'round';
    ctx.beginPath();
    state.hintPath.forEach((cell, i) => {
      const c = center(lay, cell.q, cell.r);
      if (i === 0) ctx.moveTo(c.x, c.y); else ctx.lineTo(c.x, c.y);
    });
    ctx.stroke();
    ctx.setLineDash([]);
  }

  // pickups & furniture
  for (const cell of comb.cells.values()) {
    const k = keyOf(cell.q, cell.r);
    const c = center(lay, cell.q, cell.r);
    const s = lay.size;
    if (cell.checkpoint) {
      const lit = state.litCheckpoints.has(k);
      drawFlower(ctx, c.x, c.y, s * 0.52, lit ? '#ffd166' : '#7fb5a8', lit ? '#fff3c4' : '#cfe3d8');
      if (lit) {
        ctx.strokeStyle = 'rgba(255,209,102,.8)'; ctx.lineWidth = 2;
        ctx.beginPath(); ctx.arc(c.x, c.y, s * 0.62, 0, Math.PI * 2); ctx.stroke();
      }
    }
    if (cell.flower && !state.takenFlowers.has(k)) drawFlower(ctx, c.x, c.y, s * 0.4);
    if (cell.nectar && !state.takenNectar.has(k)) {
      ctx.save(); ctx.translate(c.x, c.y);
      const g = ctx.createLinearGradient(0, -s * 0.45, 0, s * 0.45);
      g.addColorStop(0, '#ffe08a'); g.addColorStop(1, '#f59e0b');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.moveTo(0, -s * 0.48);
      ctx.bezierCurveTo(s * 0.36, -s * 0.05, s * 0.34, s * 0.42, 0, s * 0.42);
      ctx.bezierCurveTo(-s * 0.34, s * 0.42, -s * 0.36, -s * 0.05, 0, -s * 0.48);
      ctx.fill();
      ctx.strokeStyle = 'rgba(122,74,0,.7)'; ctx.lineWidth = 1.4; ctx.stroke();
      ctx.restore();
    }
    if (cell.hasKey && !state.takenKeys.has(k)) {
      const glow = ctx.createRadialGradient(c.x, c.y, 2, c.x, c.y, s * 0.95);
      glow.addColorStop(0, 'rgba(255,201,60,.5)'); glow.addColorStop(1, 'rgba(255,201,60,0)');
      ctx.fillStyle = glow;
      ctx.beginPath(); ctx.arc(c.x, c.y, s * 0.95, 0, Math.PI * 2); ctx.fill();
      drawKey(ctx, c.x, c.y, s * 0.62);
    }
    if (cell.gate >= 0 && !state.openedGates.has(cell.gate)) {
      // Wax door: brown planks, a big gold keyhole, and a GATE label —
      // reads as a locked door, never as a stray numeral.
      const sy = lay.sizeY;
      hexPath(ctx, lay, cell.q, cell.r, 0.92);
      const door = ctx.createLinearGradient(c.x, c.y - sy, c.x, c.y + sy);
      door.addColorStop(0, '#a86a1e'); door.addColorStop(1, '#6e4510');
      ctx.fillStyle = door; ctx.fill();
      ctx.strokeStyle = '#3f2703'; ctx.lineWidth = 3; ctx.stroke();
      ctx.save();
      hexPath(ctx, lay, cell.q, cell.r, 0.92); ctx.clip();
      ctx.strokeStyle = 'rgba(63,39,3,.85)';
      ctx.lineWidth = Math.max(2.5, s * 0.1); ctx.lineCap = 'round';
      for (const dx of [-0.46, -0.16, 0.16, 0.46]) {
        ctx.beginPath();
        ctx.moveTo(c.x + dx * s, c.y - sy * 0.95);
        ctx.lineTo(c.x + dx * s, c.y + sy * 0.95);
        ctx.stroke();
      }
      ctx.strokeStyle = 'rgba(255,214,106,.5)';
      ctx.lineWidth = Math.max(2, s * 0.07);
      for (const dy of [-0.52, 0.52]) {
        ctx.beginPath();
        ctx.moveTo(c.x - s * 0.8, c.y + dy * sy);
        ctx.lineTo(c.x + s * 0.8, c.y + dy * sy);
        ctx.stroke();
      }
      ctx.restore();
      // Gold keyhole plate.
      ctx.fillStyle = '#ffd76a';
      ctx.strokeStyle = '#7a4a00'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(c.x, c.y - sy * 0.16, s * 0.34, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#3f2703';
      ctx.beginPath(); ctx.arc(c.x, c.y - sy * 0.22, s * 0.13, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath();
      ctx.moveTo(c.x - s * 0.09, c.y - sy * 0.16);
      ctx.lineTo(c.x + s * 0.09, c.y - sy * 0.16);
      ctx.lineTo(c.x + s * 0.15, c.y + sy * 0.08);
      ctx.lineTo(c.x - s * 0.15, c.y + sy * 0.08);
      ctx.closePath(); ctx.fill();
      ctx.font = `bold ${Math.max(9, Math.round(s * 0.42))}px Georgia, serif`;
      ctx.fillStyle = '#ffe9b0'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText('GATE', c.x, c.y + sy * 0.42);
    }
  }

  // hive gate (exit)
  {
    const c = center(lay, comb.exit.q, comb.exit.r);
    const s = lay.size;
    const glow = ctx.createRadialGradient(c.x, c.y, 4, c.x, c.y, s * 2.1);
    glow.addColorStop(0, 'rgba(255,201,60,.65)'); glow.addColorStop(1, 'rgba(255,201,60,0)');
    ctx.fillStyle = glow;
    ctx.beginPath(); ctx.arc(c.x, c.y, s * 2.1, 0, Math.PI * 2); ctx.fill();
    hexPath(ctx, lay, comb.exit.q, comb.exit.r, 0.88);
    const g = ctx.createLinearGradient(c.x, c.y - s, c.x, c.y + s);
    g.addColorStop(0, '#ffd76a'); g.addColorStop(1, '#f59e0b');
    ctx.fillStyle = g; ctx.fill();
    ctx.strokeStyle = '#7a4a00'; ctx.lineWidth = 3; ctx.stroke();
    // hive dome stripes
    ctx.save();
    hexPath(ctx, lay, comb.exit.q, comb.exit.r, 0.88); ctx.clip();
    ctx.strokeStyle = 'rgba(122,74,0,.75)'; ctx.lineWidth = Math.max(2.5, s * 0.12);
    for (const dy of [-0.45, -0.05, 0.35]) {
      ctx.beginPath();
      ctx.moveTo(c.x - s, c.y + dy * s);
      ctx.quadraticCurveTo(c.x, c.y + (dy + 0.28) * s, c.x + s, c.y + dy * s);
      ctx.stroke();
    }
    ctx.fillStyle = '#4a2c00';
    ctx.beginPath(); ctx.ellipse(c.x, c.y + s * 0.34, s * 0.3, s * 0.38, 0, Math.PI, 0); ctx.fill();
    ctx.restore();
  }

  // walls on top, thick wax
  ctx.lineCap = 'round';
  for (const cell of comb.cells.values()) {
    for (let d = 0; d < 6; d++) {
      if (!cell.walls[d]) continue;
      const [i, j] = EDGES[d];
      const a = corner(lay, cell.q, cell.r, i);
      const b = corner(lay, cell.q, cell.r, j);
      ctx.strokeStyle = '#8a5a12';
      ctx.lineWidth = Math.max(4.5, lay.size * 0.24);
      ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke();
      ctx.strokeStyle = '#e8a91c';
      ctx.lineWidth = Math.max(2.4, lay.size * 0.13);
      ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke();
    }
  }

  // labels
  {
    const sc = center(lay, comb.start.q, comb.start.r);
    pill(ctx, sc.x, Math.min(height - 13, sc.y + lay.sizeY * 1.24), 'START', '#0d4a3e');
    const ec = center(lay, comb.exit.q, comb.exit.r);
    pill(ctx, Math.min(width - 72, ec.x), Math.max(13, ec.y - lay.sizeY * 1.24), 'EXIT · HIVE GATE', '#7a4a00', '#ffe9b0');
  }

  // wasps then bee
  for (const wasp of state.wasps) {
    const p = state.waspPos(wasp);
    drawWasp(ctx, p.x, p.y, lay.size * 0.6, t);
  }
  const bp = state.beePos();
  drawBee(ctx, bp.x, bp.y, lay.size * 0.72, t, state.facing);
}

export function drawChart(ctx, state) {
  const { comb } = state;
  const width = ctx.canvas.width;
  const height = ctx.canvas.height;
  const lay = layout(comb, width, height, 14);
  ctx.fillStyle = '#f3e2b8';
  ctx.fillRect(0, 0, width, height);
  ctx.strokeStyle = 'rgba(160,120,60,.28)';
  ctx.lineWidth = 1;
  for (let y = 18; y < height; y += 22) {
    ctx.beginPath();
    for (let x = 0; x <= width; x += 16) {
      const yy = y + Math.sin(x / 46 + y) * 2.2;
      if (x === 0) ctx.moveTo(x, yy); else ctx.lineTo(x, yy);
    }
    ctx.stroke();
  }
  for (const cell of comb.cells.values()) {
    const k = keyOf(cell.q, cell.r);
    const seen = state.revealed.has(k);
    // Every cell is drawn: uncharted comb stays faint parchment, charted
    // comb inks in cream — so the chart keeps the board's true rectangle
    // shape instead of a slanted blob of only the revealed region.
    hexPath(ctx, lay, cell.q, cell.r, 0.96);
    ctx.fillStyle = !seen ? 'rgba(214,188,130,.34)'
      : cell === comb.exit ? '#f5b921' : '#fff8e6';
    ctx.fill();
    ctx.strokeStyle = seen ? '#38685c' : 'rgba(146,116,64,.5)';
    ctx.lineWidth = seen ? 1.6 : 1;
    ctx.stroke();
    if (!seen) continue;
    if (cell.gate >= 0 && !state.openedGates.has(cell.gate)) {
      const c = center(lay, cell.q, cell.r);
      ctx.fillStyle = '#925a10';
      ctx.beginPath(); ctx.arc(c.x, c.y, Math.max(2.4, lay.size * 0.3), 0, Math.PI * 2); ctx.fill();
    }
    if (cell.hasKey && !state.takenKeys.has(k)) {
      const c = center(lay, cell.q, cell.r);
      ctx.fillStyle = '#d98e00';
      ctx.beginPath(); ctx.arc(c.x, c.y, Math.max(2.2, lay.size * 0.26), 0, Math.PI * 2); ctx.fill();
    }
  }
  // exit sun + label, always charted so the goal reads at a glance
  const ec = center(lay, comb.exit.q, comb.exit.r);
  ctx.fillStyle = '#f59e0b';
  ctx.strokeStyle = '#b96a00'; ctx.lineWidth = 2;
  for (let i = 0; i < 8; i++) {
    const a = (i * Math.PI) / 4;
    ctx.beginPath();
    ctx.moveTo(ec.x + Math.cos(a) * lay.size * 0.55, ec.y + Math.sin(a) * lay.size * 0.55);
    ctx.lineTo(ec.x + Math.cos(a) * lay.size * 0.85, ec.y + Math.sin(a) * lay.size * 0.85);
    ctx.stroke();
  }
  ctx.beginPath(); ctx.arc(ec.x, ec.y, lay.size * 0.42, 0, Math.PI * 2); ctx.fill();
  ctx.font = 'bold 11px Georgia, serif';
  ctx.textAlign = 'right'; ctx.textBaseline = 'middle';
  // Label sits left of the sun on a parchment chip, fully inside the panel
  // and never struck through by the comb lines beneath it.
  const labelX = Math.max(64, ec.x - lay.size * 1.05);
  const labelY = Math.max(10, ec.y - lay.sizeY * 0.55);
  const labelW = ctx.measureText('HIVE GATE').width + 10;
  ctx.fillStyle = 'rgba(243,226,184,.94)';
  ctx.strokeStyle = 'rgba(146,90,16,.65)'; ctx.lineWidth = 1;
  ctx.beginPath(); ctx.roundRect(labelX - labelW, labelY - 8, labelW, 16, 8);
  ctx.fill(); ctx.stroke();
  ctx.fillStyle = '#7a4a00';
  ctx.fillText('HIVE GATE', labelX - 5, labelY + 0.5);
  // start + bee
  const sc = center(lay, comb.start.q, comb.start.r);
  ctx.fillStyle = '#38685c';
  ctx.beginPath(); ctx.arc(sc.x, sc.y, Math.max(2.6, lay.size * 0.3), 0, Math.PI * 2); ctx.fill();
  const bc = center(lay, state.bee.q, state.bee.r);
  ctx.fillStyle = '#e85d04';
  ctx.strokeStyle = '#fff8e6'; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.arc(bc.x, bc.y, Math.max(3.4, lay.size * 0.4), 0, Math.PI * 2); ctx.fill(); ctx.stroke();
  // compass
  ctx.fillStyle = '#6b4e1c';
  ctx.font = 'bold 12px Georgia, serif'; ctx.textAlign = 'center';
  ctx.fillText('N', width - 18, height - 30);
  ctx.strokeStyle = '#6b4e1c'; ctx.lineWidth = 1.4;
  ctx.beginPath(); ctx.arc(width - 18, height - 14, 9, 0, Math.PI * 2); ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(width - 18, height - 22); ctx.lineTo(width - 14.5, height - 14);
  ctx.lineTo(width - 18, height - 6); ctx.lineTo(width - 21.5, height - 14);
  ctx.closePath(); ctx.fill();
}
