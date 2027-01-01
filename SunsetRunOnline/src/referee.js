// Drives a race again from its inputs and checks what the player brought to it.
// It runs as a Durable Object because one Cliff Road replay needs more CPU time
// than a free Worker request allows.
import { DurableObject } from 'cloudflare:workers';
import * as game from './engine.js';
import { maxStake } from './log.js';

const whole = (x, low, high) => Number.isInteger(x) && x >= low && x <= high;
const number = (x, low, high) => typeof x === 'number' && x >= low && x <= high;
const NOTHING = 'could not be confirmed';

/** Keep only known fields with possible values. Returns null for a car that cannot exist. */
export function readCar(c) {
  if (!c || !whole(c.id, 0, 7) || !Array.isArray(c.p) || c.p.length !== 6) return null;
  if (!c.p.every((l, g) => whole(l, 0, g === 3 ? 3 : 2)) || !whole(c.health, 1, 100)) return null;
  if (![3.08, 3.55, 4.11].includes(c.final) || ![-1, 0, 1].includes(c.tune)) return null;
  const mount = (Array.isArray(c.mount) ? c.mount : []).slice(0, 6).map(m => m && typeof m === 'object'
    ? { g: m.g, l: m.l, q: m.q, make: m.make, ...(m.model == null ? {} : { model: m.model }) } : null);
  if (!mount.every((m, g) => !m || m.g === g && whole(m.l, 0, 3) && number(m.q, 0, 100))) return null;
  return { id: c.id, paint: 0, p: [...c.p], health: c.health, fuel: 16, final: c.final, tune: c.tune, mount,
    ...(c.stripped ? { stripped: true } : {}), ...(number(c.damageFraction, 0, 1) ? { damageFraction: c.damageFraction } : {}) };
}

// The rival may be better prepared than usual, never worse, and drives another
// model only after losing a car to the player.
const GEARBOX = [0, 1, 3, 2];
function fairRival(entry, c, log) {
  const base = game.rivals[entry.r][1];
  const lost = log.some(e => e.o === 'W' && e.w === 2 && e.r === entry.r);
  if (c.id !== base.id && !(lost && game.rivalPool(entry.r).includes(c.id))) return false;
  if (c.health < base.health || c.stripped || c.final !== base.final || c.tune !== base.tune) return false;
  if (entry.r === game.RAY && c.p.some((l, g) => l !== base.p[g])) return false;
  return c.p.every((l, g) => g === 3 ? GEARBOX.indexOf(l) >= GEARBOX.indexOf(base.p[g]) : l >= base.p[g]) && c.mount.every(m => !m || m.q === 100);
}

// The most a car can bring, whole or in parts. A model that resells below its
// list price still gives full price for its parts.
const book = c => game.resale(c, true) / (game.models[c.id].resale ?? 1);
// A win without a recorded car, such as an unranked one, counts as the best
// car this rival could have brought.
const bestPrize = r => Math.max(...[game.rivals[r][1].id, ...game.rivalPool(r)].map(id => book(game.car(id, 0, [2, 2, 2, 2, 2, 2]))));

// Trading never adds value in this game, so a garage cannot be worth more than
// the start plus the winnings. "won" holds the value of each car won in a bet.
// A raced car that is missing from the garage counts on top.
export function surplus(save, log, won = {}, you) {
  const cars = Array.isArray(save.cars) ? save.cars : [], raced = JSON.stringify(you);
  const worth = (cars.some(c => JSON.stringify(readCar(c)) === raced) ? cars : [...cars, you]).reduce((sum, c) => sum + game.resale(c, true), 0) +
    (Array.isArray(save.spares) ? save.spares : []).reduce((sum, p) => sum + game.spareValue(p, true), 0) + Math.max(0, Number(save.cash));
  let earned = 450 + game.resale(game.firstCar(), true);
  log.forEach((e, i) => { if (e.o === 'W') earned += e.w === 1 ? Math.min(e.s, maxStake(e.r, e.t)) : e.w === 2 ? (won[i] ?? bestPrize(e.r)) + (e.r === game.RAY ? 2000 : 0) : 0; });
  return Number.isFinite(worth) ? Math.max(0, Math.round(worth - earned * 1.1 - 300)) : 1e6;
}

export function inspect({ entry, setup, log, save, won }) {
  const you = readCar(setup?.you), rival = readCar(setup?.car);
  if (!you || !rival || you.id !== entry.c || game.stats(you).hp !== entry.hp) return { error: 'This car does not match the game.' };
  if (!fairRival(entry, rival, log)) return { error: 'This rival does not match the game.' };
  let extra = 1e6;
  try { extra = surplus(JSON.parse(save), log, won, you); } catch { /* an unreadable garage is flagged */ }
  return { setup: { you, car: rival, assist: !!setup.assist }, surplus: extra, prize: Math.round(book(rival)) };
}

export function readTape(tape) {
  if (!Array.isArray(tape?.inputs) || !Array.isArray(tape.shifts) || tape.inputs.length > 50000 || tape.shifts.length > 2000) return null;
  let ticks = 0, last = 0;
  for (const row of tape.inputs) {
    if (!Array.isArray(row) || row.length !== 5 || !row.every(Number.isInteger)) return null;
    const [n, gas, brake, steer, hand] = row;
    if (n < 1 || gas < 0 || gas > 64 || brake < 0 || brake > 64 || Math.abs(steer) > 64 || hand < 0 || hand > 64) return null;
    if ((ticks += n) > 120 * 600) return null;
  }
  for (const row of tape.shifts) {
    if (!Array.isArray(row) || row.length !== 3 || !row.every(Number.isInteger) || row[0] < last || Math.abs(row[1]) !== 1 || row[2] < 0 || row[2] > 64) return null;
    last = row[0];
  }
  return { tape, ticks };
}

export function judge({ entry, setup, seed, tape, elapsed }) {
  const read = readTape(tape);
  if (!read) return { ok: false, why: NOTHING };
  // The game cannot run faster than real time. Allow for clocks and a long pause.
  if (elapsed < read.ticks * 1000 / 120 - 3000) return { ok: false, why: 'ended sooner than it could be driven' };
  if (elapsed > 30 * 60_000) return { ok: false, why: 'took more than 30 minutes' };
  const [name, , , skills] = game.rivals[entry.r];
  let r;
  try { r = game.replayRace({ seed, course: entry.t, you: setup.you, entry: [name, setup.car, entry.s, skills], assist: setup.assist }, tape); }
  catch { return { ok: false, why: NOTHING }; }
  const f = r.finish, ok = !!f && f.time > 0 && Math.round(f.time * 100) === entry.cs && (entry.o === 'T' || f.win === (entry.o === 'W'));
  return ok ? { ok } : { ok, why: NOTHING };
}

export class Referee extends DurableObject {
  inspect(work) { return inspect(work); }
  judge(work) { return judge(work); }
}
