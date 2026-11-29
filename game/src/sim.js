// Pure deterministic fighting simulation for Duel Dapur Panas.
// Fixed timestep: one step() is exactly 1/60s. All randomness comes from the
// match's seeded RNG (see rng.js). No Math.random(), no Date.now(), no DOM.
// The same seed + the same input stream always yields the same state.

import { FIGHTERS, MOVES, FLOOR_Y, STAGE_LEFT, STAGE_RIGHT, GRAVITY, WALK_SPEED, JUMP_V, ROUND_TIME_SEC } from './data.js';
import { makeRng, rngInt } from './rng.js';

export const INTRO_TICKS = 80;
export const ROUND_END_TICKS = 100;
export const MATCH_END_TICKS = 999999; // matchEnd waits for a key press
const BODY_HALF = 26;

export function emptyInput() {
  return { left: false, right: false, jump: false, block: false, jab: false, kick: false, special: false };
}

function makeFighter(def, x, facing) {
  return {
    def,
    x,
    y: FLOOR_Y,
    vx: 0,
    vy: 0,
    facing,
    hp: 100,
    meter: 0,
    wins: 0,
    combo: 0, // consecutive hits landed; resets when the streak lapses
    comboT: 0, // ticks left before the combo window closes
    state: 'idle',
    stateT: 0,
    atk: null, // { move, t, hitDone }
    onGround: true,
    ko: false,
  };
}

export function createMatch(seed, mode) {
  const rng = makeRng(seed >>> 0 || 1);
  const match = {
    seed: seed >>> 0 || 1,
    mode, // '2p' | 'cpu' | 'demo'
    rng,
    tick: 0,
    phase: 'intro', // intro | fight | roundEnd | matchEnd
    phaseT: 0,
    round: 1,
    timer: ROUND_TIME_SEC * 60,
    roundWinner: -1, // 0, 1, or -1 for draw
    roundReason: '',
    matchWinner: -1,
    fighters: [makeFighter(FIGHTERS[0], 380, 1), makeFighter(FIGHTERS[1], 900, -1)],
    projectiles: [],
    particles: [],
    events: [], // consumed by the renderer/audio each tick
    shake: 0,
    hitstop: 0, // freeze frames after a hit lands (deterministic counter)
  };
  return match;
}

function startRound(match) {
  const [a, b] = match.fighters;
  a.x = 380; a.y = FLOOR_Y; a.vx = 0; a.vy = 0; a.hp = 100; a.meter = 0;
  a.state = 'idle'; a.stateT = 0; a.atk = null; a.onGround = true; a.ko = false; a.facing = 1;
  a.combo = 0; a.comboT = 0;
  b.x = 900; b.y = FLOOR_Y; b.vx = 0; b.vy = 0; b.hp = 100; b.meter = 0;
  b.state = 'idle'; b.stateT = 0; b.atk = null; b.onGround = true; b.ko = false; b.facing = -1;
  b.combo = 0; b.comboT = 0;
  match.projectiles = [];
  match.particles = [];
  match.timer = ROUND_TIME_SEC * 60;
  match.roundWinner = -1;
  match.roundReason = '';
  match.phase = 'intro';
  match.phaseT = 0;
  match.events.push('round');
}

function spawnSparks(match, x, y, color, n, speed) {
  for (let i = 0; i < n; i++) {
    const ang = match.rng() * Math.PI * 2;
    const sp = speed * (0.4 + match.rng() * 0.8);
    match.particles.push({
      x, y,
      vx: Math.cos(ang) * sp,
      vy: Math.sin(ang) * sp - 1.5,
      life: 14 + rngInt(match.rng, 10),
      maxLife: 24,
      color,
      size: 2 + match.rng() * 3,
    });
  }
}

function startAttack(f, moveName) {
  const move = MOVES[moveName];
  if (moveName === 'special') {
    if (f.meter < move.meterCost) return false;
    f.meter -= move.meterCost;
  }
  f.state = 'attack';
  f.stateT = 0;
  f.atk = { move: moveName, t: 0, hitDone: false };
  return true;
}

function resolveMeleeHit(match, att, def, moveName) {
  const move = MOVES[moveName];
  const dx = def.x - att.x;
  const inFront = dx * att.facing > 0;
  const inRange = Math.abs(dx) < move.range + BODY_HALF;
  const inHeight = Math.abs(def.y - att.y) < 110;
  if (!inFront || !inRange || !inHeight) return;
  att.atk.hitDone = true;
  applyHit(match, att, def, move);
}

