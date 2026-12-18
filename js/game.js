// game.js: the Game class: one board = pieces, gravity, lock delay, T-spins, scoring, garbage and drawing. Two instances make 2-player mode.
// Needs: constants.js, util.js, sound.js
class Game {
  constructor(id, parent) {
    this.id = id;
    this.opp = null;
    this.wrap = el('div', 'player');
    const bw = el('div', 'boardwrap');
    this.boardEl = el('div', 'board');
    this.cells = Array.from({ length: COLS * ROWS }, () => this.boardEl.appendChild(el('div', 'cell')));
    this.toast = el('div', 'toast');
    this.meter = el('div', 'meter');
    // cosmetic effects (they never use the game's seeded random, so they cannot change how a game plays out)
    this.fx = el('div', 'fx');          // spark particles
    this.flash = el('div', 'flash');    // white flash on big clears
    this.big = el('div', 'big');        // "TETRIS!" banner
    this.comboEl = el('div', 'combo');  // growing combo counter
    bw.appendChild(this.boardEl); bw.appendChild(this.flash); bw.appendChild(this.fx); bw.appendChild(this.toast);
    bw.appendChild(this.big); bw.appendChild(this.comboEl); bw.appendChild(this.meter);

    const side = el('div', 'side');
    this.tag = el('div', 'tag');
    side.appendChild(this.tag);
    this.v = {};
    this.labels = {};
    for (const [key, label] of [['score', 'Score'], ['lines', 'Lines'], ['level', 'Level'], ['time', 'Time']]) {
      const s = el('div', 'stat');
      this.labels[key] = el('span', '', label);
      this.v[key] = el('b', '', '0');
      s.appendChild(this.labels[key]); s.appendChild(this.v[key]);
      side.appendChild(s);
    }
    const group = (label, box) => {
      const d = el('div', 'grp');
      d.appendChild(el('div', 'stat', label)); d.appendChild(box);
      return d;
    };
    this.nextEl = el('div', 'nextlist');   // up to 5 upcoming pieces, each in its own small box
    this.nextMinis = Array.from({ length: QUEUE_LEN }, () => this.nextEl.appendChild(el('div', 'mini mini2')));
    this.nextMiniCells = this.nextMinis.map((m) => Array.from({ length: 8 }, () => m.appendChild(el('div', 'cell'))));
    this.nextCells = [].concat(...this.nextMiniCells);
    this.bagEl = el('div', 'bagview');      // 7-bag viewer: which pieces are still to come in this bag
    this.bagChips = KINDS.map((k) => this.bagEl.appendChild(el('span', 'bagchip', k)));
    this.holdEl = el('div', 'mini');
    this.holdCells = Array.from({ length: 16 }, () => this.holdEl.appendChild(el('div', 'cell')));
    side.appendChild(group('Next', this.nextEl));
    this.bagGroup = group('Bag', this.bagEl);
    side.appendChild(this.bagGroup);
    side.appendChild(group('Hold', this.holdEl));

    this.wrap.appendChild(bw); this.wrap.appendChild(side);
    parent.appendChild(this.wrap);
    this.opts = {};
    this.reset();
  }

  // options for the next reset(): { seed, startLevel, hideGhost, hideNext, zen, survival, preset (a puzzle) }
  configure(opts) { this.opts = opts || {}; }

