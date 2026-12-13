// HEXBOUND — Keeper of the Honey Maze: game state, input, wasps, HUD.
import { Comb, LEVELS, keyOf, mulberry32, hexDistance } from './hex.js';
import { drawBoard, drawChart, center } from './render.js';
import { sfx, setMuted, isMuted } from './audio.js';

const board = document.getElementById('board');
const chart = document.getElementById('chart');
const bctx = board.getContext('2d');
const cctx = chart.getContext('2d');
const $ = (id) => document.getElementById(id);

const fmtTime = (s) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
const hexDist = hexDistance;

class Game {
  constructor() {
    this.levelIdx = 0;
    this.staged = false;
    this.loadLevel(0);
    this.bindInput();
    this.last = performance.now();
    requestAnimationFrame((t) => this.frame(t));
  }

  loadLevel(idx) {
    this.levelIdx = ((idx % LEVELS.length) + LEVELS.length) % LEVELS.length;
    const level = LEVELS[this.levelIdx];
    this.comb = new Comb(level);
    this.width = board.width;
    this.height = board.height;
    this.bee = this.comb.start;
    this.beeFrom = this.comb.start;
    this.animT = 1;
    this.facing = 1;
    this.respawn = this.comb.start;
    this.moves = 0;
    this.seconds = 0;
    this.score = 0;
    this.nectar = 100;
    this.keysHeld = 0;
    this.openedGates = new Set();
    this.takenKeys = new Set();
    this.takenFlowers = new Set();
    this.takenNectar = new Set();
    this.litCheckpoints = new Set();
    this.revealed = new Set();
    this.visited = new Set();
    this.hintPath = null;
    this.hintUntil = 0;
    this.paused = false;
    this.cleared = false;
    this.started = false;
    this.queue = [];
    this.queueTimer = 0;
    this.waspTimer = 0;
    this.rng = mulberry32(level.seed * 7 + 13);
    this.wasps = this.comb.waspStarts.map((cell) => ({ cell, from: cell, t: 1 }));
    this.reveal(this.bee);
    this.visited.add(keyOf(this.bee.q, this.bee.r));
    $('overlay').classList.add('hidden');
    this.message('Follow the scent of honey, keeper.');
    this.syncHud();
  }

  reveal(cell) {
    for (const c of this.comb.cells.values()) {
      if (hexDist(c, cell) <= 2) this.revealed.add(keyOf(c.q, c.r));
    }
  }

  chartPct() {
    return Math.round((this.revealed.size / this.comb.cells.size) * 100);
  }

  message(text) { $('message').textContent = text; }

  objectiveText() {
    const gates = this.comb.gates.length;
    const left = gates - this.openedGates.size;
    if (this.cleared) return 'The way is open — the hive is yours.';
    if (left === 0) return 'Every wax gate is open · reach the Hive Gate';
    if (this.keysHeld > 0) return `Honey key in hand · open the wax gate · reach the Hive Gate`;
    return `Find ${left} honey key${left > 1 ? 's' : ''} · open the wax gate${left > 1 ? 's' : ''} · reach the Hive Gate`;
  }

  syncHud() {
    const level = LEVELS[this.levelIdx];
    $('level-name').textContent = level.name;
    $('objective').textContent = this.objectiveText();
    $('hud-time').textContent = fmtTime(this.seconds);
    $('hud-moves').textContent = this.moves;
    $('hud-score').textContent = this.score;
    $('par').textContent = `par ${this.comb.parMoves} moves · ${fmtTime(this.comb.parSeconds)}`;
    $('nectar-fill').style.width = `${Math.max(0, Math.min(100, this.nectar))}%`;
    const hidden = this.comb.gates.length - this.takenKeys.size;
    $('run-keys').innerHTML =
      `Honey keys <b>${this.keysHeld} held · ${hidden} still hidden</b>`;
    $('run-flowers').innerHTML =
      `Pollen flowers <b>${this.takenFlowers.size} / ${this.comb.flowerTotal} (+100 each)</b>`;
    $('run-checks').innerHTML =
      `Flower checkpoints <b>${this.litCheckpoints.size} / ${level.checkpoints} (respawn points)</b>`;
    // Score breakdown, so the HUD total always adds up in plain sight:
    // keys +150, gates +200, flowers +100, nectar +40, checkpoints +50,
    // and whatever remains is the clear bonus once the comb is cleared.
    const parts = [
      ['Keys', this.takenKeys.size * 150],
      ['Gates', this.openedGates.size * 200],
      ['Flowers', this.takenFlowers.size * 100],
      ['Nectar', this.takenNectar.size * 40],
      ['Checkpoints', this.litCheckpoints.size * 50],
    ].filter(([, v]) => v > 0);
    const counted = parts.reduce((sum, [, v]) => sum + v, 0);
    if (this.score > counted) parts.push(['Clear bonus', this.score - counted]);
    $('run-score').innerHTML = parts.length
      ? `Score <b>${this.score}</b> = ` + parts.map(([n, v]) => `${n} +${v}`).join(' · ')
      : 'Score <b>0</b> · keys +150 · gates +200 · flowers +100';
    $('chart-pct').textContent = `${this.chartPct()}% charted`;
  }