function applyHit(match, att, def, move) {
  const facingAttacker = (def.x - att.x) * def.facing < 0; // defender faces the attacker
  if (def.state === 'block' && def.onGround && facingAttacker) {
    def.hp = Math.max(1, def.hp - 1); // chip damage, never KOs on block
    def.x += att.facing * 3;
    match.events.push('block');
    spawnSparks(match, def.x - att.facing * 20, def.y - 70, '#9fd8ff', 5, 2.5);
    return;
  }
  def.hp = Math.max(0, def.hp - move.damage);
  def.meter = Math.min(100, def.meter + 4);
  att.meter = Math.min(100, att.meter + move.meterGain);
  // Combo: the attacker extends the streak, the defender's streak ends.
  att.combo += 1;
  att.comboT = 75; // ~1.25s to land the next hit and keep the combo alive
  def.combo = 0;
  def.comboT = 0;
  // Hitstop: freeze the whole fight a few ticks so the hit lands with weight.
  match.hitstop = Math.max(match.hitstop, move.hitstop ?? 0);
  def.state = 'hit';
  def.stateT = 0;
  def.atk = null;
  def.vx = att.facing * move.push;
  def.hitstun = move.hitstun;
  match.events.push('hit');
  match.shake = 5;
  spawnSparks(match, def.x - att.facing * 10, def.y - 70, '#ffd23f', 9, 4);
  if (def.hp <= 0) {
    def.ko = true;
    def.state = 'ko';
    match.events.push('ko');
    spawnSparks(match, def.x, def.y - 70, def.def.accent, 26, 6);
    match.shake = 12;
  }
}

function settleKo(f) {
  // A knocked-out fighter still falls to the floor instead of hanging mid-air.
  f.vy += GRAVITY;
  f.y += f.vy;
  f.x += f.vx;
  f.vx *= 0.8;
  if (f.y >= FLOOR_Y) { f.y = FLOOR_Y; f.vy = 0; f.onGround = true; }
  if (f.x < STAGE_LEFT) f.x = STAGE_LEFT;
  if (f.x > STAGE_RIGHT) f.x = STAGE_RIGHT;
}

function stepFighter(match, f, foe, input) {
  if (f.ko) {
    settleKo(f);
    return;
  }
  f.stateT++;
  if (f.atk) f.atk.t++;

  // Hitstun counts down inside the hit state.
  if (f.state === 'hit') {
    f.hitstun--;
    f.x += f.vx;
    f.vx *= 0.82;
    if (f.hitstun <= 0) { f.state = 'idle'; f.stateT = 0; f.vx = 0; }
    applyPhysics(f);
    return;
  }

  // Attack timeline.
  if (f.state === 'attack' && f.atk) {
    const move = MOVES[f.atk.move];
    const t = f.atk.t;
    if (t === move.startup + 1 && f.atk.move === 'special') {
      match.projectiles.push({
        x: f.x + f.facing * 44,
        y: FLOOR_Y - MOVES.special.projectileY,
        vx: f.facing * MOVES.special.projectileSpeed,
        owner: f === match.fighters[0] ? 0 : 1,
        dmg: move.damage,
        life: 240,
      });
      match.events.push('special');
    }
    if (!f.atk.hitDone && f.atk.move !== 'special' && t > move.startup && t <= move.startup + move.active) {
      resolveMeleeHit(match, f, foe, f.atk.move);
    }
    if (t >= move.startup + move.active + move.recover) {
      f.state = 'idle'; f.stateT = 0; f.atk = null;
    }
    f.vx = 0;
    applyPhysics(f);
    return;
  }

  // Face the foe when standing.
  if (f.onGround) f.facing = foe.x >= f.x ? 1 : -1;

  // Blocking: hold block while standing.
  if (input.block && f.onGround) {
    f.state = 'block';
    f.vx = 0;
    applyPhysics(f);
    return;
  }

  // Attacks (edge-triggered by the caller).
  if (input.jab) { if (startAttack(f, 'jab')) { applyPhysics(f); return; } }
  if (input.kick) { if (startAttack(f, 'kick')) { applyPhysics(f); return; } }
  if (input.special) { if (startAttack(f, 'special')) { applyPhysics(f); return; } }

  // Movement.
  let dir = 0;
  if (input.left) dir -= 1;
  if (input.right) dir += 1;
  const speed = f.onGround ? WALK_SPEED : WALK_SPEED * 0.75;
  f.vx = dir * speed;
  f.state = dir !== 0 ? 'walk' : 'idle';
  if (input.jump && f.onGround) {
    f.vy = JUMP_V;
    f.onGround = false;
    f.state = 'jump';
    match.events.push('jump');
  }
  applyPhysics(f);
}

function applyPhysics(f) {
  f.vy += GRAVITY;
  f.x += f.vx;
  f.y += f.vy;
  if (f.y >= FLOOR_Y) { f.y = FLOOR_Y; f.vy = 0; f.onGround = true; if (f.state === 'jump') { f.state = 'idle'; f.stateT = 0; } }
  if (f.x < STAGE_LEFT) { f.x = STAGE_LEFT; f.vx = 0; }
  if (f.x > STAGE_RIGHT) { f.x = STAGE_RIGHT; f.vx = 0; }
}

function stepProjectiles(match) {
  const [a, b] = match.fighters;
  for (const p of match.projectiles) {
    p.x += p.vx;
    p.life--;
    const target = p.owner === 0 ? b : a;
    if (!target.ko && Math.abs(p.x - target.x) < 34 && Math.abs(p.y - (target.y - 62)) < 74) {
      p.life = 0;
      applyHit(match, match.fighters[p.owner], target, MOVES.special);
      spawnSparks(match, p.x, p.y, '#ff5a3c', 10, 4);
    }
  }
  match.projectiles = match.projectiles.filter((p) => p.life > 0 && p.x > 20 && p.x < 1260);
}