  reset() {
    const o = this.opts;
    this.seed = o.seed != null ? o.seed >>> 0 : newSeed();
    this.rng = mulberry32(this.seed);   // every random choice in this game comes from here
    this.vs = o.vs || { messy: 0, combo: true, attack: 100 };   // versus options (versus.js)
    this.mods = { mult: 1, tspin: 1 };                       // Roguelike boosts (rogue.js); 1 = no effect
    this.incoming = o.incoming != null ? o.incoming : 1;       // handicap: 0.5 = receives half the garbage
    const rl = o.rules || {};   // custom rules: { startLevel, gravity (multiplier), hold (on/off), lockMs }
    this.startLevel = rl.startLevel || o.startLevel || 1;
    this.gravity = rl.gravity || 1;
    this.lockMs = rl.lockMs || LOCK_MS;
    this.fxMode = o.fxMode || 'none'; this.modeT = 0;   // 'invisible' | 'flip' | 'rise' | 'fast' (Blitz switches between them)
    this.blitz = !!o.blitz; this.phaseT = 0; this.riseT2 = 0; this.flipOn = false;
    this.cheese = o.cheese || 0;                         // cheese race: this many garbage rows to dig through
    this.drillName = o.drillName || '';
    this.drillHints = o.drillHints || null;   // trainer drills: exact answers for the first pieces
    this.startRows = o.startRows || null; this.first = o.firstPieces ? [...o.firstPieces] : null;   // trainer drills
    this.hideGhost = !!o.hideGhost; this.hideNext = !!o.hideNext;
    this.zen = !!o.zen; this.survival = !!o.survival;
    this.preset = o.preset || null;
    this.trainer = o.trainer ? { matches: 0, total: 0, streak: 0, best: 0 } : null;   // ghost trainer: score against the computer's moves
    this.hint = null;
    this.seq = this.preset ? [...this.preset.pieces] : null;   // puzzles: a fixed piece list
    this.noHold = !!this.preset || rl.hold === false;
    this.riseTimer = 0; this.riseEvery = RISE_START_MS;
    this.grid = Array.from({ length: ROWS }, () => Array(COLS).fill(null));
    this.bag = []; this.stream = []; this.queue = []; this.spawned = 0;
    this.held = null; this.canHold = true;
    this.score = 0; this.lines = 0; this.level = this.startLevel;
    this.combo = -1; this.b2b = false;
    this.over = false; this.time = 0;
    this.moves = 0;
    this.pieces = 0; this.tspins = 0; this.tetrises = 0; this.maxCombo = 0; this.b2bs = 0; this.perfects = 0;
    this.clearing = null; this.pending = 0;
    this.lastRotate = false;
    this.piece = null;
    if (this.preset) {   // puzzle: start from the prepared rows (bottom-first)
      this.preset.rows.forEach((row, i) => {
        this.grid[ROWS - 1 - i] = Array.from(row, (ch) => (ch === 'X' ? 'G' : null));
      });
    }
    for (let i = 0; i < this.cheese; i++) {   // cheese: grey rows, each with its own hole
      const hole = Math.floor(this.rng() * COLS);
      this.grid[ROWS - 1 - i] = Array.from({ length: COLS }, (_, c) => (c === hole ? null : 'G'));
    }
    if (this.startRows) this.startRows.forEach((row, i) => { this.grid[ROWS - 1 - i] = Array.from(row, (ch) => (ch === 'X' ? 'G' : null)); });
    this.fillQueue();
    this.spawn();
    this.boardEl.classList.remove('dead', 'flipped');
    if (this.fx) { while (this.fx.firstChild) this.fx.removeChild(this.fx.firstChild); this.comboEl.classList.remove('on'); }
  }

  // ---------- pieces ----------
  nextKind() {   // 7-bag: every piece appears once per bag
    if (this.seq) return this.seq.length ? this.seq.shift() : null;   // puzzle: the fixed list, then nothing
    if (this.first && this.first.length) return this.first.shift();   // a drill's own opening pieces
    if (!this.bag.length) {
      this.bag = [...KINDS];
      for (let i = this.bag.length - 1; i > 0; i--) {
        const j = Math.floor(this.rng() * (i + 1));
        [this.bag[i], this.bag[j]] = [this.bag[j], this.bag[i]];
      }
    }
    const k = this.bag.pop();
    this.stream.push(k);
    return k;
  }
  fillQueue() {   // always keep 5 pieces drawn ahead, whatever the "Next" setting shows (so the display never changes a game)
    while (this.queue.length < QUEUE_LEN) {
      const k = this.nextKind();
      if (k == null) break;
      this.queue.push(k);
    }
  }
  garbageLeft() { return this.grid.filter((r) => r.includes('G')).length; }
  get upcoming() { return this.queue.length ? this.queue[0] : null; }
  bagLeft() {   // kinds still to come in the bag the next piece belongs to
    const s = this.spawned, start = s - (s % 7);
    const seen = this.stream.slice(start, s);
    return KINDS.filter((k) => !seen.includes(k));
  }
  spawnFrom(kind) {
    this.piece = { kind, cells: SHAPES[kind], x: 3, y: 0 };
    this.lockTimer = 0; this.lockResets = 0; this.fallTimer = 0; this.lastRotate = false;
    if (this.trainer) this.computeHint();
    if (!this.fits(this.piece.cells, this.piece.x, this.piece.y)) {
      if (this.zen) {   // zen never ends: a full board is simply wiped
        this.grid = Array.from({ length: ROWS }, () => Array(COLS).fill(null));
        this.popup('FRESH START');
      } else this.over = true;
    }
  }
  spawn() {
    if (!this.queue.length) { this.piece = null; return; }   // puzzle: out of pieces
    const kind = this.queue.shift();
    this.spawned++;
    this.fillQueue();
    this.spawnFrom(kind);
  }