  beePos() {
    if (!this.layout) return { x: 0, y: 0 };
    const a = center(this.layout, this.beeFrom.q, this.beeFrom.r);
    const b = center(this.layout, this.bee.q, this.bee.r);
    const t = Math.min(1, this.animT);
    const e = 1 - (1 - t) * (1 - t);
    return { x: a.x + (b.x - a.x) * e, y: a.y + (b.y - a.y) * e };
  }

  waspPos(wasp) {
    if (!this.layout) return { x: 0, y: 0 };
    const a = center(this.layout, wasp.from.q, wasp.from.r);
    const b = center(this.layout, wasp.cell.q, wasp.cell.r);
    const t = Math.min(1, wasp.t);
    return { x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t };
  }

  tryMove(dir, instant = false) {
    if (this.cleared || this.paused) return false;
    const from = this.bee;
    if (from.walls[dir]) {
      if (!instant) { sfx.bump(); this.message('Wax wall. The comb has no door there.'); }
      return false;
    }
    const target = this.comb.neighbour(from, dir);
    if (!target) return false;
    if (target.gate >= 0 && !this.openedGates.has(target.gate) && this.keysHeld <= 0) {
      if (!instant) { sfx.bump(); this.message('A sealed wax gate. It wants a honey key.'); }
      return false;
    }
    this.applyStep(target, dir, instant);
    return true;
  }

  applyStep(target, dir, instant = false) {
    this.beeFrom = this.bee;
    this.bee = target;
    this.animT = instant ? 1 : 0;
    if (dir !== undefined) this.facing = [0, 1, 5].includes(dir) ? 1 : -1;
    this.moves += 1;
    this.started = true;
    this.nectar = Math.max(0, this.nectar - 0.22);
    this.visited.add(keyOf(target.q, target.r));
    this.reveal(target);
    const k = keyOf(target.q, target.r);

    if (target.gate >= 0 && !this.openedGates.has(target.gate)) {
      this.keysHeld -= 1;
      this.openedGates.add(target.gate);
      this.score += 200;
      if (!instant) sfx.gate();
      this.message(this.openedGates.size >= this.comb.gates.length
        ? 'The wax gate swings open — Hive Gate ahead!'
        : 'The wax gate swings open. Deeper honey waits.');
    }
    if (target.hasKey && !this.takenKeys.has(k)) {
      this.takenKeys.add(k);
      this.keysHeld += 1;
      this.score += 150;
      if (!instant) sfx.key();
      this.message('Honey key! A wax gate will open for you.');
    }
    if (target.flower && !this.takenFlowers.has(k)) {
      this.takenFlowers.add(k);
      this.score += 100;
      if (!instant) sfx.flower();
    }
    if (target.nectar && !this.takenNectar.has(k)) {
      this.takenNectar.add(k);
      this.nectar = Math.min(100, this.nectar + 32);
      this.score += 40;
      if (!instant) sfx.nectar();
      this.message('Nectar flask — wings feel lighter.');
    }
    if (target.checkpoint && !this.litCheckpoints.has(k)) {
      this.litCheckpoints.add(k);
      this.respawn = target;
      this.score += 50;
      if (!instant) sfx.checkpoint();
      this.message('Checkpoint flower lit. Wasps cannot send you past here.');
    }
    if (!instant) sfx.step();

    if (target === this.comb.exit && this.openedGates.size >= this.comb.gates.length) {
      this.clearLevel();
    } else if (target === this.comb.exit) {
      if (!instant) sfx.bump();
      this.message('The Hive Gate is sealed with wax — open every wax gate first.');
    }
    else if (!instant) this.checkSting();
    this.syncHud();
  }

  checkSting() {
    if (this.wasps.some((w) => w.cell === this.bee)) this.sting();
  }

  sting() {
    sfx.sting();
    this.beeFrom = this.bee;
    this.bee = this.respawn;
    this.animT = 0;
    this.nectar = Math.max(0, this.nectar - 15);
    this.moves += 5;
    this.queue = [];
    this.message('Stung! You flutter back to your last lit flower. (+5 moves)');
    this.syncHud();
  }

