// HEXBOUND core: offset hex grid (odd-r, so the comb is a true rectangle
// that fills the frame), seeded maze carving, gates/keys placement, and a
// state-space solver that proves every comb can be finished.
// Directions: E, NE, NW, W, SW, SE. Neighbour offsets depend on row parity.
export const DIRS = [
  { name: 'E' }, { name: 'NE' }, { name: 'NW' },
  { name: 'W' }, { name: 'SW' }, { name: 'SE' },
];
const OFFSETS = [
  // even row
  [[1, 0], [0, -1], [-1, -1], [-1, 0], [-1, 1], [0, 1]],
  // odd row
  [[1, 0], [1, -1], [0, -1], [-1, 0], [0, 1], [1, 1]],
];
export const OPP = [3, 4, 5, 0, 1, 2];

// Hex distance between offset cells, via axial conversion.
export function hexDistance(a, b) {
  const aq = a.q - (a.r - (a.r & 1)) / 2;
  const bq = b.q - (b.r - (b.r & 1)) / 2;
  const dq = aq - bq;
  const dr = a.r - b.r;
  return (Math.abs(dq) + Math.abs(dr) + Math.abs(dq + dr)) / 2;
}

export function mulberry32(seed) {
  let a = seed >>> 0;
  return function next() {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export const keyOf = (q, r) => `${q},${r}`;

export class Comb {
  constructor(level) {
    this.level = level;
    this.W = level.w;
    this.H = level.h;
    this.rng = mulberry32(level.seed);
    this.cells = new Map();
    for (let r = 0; r < this.H; r++) {
      for (let q = 0; q < this.W; q++) {
        this.cells.set(keyOf(q, r), {
          q, r,
          walls: [true, true, true, true, true, true],
          gate: -1,        // index into this.gates, or -1
          hasKey: false,
          flower: false,
          nectar: false,
          checkpoint: false,
        });
      }
    }
    this.start = this.cells.get(keyOf(0, this.H - 1));
    this.exit = this.cells.get(keyOf(this.W - 1, 0));
    this.carve();
    this.braid(level.loops);
    this.placeGatesAndKeys(level.gates);
    this.solution = this.solve();
    this.placePickups(level);
    this.solution = this.solve();
    this.parMoves = this.solution ? this.solution.length - 1 : 0;
    this.parSeconds = Math.max(45, Math.round(this.parMoves * 1.7));
  }

  cell(q, r) { return this.cells.get(keyOf(q, r)) || null; }

  neighbour(cell, dir) {
    const [dq, dr] = OFFSETS[cell.r & 1][dir];
    return this.cell(cell.q + dq, cell.r + dr);
  }

  dirTo(from, to) {
    for (let d = 0; d < 6; d++) if (this.neighbour(from, d) === to) return d;
    return -1;
  }

  openNeighbours(cell) {
    const out = [];
    for (let d = 0; d < 6; d++) {
      if (cell.walls[d]) continue;
      const n = this.neighbour(cell, d);
      if (n) out.push({ cell: n, dir: d });
    }
    return out;
  }

  carve() {
    const seen = new Set([keyOf(this.start.q, this.start.r)]);
    const stack = [this.start];
    while (stack.length) {
      const cur = stack[stack.length - 1];
      const options = [];
      for (let d = 0; d < 6; d++) {
        const n = this.neighbour(cur, d);
        if (n && !seen.has(keyOf(n.q, n.r))) options.push({ n, d });
      }
      if (!options.length) { stack.pop(); continue; }
      const { n, d } = options[Math.floor(this.rng() * options.length)];
      cur.walls[d] = false;
      n.walls[OPP[d]] = false;
      seen.add(keyOf(n.q, n.r));
      stack.push(n);
    }
  }

  braid(loops) {
    // Knock extra walls down so the comb has rings to dodge wasps around.
    let done = 0;
    let guard = 0;
    while (done < loops && guard++ < loops * 60) {
      const q = Math.floor(this.rng() * this.W);
      const r = Math.floor(this.rng() * this.H);
      const cell = this.cell(q, r);
      const d = Math.floor(this.rng() * 6);
      const n = this.neighbour(cell, d);
      if (!n || !cell.walls[d]) continue;
      cell.walls[d] = false;
      n.walls[OPP[d]] = false;
      done++;
    }
  }

  // Plain BFS path ignoring gates (used for placement and hints).
  path(from, to, blocked = new Set()) {
    const prev = new Map([[keyOf(from.q, from.r), null]]);
    const queue = [from];
    while (queue.length) {
      const cur = queue.shift();
      if (cur === to) break;
      for (const { cell: n } of this.openNeighbours(cur)) {
        const k = keyOf(n.q, n.r);
        if (prev.has(k) || blocked.has(k)) continue;
        prev.set(k, cur);
        queue.push(n);
      }
    }
    if (!prev.has(keyOf(to.q, to.r))) return null;
    const route = [];
    let cur = to;
    while (cur) { route.unshift(cur); cur = prev.get(keyOf(cur.q, cur.r)); }
    return route;
  }

  distances(from, blocked = new Set()) {
    const dist = new Map([[keyOf(from.q, from.r), 0]]);
    const queue = [from];
    while (queue.length) {
      const cur = queue.shift();
      for (const { cell: n } of this.openNeighbours(cur)) {
        const k = keyOf(n.q, n.r);
        if (dist.has(k) || blocked.has(k)) continue;
        dist.set(k, dist.get(keyOf(cur.q, cur.r)) + 1);
        queue.push(n);
      }
    }
    return dist;
  }

  placeGatesAndKeys(count) {
    this.gates = [];
    const route = this.path(this.start, this.exit);
    const taken = new Set([keyOf(this.start.q, this.start.r), keyOf(this.exit.q, this.exit.r)]);
    let anchor = this.start;
    for (let i = 0; i < count; i++) {
      // Gate sits on the solution route, spread through its later stretches.
      const frac = (i + 1) / (count + 0.35);
      let idx = Math.min(route.length - 2, Math.max(3, Math.floor(route.length * frac)));
      while (idx < route.length - 1 && taken.has(keyOf(route[idx].q, route[idx].r))) idx++;
      const gateCell = route[idx];
      gateCell.gate = i;
      taken.add(keyOf(gateCell.q, gateCell.r));
      // Its key hides in the region reachable before this gate, far from the
      // anchor and preferably in a dead end, so the detour is real.
      const blocked = new Set(this.gates.map((g) => keyOf(g.q, g.r)));
      blocked.add(keyOf(gateCell.q, gateCell.r));
      const dist = this.distances(anchor, blocked);
      let best = null;
      let bestScore = -1;
      for (const cell of this.cells.values()) {
        const k = keyOf(cell.q, cell.r);
        if (taken.has(k) || !dist.has(k)) continue;
        const dead = this.openNeighbours(cell).length === 1 ? 14 : 0;
        const score = dist.get(k) + dead + this.rng() * 6;
        if (score > bestScore) { bestScore = score; best = cell; }
      }
      best.hasKey = true;
      taken.add(keyOf(best.q, best.r));
      this.gates.push({ cell: gateCell, keyCell: best, q: gateCell.q, r: gateCell.r });
      anchor = gateCell;
    }
    this.taken = taken;
  }

  placePickups(level) {
    const free = [...this.cells.values()].filter(
      (c) => !this.taken.has(keyOf(c.q, c.r)),
    );
    const shuffled = free.sort(() => this.rng() - 0.5);
    const deadEnds = shuffled.filter((c) => this.openNeighbours(c).length === 1);
    const rest = shuffled.filter((c) => this.openNeighbours(c).length > 1);
    // Some flowers sit on the solution road itself, so a good run gathers
    // pollen without every bloom demanding a dead-end detour.
    const routeCells = new Set((this.solution || []).map((c) => keyOf(c.q, c.r)));
    const onRoute = shuffled.filter((c) => routeCells.has(keyOf(c.q, c.r)));
    const pool = [...deadEnds, ...rest];
    let i = 0;
    const routeFlowers = Math.min(onRoute.length, Math.ceil(level.flowers * 0.45));
    for (let n = 0; n < routeFlowers; n++) onRoute[n].flower = true;
    const flowerPool = pool.filter((c) => !c.flower);
    for (let n = routeFlowers; n < level.flowers && i < flowerPool.length; n++, i++) {
      flowerPool[i].flower = true;
    }
    i = 0;
    const pool2 = pool.filter((c) => !c.flower);
    for (let n = 0; n < level.nectar && i < pool2.length; n++, i++) pool2[i].nectar = true;
    for (let n = 0; n < level.checkpoints && i < pool2.length; n++, i++) pool2[i].checkpoint = true;
    this.flowerTotal = level.flowers;
    // Wasp roosts: far from the start, spread apart.
    const dist = this.distances(this.start);
    this.waspStarts = [];
    const far = [...this.cells.values()]
      .filter((c) => c !== this.exit && c.gate < 0 && (dist.get(keyOf(c.q, c.r)) || 0) > 8)
      .sort((a, b) => (dist.get(keyOf(b.q, b.r)) || 0) - (dist.get(keyOf(a.q, a.r)) || 0));
    for (const c of far) {
      if (this.waspStarts.length >= level.wasps) break;
      if (this.waspStarts.some((w) => Math.abs(w.q - c.q) + Math.abs(w.r - c.r) < 5)) continue;
      this.waspStarts.push(c);
    }
  }

  // State-space BFS over (cell, keys held, gates opened, keys taken).
  // Returns the shortest winning route of cells, or null if unsolvable.
  solve() {
    const gateCount = this.gates.length;
    const keyIndex = new Map(this.gates.map((g, i) => [keyOf(g.keyCell.q, g.keyCell.r), i]));
    const startState = { cell: this.start, held: 0, opened: 0, takenMask: 0 };
    const id = (s) => `${s.cell.q},${s.cell.r}|${s.held}|${s.opened}|${s.takenMask}`;
    const prev = new Map([[id(startState), null]]);
    const queue = [startState];
    while (queue.length) {
      const s = queue.shift();
      if (s.cell === this.exit && s.opened === (1 << gateCount) - 1) {
        const route = [];
        let cur = s;
        while (cur) { route.unshift(cur.cell); cur = prev.get(id(cur)); }
        return route;
      }
      for (const { cell: n } of this.openNeighbours(s.cell)) {
        let { held, opened, takenMask } = s;
        if (n.gate >= 0 && !(opened & (1 << n.gate))) {
          if (held <= 0) continue;
          held -= 1;
          opened |= 1 << n.gate;
        }
        const ki = keyIndex.get(keyOf(n.q, n.r));
        if (ki !== undefined && !(takenMask & (1 << ki))) {
          takenMask |= 1 << ki;
          held += 1;
        }
        const next = { cell: n, held, opened, takenMask };
        if (prev.has(id(next))) continue;
        prev.set(id(next), s);
        queue.push(next);
      }
    }
    return null;
  }
}

export const LEVELS = [
  { name: 'Comb I · First Honey', w: 13, h: 8, seed: 1052, gates: 1, wasps: 0, flowers: 6, nectar: 2, checkpoints: 1, loops: 5 },
  { name: 'Comb II · Wax Hollow', w: 15, h: 9, seed: 2201, gates: 1, wasps: 1, flowers: 8, nectar: 2, checkpoints: 2, loops: 7 },
  { name: 'Comb III · The Amber Court', w: 17, h: 10, seed: 3458, gates: 2, wasps: 2, flowers: 10, nectar: 3, checkpoints: 2, loops: 9 },
  { name: 'Comb IV · Wasp Reach', w: 19, h: 11, seed: 4150, gates: 2, wasps: 3, flowers: 12, nectar: 3, checkpoints: 2, loops: 11 },
  { name: 'Comb V · The Deep Hive', w: 21, h: 12, seed: 5081, gates: 3, wasps: 4, flowers: 14, nectar: 4, checkpoints: 3, loops: 14 },
];