  fits(cells, px, py) {
    return cells.every(([x, y]) => {
      const gx = px + x, gy = py + y;
      return gx >= 0 && gx < COLS && gy < ROWS && (gy < 0 || !this.grid[gy][gx]);
    });
  }
  dropDistance() {
    let d = 0;
    while (this.fits(this.piece.cells, this.piece.x, this.piece.y + d + 1)) d++;
    return d;
  }
  interval() {
    if (this.zen) return ZEN_INTERVAL;
    const speed = this.gravity * (this.fxMode === 'fast' ? 2.5 : 1);
    return Math.max(25, Math.max(70, 700 * Math.pow(0.85, this.level - 1)) / speed);
  }

  // ---------- player actions ----------
  act(name) {
    if (this.over || this.clearing || !this.piece) return false;
    let did = false;
    switch (name) {
      case 'left': did = this.move(-1); break;
      case 'right': did = this.move(1); break;
      case 'rotate': did = this.rotate(); break;
      case 'down': return this.softDrop();   // soft drops are not counted as moves
      case 'drop': this.hardDrop(); did = true; break;
      case 'hold': did = this.hold(); break;
      default: return false;
    }
    if (did) this.moves++;   // key presses that did something (puzzle stars use this)
    return did;
  }
  nudgeLock() {   // lock delay: a successful move on the ground buys more time
    if (!this.fits(this.piece.cells, this.piece.x, this.piece.y + 1) && this.lockResets < MAX_RESETS) {
      this.lockTimer = 0; this.lockResets++;
    }
  }
  move(dx) {
    if (!this.fits(this.piece.cells, this.piece.x + dx, this.piece.y)) return false;
    this.piece.x += dx; this.lastRotate = false; this.nudgeLock(); sfx('move');
    return true;
  }
  rotate() {   // 90 degrees clockwise, with wall kicks
    const p = this.piece;
    const turned = p.cells.map(([x, y]) => [3 - y, x]);
    for (const dx of [0, -1, 1, -2, 2]) {
      if (this.fits(turned, p.x + dx, p.y)) {
        p.cells = turned; p.x += dx; this.lastRotate = true; this.nudgeLock(); sfx('rotate');
        return true;
      }
    }
    return false;
  }
  softDrop() {
    if (!this.fits(this.piece.cells, this.piece.x, this.piece.y + 1)) return false;
    this.piece.y++; this.score += 1; this.lastRotate = false; this.fallTimer = 0; this.lockResets = 0;
    return true;
  }
  hardDrop() {
    const d = this.dropDistance();
    this.piece.y += d; this.score += 2 * d;
    if (d > 0) this.lastRotate = false;
    sfx('drop');
    this.lockPiece();
  }
  hold() {
    if (!this.canHold || this.noHold) return false;
    this.canHold = false;
    const kind = this.piece.kind;
    if (this.held) this.spawnFrom(this.held);
    else this.spawn();
    this.held = kind;
    sfx('hold');
    return true;
  }

