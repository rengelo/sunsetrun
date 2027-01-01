// Read a career's race log and work out its scores. The service never accepts
// a score, only the log, and refuses a log that the game could not produce.
//
// The log has one entry per calendar day, so its position gives the date.
//   {o:'J'}                              a day in jail
//   {o, r, t, w, s, c, hp, cs?, v?}      a start
// o: S started, W won, L lost, O out, T test, P police stop
// r: rival, t: course, w: 0 test, 1 cash, 2 cars, s: stake
// c: car model, hp: power at the start, cs: finish in 1/100 s, v: course version

import { courseVersion as COURSE, rivals } from './engine.js';
export { COURSE };

export const SEASON = 60, SHORT = 30, RAY = 4, RIVALS = 18, WINS = 8, RAY_HP = 400, TITLE_MONEY = 2000;
export const MAX_HP = [390, 245, 465, 560, 425, 550, 535, 270];

// The most a rival can ever put up, from the game's bettingLine() with room to
// spare. A log could claim any stake, so count winnings up to this only.
export const maxStake = (r, t) => Math.ceil(.7 * rivals[r][2] * (t ? 1.35 : 1) * 1.14 * 1.22 * 1.55) + 10;

const whole = (x, low, high) => Number.isInteger(x) && x >= low && x <= high;
const RESULTS = [['S', 'T', 'P'], ['S', 'W', 'L', 'O', 'P'], ['S', 'W', 'L', 'O', 'P']];

/**
 * The season a day belongs to, and the day that season began. Seasons had 30 days
 * before they had 60, and "short" counts those a career finished. A career saved
 * by an older game has no count, so all its seasons are short.
 */
export function seasonOf(day, short = Infinity) {
  const long = short * SHORT;
  if (day < long) { const season = Math.floor(day / SHORT); return { season, first: season * SHORT }; }
  const later = Math.floor((day - long) / SEASON);
  return { season: short + later, first: long + later * SEASON };
}

export class BadLog extends Error {}
const refuse = (day, why) => { throw new BadLog('Day ' + (day + 1) + ': ' + why); };

// "proven" holds the log positions of races the referee confirmed. Only those
// set times, and a title ranks only if every win before it was confirmed.
export function readLog(career, proven = new Set()) {
  const { start, log, short } = career;
  if (!whole(start, 0, 30000) || !(short === undefined || whole(short, 0, 1000)) || !Array.isArray(log) || log.length > 6000) throw new BadLog('Unreadable race log');
  const out = { races: 0, wins: 0, money: 0, titles: 0, title: null, best: [null, null] };
  // "money" holds confirmed winnings only. The title bonus needs a season without unconfirmed wins.
  let clean = true, sound = true, season = -1, beaten, count, step, strip, jail = 0;
  log.forEach((e, i) => {
    const day = start + i;
    const now = seasonOf(day, short);
    if (now.season !== season) {
      season = now.season;
      beaten = [new Set(), new Set()]; step = 0; strip = null; sound = true; jail = 0;
    }
    if (!e || typeof e !== 'object') refuse(day, 'unreadable entry');
    if (e.o === 'J') {
      // The sentence follows a race on the same calendar, unless the log starts inside it.
      if (++jail > 3 || day === now.first || (i === 0 && start === 0)) refuse(day, 'jail without a ticket');
      return;
    }
    jail = 0;
    const { o, r, t, w, s, c, hp, cs, v } = e;
    if (!whole(r, 0, RIVALS - 1) || !whole(t, 0, 1) || !whole(w, 0, 2) || !whole(c, 0, 7)) refuse(day, 'unknown race');
    if (!RESULTS[w].includes(o)) refuse(day, 'impossible result');
    if (o === 'S' && i !== log.length - 1) refuse(day, 'unfinished race');
    if (!whole(hp, 1, MAX_HP[c])) refuse(day, 'impossible power');
    if (w === 2 && t !== 1) refuse(day, 'cars are not at stake on Pier Strip');
    if (w === 1 ? !whole(s, 10, 1e7) : s !== 0) refuse(day, 'impossible stake');
    if (cs !== undefined) {
      if (!['W', 'L', 'T'].includes(o) || !whole(cs, 1, 360000)) refuse(day, 'impossible time');
      if (!whole(v, 1, 1000)) refuse(day, 'unknown course');
    } else if (o === 'W') refuse(day, 'win without a time');

    // A log that starts inside a season cannot show earlier wins, so skip its Ray checks.
    const whole_season = start <= now.first;
    if (r === RAY && whole_season) {
      if (beaten[0].size < WINS || beaten[1].size < WINS || hp < RAY_HP) refuse(day, 'Ray does not race yet');
      if (w && step < 2 && (step ? t !== 1 || w !== 2 : t !== 0 || w !== 1)) refuse(day, 'wrong race for the title');
    }
    if (o === 'S') return;
    out.races++;
    if (cs !== undefined && v === COURSE[t] && proven.has(i)) {
      const best = out.best[t];
      if (!best || cs < best.cs) out.best[t] = { cs, hp, car: c, version: v };
    }
    if (o !== 'W') return;
    if (!proven.has(i)) clean = sound = false;
    out.wins++;
    if (w === 1 && proven.has(i)) out.money += Math.min(s, maxStake(r, t));
    if (r !== RAY) { beaten[t].add(r); return; }
    if (!whole_season) return;
    if (step === 0) { step = 1; strip = hp; }
    else if (step === 1) {
      step = 2; out.titles++; if (sound) out.money += TITLE_MONEY;
      // Only the first title of a career that was logged from its first day counts.
      if (start === 0 && clean && out.titles === 1) out.title = { days: day + 1, hp: Math.max(strip, hp), cs, races: out.races, car: c };
    }
  });
  out.earnings = out.money ? { money: out.money, races: out.races, titles: out.titles } : null;
  return out;
}

const SAME = ['r', 't', 'w', 's', 'c', 'hp'];
/** Check that a log continues the stored one. */
export function continues(old, next) {
  if (next.start !== old.start) throw new BadLog('This is a different career');
  if (next.short !== old.short) {
    // The first save from a 60 day game adds the count. Its open season began within the last 30 days.
    const first = next.short * SHORT;
    if (old.short !== undefined || first < old.start + old.log.length - SHORT || first > next.start + next.log.length) throw new BadLog('This is a different career');
  }
  if (next.log.length < old.log.length) throw new BadLog('Your account already has a later day of this career');
  next.log.forEach((e, i) => {
    const was = old.log[i];
    if (was && was.o !== 'S') {
      if (was.o !== e.o || was.cs !== e.cs || SAME.some(k => was[k] !== e[k])) throw new BadLog('A finished day was changed');
      return;
    }
    if (was && SAME.some(k => was[k] !== e[k])) throw new BadLog('A started race was changed');
  });
}