function stepParticles(match) {
  for (const pt of match.particles) {
    pt.x += pt.vx;
    pt.y += pt.vy;
    pt.vy += 0.18;
    pt.life--;
  }
  match.particles = match.particles.filter((pt) => pt.life > 0);
}

function endRound(match, winner, reason) {
  match.phase = 'roundEnd';
  match.phaseT = 0;
  match.roundWinner = winner;
  match.roundReason = reason;
  if (winner >= 0) {
    match.fighters[winner].wins++;
    match.fighters[winner].state = 'win';
    match.events.push('roundwin');
  } else {
    match.events.push('draw');
  }
}

export function stepMatch(match, in1, in2) {
  match.tick++;
  match.events = [];
  if (match.shake > 0) match.shake--;

  if (match.phase === 'intro') {
    match.phaseT++;
    if (match.phaseT >= INTRO_TICKS) {
      match.phase = 'fight';
      match.phaseT = 0;
      match.events.push('fight');
    }
    return;
  }

  if (match.phase === 'roundEnd') {
    match.phaseT++;
    for (const f of match.fighters) if (f.ko) settleKo(f);
    stepParticles(match);
    if (match.phaseT >= ROUND_END_TICKS) {
      if (match.matchWinner >= 0) {
        match.phase = 'matchEnd';
        match.phaseT = 0;
      } else if (match.roundWinner === -1) {
        startRound(match); // draw: replay the same round
      } else {
        match.round++;
        startRound(match);
      }
    }
    return;
  }

  if (match.phase === 'matchEnd') {
    match.phaseT++;
    for (const f of match.fighters) if (f.ko) settleKo(f);
    stepParticles(match);
    return;
  }

  // phase === 'fight'
  // Hitstop: the whole fight freezes a few ticks after a hit lands
  // (particles keep drifting); the timer freezes too, so the freeze
  // costs neither side any round time. Fully deterministic: hitstop is
  // a plain counter set by applyHit, never the wall clock.
  if (match.hitstop > 0) {
    match.hitstop--;
    stepParticles(match);
    return;
  }
  match.phaseT++;
  match.timer--;
  // Fighters step in alternating order (tick parity) so neither side gets
  // a permanent first-move advantage in simultaneous trades.
  if (match.tick % 2 === 0) {
    stepFighter(match, match.fighters[0], match.fighters[1], in1);
    stepFighter(match, match.fighters[1], match.fighters[0], in2);
  } else {
    stepFighter(match, match.fighters[1], match.fighters[0], in2);
    stepFighter(match, match.fighters[0], match.fighters[1], in1);
  }

  // Push bodies apart so fighters never overlap.
  const [a, b] = match.fighters;
  const dx = b.x - a.x;
  if (Math.abs(dx) < BODY_HALF * 2 && Math.abs(a.y - b.y) < 100) {
    const push = (BODY_HALF * 2 - Math.abs(dx)) / 2;
    const dir = dx >= 0 ? 1 : -1;
    a.x = Math.max(STAGE_LEFT, a.x - push * dir);
    b.x = Math.min(STAGE_RIGHT, b.x + push * dir);
  }

  stepProjectiles(match);
  stepParticles(match);

  // Combo windows tick down; a streak lapses if no hit lands in time.
  for (const f of match.fighters) {
    if (f.comboT > 0) {
      f.comboT--;
      if (f.comboT === 0) f.combo = 0;
    }
  }

  // KO?
  const loser = match.fighters.findIndex((f) => f.hp <= 0);
  if (loser >= 0) {
    const winner = 1 - loser;
    if (match.fighters[winner].wins + 1 >= 2) match.matchWinner = winner;
    endRound(match, winner, 'KO');
    return;
  }

  // Time up?
  if (match.timer <= 0) {
    const [fa, fb] = match.fighters;
    let winner = -1;
    if (fa.hp > fb.hp) winner = 0;
    else if (fb.hp > fa.hp) winner = 1;
    if (winner >= 0 && match.fighters[winner].wins + 1 >= 2) match.matchWinner = winner;
    endRound(match, winner, 'WAKTU HABIS');
  }
}

// Deterministic snapshot for tests: rounded numbers only.
export function stateHash(match) {
  const f = match.fighters.map((x) => [
    Math.round(x.x * 1000) / 1000,
    Math.round(x.y * 1000) / 1000,
    Math.round(x.vx * 1000) / 1000,
    Math.round(x.vy * 1000) / 1000,
    x.hp, Math.round(x.meter * 100) / 100, x.wins, x.state, x.facing,
    x.combo, x.comboT,
    x.atk ? [x.atk.move, x.atk.t, x.atk.hitDone] : null,
  ]);
  return JSON.stringify({
    tick: match.tick,
    phase: match.phase,
    round: match.round,
    timer: match.timer,
    hitstop: match.hitstop,
    fighters: f,
    projectiles: match.projectiles.map((p) => [Math.round(p.x * 100) / 100, Math.round(p.y), p.life]),
    particles: match.particles.length,
  });
}