  // ---------- time ----------
  update(dt) {
    if (this.over) return;
    this.time += dt;
    if (this.survival && !this.clearing) {   // a new grey row pushes up from the bottom, faster and faster
      this.riseTimer += dt;
      if (this.riseTimer >= this.riseEvery) {
        this.riseTimer = 0;
        this.riseEvery = Math.max(RISE_MIN_MS, this.riseEvery - RISE_STEP_MS);
        this.risingRow();
        if (this.over) return;
      }
    }
    if (this.blitz) this.blitzTick(dt);
    if (this.fxMode === 'flip') {   // the board turns upside down every few seconds (display only, the rules do not change)
      const on = Math.floor((this.time - this.modeT) / FLIP_MS) % 2 === 1;
      if (on !== this.flipOn) { this.flipOn = on; this.popup(on ? 'UPSIDE DOWN!' : 'RIGHT WAY UP'); }
    } else this.flipOn = false;
    if (this.clearing) {
      this.clearing.t += dt;
      if (this.clearing.t >= CLEAR_MS) this.finishClear();
      return;
    }
    if (!this.piece) return;
    const grounded = !this.fits(this.piece.cells, this.piece.x, this.piece.y + 1);
    if (grounded) {
      this.fallTimer = 0;
      this.lockTimer += dt;
      if (this.lockTimer >= this.lockMs) this.lockPiece();
    } else {
      this.lockTimer = 0;
      this.fallTimer += dt;
      const iv = this.interval();
      while (this.fallTimer >= iv && this.fits(this.piece.cells, this.piece.x, this.piece.y + 1)) {
        this.fallTimer -= iv; this.piece.y++; this.lastRotate = false; this.lockResets = 0;
      }
    }
  }

  // Blitz: every 30 s a new twist
  blitzTick(dt) {
    this.phaseT += dt;
    if (this.phaseT >= BLITZ_PHASE_MS) {
      this.phaseT -= BLITZ_PHASE_MS;
      const options = ['invisible', 'flip', 'rise', 'fast', 'none'].filter((m) => m !== this.fxMode);
      this.fxMode = options[Math.floor(this.rng() * options.length)];
      this.modeT = this.time; this.riseT2 = 0;
      this.popup({ invisible: 'INVISIBLE!', flip: 'FLIP!', rise: 'RISING ROWS!', fast: 'SPEED UP!', none: 'BREATHER' }[this.fxMode]);
    }
    if (this.fxMode === 'rise' && !this.clearing) {
      this.riseT2 += dt;
      if (this.riseT2 >= 4500) { this.riseT2 = 0; this.risingRow(); }
    }
  }

  // ---------- locking, T-spins and scoring ----------
  tspinCorners() {   // "3-corner rule": 3 of the 4 diagonals around the T's centre are blocked
    const p = this.piece, cs = p.cells;
    const c = cs.find(([x, y]) => cs.filter(([a, b]) => Math.abs(a - x) + Math.abs(b - y) === 1).length === 3);
    if (!c) return 0;
    let n = 0;
    for (const [dx, dy] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
      const gx = p.x + c[0] + dx, gy = p.y + c[1] + dy;
      if (gx < 0 || gx >= COLS || gy >= ROWS || (gy >= 0 && this.grid[gy][gx])) n++;
    }
    return n;
  }