  clearLevel() {
    this.cleared = true;
    const moveBonus = Math.max(0, this.comb.parMoves - this.moves) * 10;
    const timeBonus = Math.max(0, Math.round(this.comb.parSeconds - this.seconds)) * 5;
    const flowerBonus = this.takenFlowers.size === this.comb.flowerTotal ? 300 : 0;
    this.score += 500 + moveBonus + timeBonus + flowerBonus;
    sfx.win();
    const stars = 1 + (this.moves <= this.comb.parMoves * 1.25 ? 1 : 0) +
      (this.takenFlowers.size >= this.comb.flowerTotal * 0.6 ? 1 : 0);
    $('overlay-title').textContent = 'THE HIVE GATE OPENS';
    $('overlay-line').textContent = `${LEVELS[this.levelIdx].name} — cleared`;
    $('overlay-stats').textContent =
      `Time ${fmtTime(this.seconds)} · Moves ${this.moves} · Flowers ${this.takenFlowers.size}/${this.comb.flowerTotal}`;
    $('overlay-score').textContent = `Score ${this.score}`;
    $('overlay-stars').innerHTML =
      '★'.repeat(stars) + '<span class="dim">' + '★'.repeat(3 - stars) + '</span>';
    $('overlay').classList.remove('hidden');
    this.message('The Hive Gate opens. Sweet work, keeper.');
    this.syncHud();
  }

  hint() {
    if (this.cleared) return;
    if (this.nectar < 8) { this.message('Not enough nectar for a scent trail.'); return; }
    const blocked = new Set();
    for (const g of this.comb.gates) {
      if (!this.openedGates.has(g.cell.gate) && this.keysHeld <= 0) {
        blocked.add(keyOf(g.cell.q, g.cell.r));
      }
    }
    let target = this.comb.exit;
    if (blocked.size) {
      const nextGate = this.comb.gates.find((g) => !this.openedGates.has(g.cell.gate));
      if (nextGate && !this.takenKeys.has(keyOf(nextGate.keyCell.q, nextGate.keyCell.r))) {
        target = nextGate.keyCell;
      }
    }
    const route = this.comb.path(this.bee, target, blocked);
    if (!route) { this.message('The scent is muddled here.'); return; }
    this.nectar -= 8;
    this.hintPath = route;
    this.hintUntil = performance.now() + 4200;
    sfx.hint();
    this.message(target === this.comb.exit
      ? 'Scent trail to the Hive Gate.'
      : 'Scent trail to the nearest honey key.');
    this.syncHud();
  }

  walkTo(cell) {
    if (this.cleared || this.paused || cell === this.bee) return;
    const blocked = new Set();
    for (const g of this.comb.gates) {
      if (!this.openedGates.has(g.cell.gate) && this.keysHeld <= 0) {
        blocked.add(keyOf(g.cell.q, g.cell.r));
      }
    }
    const route = this.comb.path(this.bee, cell, blocked);
    if (!route) { this.message('No open path there yet — a wax gate bars the way.'); return; }
    this.queue = route.slice(1);
    this.queueTimer = 0;
  }

  tickWasps() {
    for (const wasp of this.wasps) {
      const options = this.comb.openNeighbours(wasp.cell)
        .map(({ cell }) => cell)
        .filter((c) => c !== this.comb.exit &&
          (c.gate < 0 || this.openedGates.has(c.gate)));
      if (!options.length) continue;
      // Wasps drift toward the bee when close, wander otherwise.
      options.sort((a, b) => hexDist(a, this.bee) - hexDist(b, this.bee));
      const pick = hexDist(wasp.cell, this.bee) <= 4 && this.rng() < 0.72
        ? options[0]
        : options[Math.floor(this.rng() * options.length)];
      wasp.from = wasp.cell;
      wasp.cell = pick;
      wasp.t = 0;
    }
    this.checkSting();
  }

  frame(now) {
    const dt = Math.min(0.05, (now - this.last) / 1000);
    this.last = now;
    if (!this.staged && this.started && !this.paused && !this.cleared) {
      this.seconds += dt;
      $('hud-time').textContent = fmtTime(this.seconds);
    }
    this.animT = Math.min(1, this.animT + dt * 7);
    for (const w of this.wasps) w.t = Math.min(1, w.t + dt * 2.4);
    if (this.queue.length && !this.paused && !this.cleared) {
      this.queueTimer -= dt;
      if (this.queueTimer <= 0) {
        const next = this.queue.shift();
        const dir = this.comb.dirTo(this.bee, next);
        if (dir >= 0) this.tryMove(dir);
        this.queueTimer = 0.11;
      }
    }
    if (!this.staged && this.started && !this.paused && !this.cleared && this.wasps.length) {
      this.waspTimer += dt;
      if (this.waspTimer >= 0.85) { this.waspTimer = 0; this.tickWasps(); }
    }
    if (this.hintPath && now > this.hintUntil) this.hintPath = null;
    drawBoard(bctx, this, now / 1000);
    drawChart(cctx, this);
    requestAnimationFrame((t) => this.frame(t));
  }

