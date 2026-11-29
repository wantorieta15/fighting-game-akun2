// Deterministic CPU opponent for Duel Dapur Panas.
// The AI only reads the match state and the match's seeded RNG, so a CPU
// fight with a fixed seed replays identically every time.

import { emptyInput } from './sim.js';
import { MOVES } from './data.js';

// Per-fighter AI memory, reset each round (kept outside the sim state so the
// sim stays pure; the AI is a controller, like a keyboard).
export function makeAiBrain() {
  return {
    plan: 'approach', // approach | retreat | attack | block | jumpin | special
    planT: 0,
    thinkT: 0,
  };
}

export function aiInput(match, meIndex, brain) {
  const me = match.fighters[meIndex];
  const foe = match.fighters[1 - meIndex];
  const input = emptyInput();
  if (match.phase !== 'fight' || me.ko) return input;

  brain.thinkT--;
  brain.planT++;
  const dist = Math.abs(foe.x - me.x);
  const dirToFoe = foe.x >= me.x ? 1 : -1;

  // Re-think every few ticks, or when the current plan ran its course.
  if (brain.thinkT <= 0 || brain.planT > 45) {
    brain.thinkT = 5 + Math.floor(match.rng() * 7);
    brain.planT = 0;
    const roll = match.rng();
    const foeAttacking = foe.state === 'attack';
    if (foeAttacking && dist < 130 && roll < 0.55) {
      brain.plan = 'block';
    } else if (me.meter >= MOVES.special.meterCost && dist > 170 && dist < 480 && roll < 0.35) {
      brain.plan = 'special';
    } else if (dist <= MOVES.kick.range + 18) {
      brain.plan = roll < 0.55 ? 'attack' : 'retreat';
    } else if (dist < 320 && roll < 0.18) {
      brain.plan = 'jumpin';
    } else if (roll < 0.12) {
      brain.plan = 'retreat';
    } else {
      brain.plan = 'approach';
    }
  }

  switch (brain.plan) {
    case 'approach':
      if (dirToFoe > 0) input.right = true; else input.left = true;
      break;
    case 'retreat':
      if (dirToFoe > 0) input.left = true; else input.right = true;
      break;
    case 'block':
      input.block = true;
      break;
    case 'jumpin':
      if (dirToFoe > 0) input.right = true; else input.left = true;
      if (me.onGround && brain.planT < 3) input.jump = true;
      if (dist < MOVES.kick.range + 10 && me.onGround) input.kick = true;
      break;
    case 'attack':
      if (dist > MOVES.jab.range + 10) {
        if (dirToFoe > 0) input.right = true; else input.left = true;
      } else if (me.state !== 'attack') {
        // In range: pick jab or wok swing by seeded roll.
        if (dist > MOVES.jab.range - 6 && match.rng() < 0.45) input.kick = true;
        else input.jab = true;
      }
      break;
    case 'special':
      if (me.state !== 'attack' && me.meter >= MOVES.special.meterCost) input.special = true;
      else brain.plan = 'approach';
      break;
    default:
      break;
  }
  return input;
}