  lockPiece() {
    const p = this.piece;
    const verdict = this.trainer ? this.judge(p) : null;   // must happen before the piece is written onto the board
    const tspin = p.kind === 'T' && this.lastRotate && this.tspinCorners() >= 3;
    p.cells.forEach(([x, y]) => {
      if (p.y + y < 0) return;
      const row = this.grid[p.y + y];
      row[p.x + x] = p.kind;
      (row.t || (row.t = []))[p.x + x] = this.time;   // when it landed (Invisible mode fades it out)
    });
    const rows = [];
    this.grid.forEach((row, i) => { if (row.every(Boolean)) rows.push(i); });
    const n = rows.length;
    this.pieces++;
    if (tspin) this.tspins++;
    if (n === 4) this.tetrises++;

    let pts = tspin ? [400, 800, 1200, 1600][n] : [0, 100, 300, 500, 800][n];
    let label = tspin ? 'T-SPIN' + ['', ' SINGLE', ' DOUBLE', ' TRIPLE'][n] : ['', 'SINGLE', 'DOUBLE', 'TRIPLE', 'TETRIS'][n];
    let attack = tspin ? [0, 2, 4, 6][n] : [0, 0, 1, 2, 4][n];

    if (n > 0) {
      const hard = tspin || n === 4;
      if (hard && this.b2b) { pts = Math.floor(pts * 1.5); attack += 1; label += '\nBACK-TO-BACK'; this.b2bs++; }
      this.b2b = hard;
      this.combo++;
      this.maxCombo = Math.max(this.maxCombo, this.combo);
      if (this.combo >= 1) {
        pts += 50 * this.combo;
        if (this.vs.combo) attack += [0, 1, 1, 2, 2, 3][Math.min(this.combo, 5)];
        label += '\nCOMBO ×' + this.combo;
      }
    } else {
      this.combo = -1;
    }
    if (tspin && this.mods.tspin !== 1) pts *= this.mods.tspin;
    this.score += Math.round(pts * this.level * this.mods.mult);
    if (label) this.popup(label);
    if (verdict) this.popup(verdict);
    if (tspin) sfx('tspin');
    else if (n > 0) sfx('clear' + n);
    else sfx('lock');
    if (tspin || n === 4) restartAnim(this.boardEl, 'shake');
    if (n > 0) this.burst(rows);
    if (n === 4) this.bigText('TETRIS!'); else if (tspin) this.bigText('T-SPIN!');
    this.showCombo();

    // versus: attacks first cancel garbage waiting for you, the rest goes to the opponent
    if (attack > 0 && this.vs.attack !== 100) attack = Math.max(1, Math.floor(attack * this.vs.attack / 100 + 0.5));
    if (attack > 0) {
      const cancel = Math.min(this.pending, attack);
      this.pending -= cancel; attack -= cancel;
      if (attack > 0 && this.opp && !this.opp.over) this.opp.pending += Math.max(1, Math.floor(attack * this.opp.incoming + 0.5));
    }

    this.piece = null;
    if (n > 0) {
      this.clearing = { rows, t: 0 };   // rows flash for a moment, then disappear
    } else {
      if (this.pending > 0) this.addGarbage(Math.min(this.pending, 8));
      this.canHold = true;
      this.spawn();
    }
  }

  finishClear() {
    const set = new Set(this.clearing.rows);
    const n = this.clearing.rows.length;
    const kept = this.grid.filter((_, i) => !set.has(i));
    this.grid = [...Array.from({ length: n }, () => Array(COLS).fill(null)), ...kept];
    this.lines += n;
    const lvl = this.startLevel + Math.floor(this.lines / 10);
    if (!this.zen && lvl > this.level) { this.level = lvl; setTimeout(() => sfx('levelup'), 250); }
    this.clearing = null;
    this.canHold = true;
    if (!this.preset && this.grid.every((r) => r.every((c) => !c))) { this.perfects++; this.bigText('PERFECT CLEAR!'); }
    this.spawn();
  }

  // ---------- cosmetic effects ----------
  burst(rows) {   // sparks fly out of every block in the cleared rows, in that block's colour
    const kids = this.fx.children;
    while (kids.length > 100) this.fx.removeChild(kids[0]);
    rows.forEach((r) => {
      for (let c = 0; c < COLS; c++) {
        const kind = this.grid[r][c];
        if (!kind) continue;
        const sp = el('i', 'spark');
        sp.style.left = (c * 10 + 3) + '%'; sp.style.top = (r * 5 + 1) + '%';
        sp.style.background = 'var(--' + kind + ')';
        sp.textContent = ['0', '1', 'ｱ', 'ｶ', 'ﾅ', '7', 'ﾊ'][Math.floor(Math.random() * 7)];   // only the Matrix theme shows it
        sp.style.setProperty('--dx', Math.round((Math.random() - 0.5) * 150) + 'px');
        sp.style.setProperty('--dy', Math.round(-30 - Math.random() * 90) + 'px');
        sp.style.setProperty('--rot', Math.round((Math.random() - 0.5) * 540) + 'deg');
        this.fx.appendChild(sp);
        setTimeout(() => { try { this.fx.removeChild(sp); } catch (e) { /* already gone */ } }, 800);
      }
    });
  }
  bigText(text) {   // a big banner and a white flash
    this.big.textContent = text;
    restartAnim(this.big, 'show');
    restartAnim(this.flash, 'go');
  }
  showCombo() {   // "COMBO x4" grows with the combo and disappears when it breaks
    const c = this.combo;
    this.comboEl.classList.toggle('on', c >= 1);
    if (c >= 1) {
      this.comboEl.textContent = '×' + c + ' COMBO';
      this.comboEl.style.fontSize = (13 + Math.min(c, 12) * 2.5) + 'px';
      restartAnim(this.comboEl, 'pop');
    }
  }