  bindInput() {
    // Two keyboard rows mirror the six hex directions:
    // Q=NW  W=NE  E=E   /   A=W  S=SW  D=SE.
    const keyDirs = {
      KeyQ: 2, KeyW: 1, KeyE: 0, KeyA: 3, KeyS: 4, KeyD: 5,
      ArrowRight: 0, ArrowUp: 1, ArrowLeft: 3, ArrowDown: 4,
    };
    window.addEventListener('keydown', (e) => {
      if (e.code === 'Space') {
        e.preventDefault();
        this.paused = !this.paused;
        this.message(this.paused ? 'Paused. The comb holds its breath.' : 'Wings up — go.');
        return;
      }
      if (e.code === 'KeyH') { this.hint(); return; }
      if (e.code === 'KeyR') { this.loadLevel(this.levelIdx); return; }
      if (e.code === 'KeyM') {
        setMuted(!isMuted());
        this.message(isMuted() ? 'Muted.' : 'Sound on.');
        return;
      }
      if (e.code === 'KeyN') { this.loadLevel(this.levelIdx + 1); return; }
      const dir = keyDirs[e.code];
      if (dir !== undefined) {
        e.preventDefault();
        this.queue = [];
        this.tryMove(dir);
      }
    });
    board.addEventListener('click', (e) => {
      if (!this.layout) return;
      const rect = board.getBoundingClientRect();
      const x = (e.clientX - rect.left) * (board.width / rect.width);
      const y = (e.clientY - rect.top) * (board.height / rect.height);
      let best = null; let bestD = Infinity;
      for (const cell of this.comb.cells.values()) {
        const c = center(this.layout, cell.q, cell.r);
        const d = (c.x - x) ** 2 + (c.y - y) ** 2;
        if (d < bestD) { bestD = d; best = cell; }
      }
      if (best && bestD < (this.layout.size * 1.15) ** 2) this.walkTo(best);
    });
    $('btn-hint').addEventListener('click', () => this.hint());
    $('btn-restart').addEventListener('click', () => this.loadLevel(this.levelIdx));
    $('btn-next').addEventListener('click', () => this.loadLevel(this.levelIdx + 1));
  }

  // Walk the proven solution instantly; used only for staged screenshots so
  // every HUD number comes from real applied steps.
  walkSolution(steps) {
    const route = this.comb.solution;
    const n = Math.min(steps, route.length - 1);
    for (let i = 1; i <= n; i++) {
      // Clock for the step about to land, so a clear on the final step
      // stamps the overlay with the same time the HUD ends on.
      this.seconds = Math.round((this.moves + 1) * 1.85);
      const dir = this.comb.dirTo(this.bee, route[i]);
      if (dir < 0 || !this.tryMove(dir, true)) break;
    }
    this.seconds = Math.round(this.moves * 1.85);
    this.syncHud();
  }
}

const game = new Game();
window.__hexbound = game;

// Staged screenshot states (?shot=cover|gate|wasp|clear): real simulated
// walks along the proven solution, frozen timers, consistent HUD.
const shot = new URLSearchParams(location.search).get('shot');
if (shot) {
  game.staged = true;
  if (shot === 'cover') {
    game.loadLevel(2);
    game.walkSolution(46);
    game.hint();
    game.hintUntil = Infinity;
  } else if (shot === 'gate') {
    game.loadLevel(1);
    const gate = game.comb.gates[0].cell;
    const route = game.comb.solution;
    const gateIdx = route.indexOf(gate);
    game.walkSolution(Math.max(1, gateIdx - 2));
    game.message(game.keysHeld > 0
      ? 'Honey key in hand — the wax gate is just ahead.'
      : 'A sealed wax gate. It wants a honey key.');
  } else if (shot === 'wasp') {
    game.loadLevel(3);
    game.walkSolution(52);
    // Roost the wasps where the camera can judge them: near the bee's road.
    const near = [...game.comb.cells.values()]
      .filter((c) => hexDist(c, game.bee) >= 3 && hexDist(c, game.bee) <= 6 && c.gate < 0)
      .sort((a, b) => hexDist(a, game.bee) - hexDist(b, game.bee));
    game.wasps.forEach((w, i) => {
      const spot = near[i * 7] || w.cell;
      w.cell = spot; w.from = spot; w.t = 1;
    });
    game.message('A wasp patrols this corridor — time your crossing!');
  } else if (shot === 'clear') {
    game.loadLevel(2);
    game.walkSolution(9999);
  }
  game.syncHud();
}