  addGarbage(n) {
    this.pending = Math.max(0, this.pending - n);
    const overflow = this.grid.slice(0, n).some((r) => r.some(Boolean));
    let hole = Math.floor(this.rng() * COLS);
    const rows = Array.from({ length: n }, () => {
      if (this.vs.messy > 0 && this.rng() * 100 < this.vs.messy) hole = Math.floor(this.rng() * COLS);   // messy garbage: the hole moves
      const h = hole;
      return Array.from({ length: COLS }, (_, c) => (c === h ? null : 'G'));
    });
    this.grid = [...this.grid.slice(n), ...rows];
    sfx('garbage');
    restartAnim(this.boardEl, 'shake');
    if (overflow) this.over = true;
  }

  risingRow() {   // survival: push everything up one row and add a grey row with one hole
    const overflow = this.grid[0].some(Boolean);
    const hole = Math.floor(this.rng() * COLS);
    const row = Array.from({ length: COLS }, (_, c) => (c === hole ? null : 'G'));
    this.grid = [...this.grid.slice(1), row];
    sfx('garbage');
    restartAnim(this.boardEl, 'shake');
    if (overflow) { this.over = true; return; }
    const p = this.piece;   // the falling piece may now overlap the stack: nudge it up, or it is over
    if (p && !this.fits(p.cells, p.x, p.y)) {
      if (this.fits(p.cells, p.x, p.y - 1)) p.y--; else this.over = true;
    }
  }

  // ---------- ghost trainer ----------
  computeHint() {   // where would the computer put this piece?
    const fixed = this.drillHints && this.drillHints[this.pieces];
    if (fixed && fixed.kind === this.piece.kind) { this.hint = { exact: true, score: 0, cells: fixed.cells.map((c) => c.slice()), kind: fixed.kind }; return; }
    const best = aiOptions(this)[0];
    this.hint = best ? { score: best.score, cells: best.cells.map(([cx, cy]) => [best.x + cx, best.y + cy]), kind: this.piece.kind } : null;
  }
  judge(p) {   // did you place it as well as the computer would have?
    const tr = this.trainer;
    if (!this.hint) return null;
    const at = (cells) => cells.map(([x, y]) => x + ',' + y).sort().join(' ');
    const mineScore = this.hint.exact ? 0 : aiPlacementScore(this, p.cells, p.x, p.y);
    const good = this.hint.exact
      ? at(p.cells.map(([cx, cy]) => [p.x + cx, p.y + cy])) === at(this.hint.cells)   // a drill with one right answer
      : mineScore >= this.hint.score - 1e-9;
    this.lastPlaced = { kind: p.kind, cells: p.cells, x: p.x, y: p.y };          // for the replay analysis
    this.lastLoss = good || this.hint.exact ? 0 : this.hint.score - mineScore;
    tr.total++;
    if (good) { tr.matches++; tr.streak++; tr.best = Math.max(tr.best, tr.streak); } else tr.streak = 0;
    if (this.onJudge) this.onJudge(good, tr);
    if (good) return 'MATCH!';
    if (this.hint.exact) return 'Computer prefers the green spot';
    const place = (cells) => { const g = this.grid.map((r) => r.slice()); cells.forEach(([x, y]) => { if (y >= 0) g[y][x] = 'P'; }); return g; };
    this.lastWhy = aiExplain(place(p.cells.map(([cx, cy]) => [p.x + cx, p.y + cy])), place(this.hint.cells));
    return 'Computer prefers the green spot. ' + this.lastWhy;
  }

  popup(text) {
    const sr = $('sr'); if (sr) sr.textContent = text.replace(/\n/g, ', ');   // screen readers announce clears and combos
    this.toast.textContent = text;
    restartAnim(this.toast, 'show');
  }

  // ---------- drawing ----------
  render(mode) {
    const inv = this.fxMode === 'invisible';
    const cls = this.grid.map((row) => row.map((k, c) => (k && !(inv && !(row.t && this.time - row.t[c] < INVIS_MS)) ? 'cell ' + k : 'cell')));
    if (this.clearing) {
      this.clearing.rows.forEach((r) => { for (let c = 0; c < COLS; c++) cls[r][c] += ' flash'; });
    }
    const p = this.piece;
    if (p && !this.over) {
      if (!this.hideGhost) {
        const gy = p.y + this.dropDistance();
        p.cells.forEach(([x, y]) => { if (gy + y >= 0) cls[gy + y][p.x + x] = 'cell ghost ' + p.kind; });
      }
      if (this.hint) {   // trainer: where the computer would put this piece
        this.hint.cells.forEach(([gx, gy]) => { if (gy >= 0 && cls[gy][gx] === 'cell') cls[gy][gx] = 'cell hint'; else if (gy >= 0 && cls[gy][gx].startsWith('cell ghost')) cls[gy][gx] = 'cell hint'; });
      }
      p.cells.forEach(([x, y]) => { if (p.y + y >= 0) cls[p.y + y][p.x + x] = 'cell ' + p.kind; });
    }
    this.cells.forEach((c, i) => {
      const v = cls[Math.floor(i / COLS)][i % COLS];
      if (c.className !== v) c.className = v;
    });
    const paintMini = (cells, kind) => {
      const want = Array(cells.length).fill('cell');
      if (kind) SHAPES[kind].forEach(([x, y]) => { want[y * 4 + x] = 'cell ' + kind; });
      cells.forEach((c, i) => { if (c.className !== want[i]) c.className = want[i]; });
    };
    const count = Math.max(1, Math.min(QUEUE_LEN, typeof settings !== 'undefined' ? settings.nextCount : 3));
    this.nextMinis.forEach((m, i) => {
      m.style.display = i < count ? '' : 'none';
      paintMini(this.nextMiniCells[i], this.hideNext ? null : this.queue[i]);
    });
    const bagOn = typeof settings !== 'undefined' && settings.bagView && !this.preset && !this.first && !this.hideNext;
    this.bagGroup.style.display = bagOn ? '' : 'none';
    if (bagOn) { const left = this.bagLeft(); this.bagChips.forEach((c, i) => { const want = 'bagchip k-' + KINDS[i] + (left.includes(KINDS[i]) ? '' : ' gone'); if (c.className !== want) c.className = want; }); }
    this.boardEl.classList.toggle('flipped', this.flipOn);
    paintMini(this.holdCells, this.held);
    this.holdEl.style.opacity = this.canHold ? 1 : 0.4;

    const goal = mode === 'sprint' ? SPRINT_GOAL : (this.preset ? this.preset.goal : 0);
    const tr = this.trainer;
    setText(this.labels.score, tr ? 'Matches' : this.preset ? 'Pieces left' : this.zen ? 'Pieces' : 'Score');
    setText(this.v.score, tr ? tr.matches + '/' + tr.total : this.preset ? (this.seq.length + this.queue.length + (this.piece ? 1 : 0)) : this.zen ? this.pieces : this.score);
    setText(this.labels.level, tr ? 'Streak' : this.cheese ? 'Garbage' : 'Level');
    if (tr) this.tag.textContent = (this.drillName ? this.drillName.toUpperCase() : 'TRAINER') + ' · ' + (tr.total ? Math.round((100 * tr.matches) / tr.total) : 0) + '% · best ' + tr.best;
    setText(this.labels.lines, goal ? 'Lines (of ' + goal + ')' : 'Lines');
    setText(this.v.lines, goal ? Math.min(this.lines, goal) + '/' + goal : this.lines);
    setText(this.v.level, tr ? tr.streak : this.cheese ? this.garbageLeft() : this.zen ? '∞' : this.preset ? '–' : this.level);
    const limit = TIME_LIMIT[mode];
    setText(this.labels.time, limit ? 'Time left' : 'Time');
    setText(this.v.time, limit ? fmtTime(limit - this.time) : fmtTime(this.time, mode === 'sprint' || mode === 'cheese'));
    // the side bar shows garbage waiting for you; in survival it fills up until the next row rises
    this.meter.style.height = this.survival ? Math.min(100, (this.riseTimer / this.riseEvery) * 100) + '%' : Math.min(this.pending, 20) * 5 + '%';
    this.boardEl.classList.toggle('dead', this.over);
  }
}
