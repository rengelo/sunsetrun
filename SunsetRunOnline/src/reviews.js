// Scores from a career whose garage is worth more than its winnings explain
// wait here until a moderator approves them. The decision is for the career:
// approving also lets its later scores through, unless the gap grows again.
import { HttpError, json, readJson } from './http.js';
import { COURSE } from './log.js';

const TITLE = ['days', 'hp', 'cs'];
const before = (a, b, keys) => { for (const k of keys) if (a[k] !== b[k]) return a[k] < b[k]; return false; };

/** Statements that put scores on the boards. A player's better score always stays. */
export function post(env, { player, career, at, surplus }, { title, best, earnings }) {
  const work = [];
  if (title) work.push(env.DB.prepare(
    `INSERT INTO titles (player,career,days,hp,cs,races,car,at,surplus) VALUES (?,?,?,?,?,?,?,?,?)
     ON CONFLICT(player) DO UPDATE SET career=excluded.career,days=excluded.days,hp=excluded.hp,cs=excluded.cs,races=excluded.races,car=excluded.car,at=excluded.at,surplus=excluded.surplus
     WHERE (excluded.days,excluded.hp,excluded.cs)<(titles.days,titles.hp,titles.cs)`
  ).bind(player, career, title.days, title.hp, title.cs, title.races, title.car, at, surplus));
  best.forEach((run, track) => { if (run) work.push(env.DB.prepare(
    `INSERT INTO times (player,track,version,cs,hp,car,at) VALUES (?,?,?,?,?,?,?)
     ON CONFLICT(player,track,version) DO UPDATE SET cs=excluded.cs,hp=excluded.hp,car=excluded.car,at=excluded.at WHERE excluded.cs<times.cs`
  ).bind(player, track, run.version, run.cs, run.hp, run.car, at)); });
  if (earnings) work.push(env.DB.prepare(
    `INSERT INTO earnings (player,career,money,races,titles,at) VALUES (?,?,?,?,?,?)
     ON CONFLICT(player) DO UPDATE SET career=excluded.career,money=excluded.money,races=excluded.races,titles=excluded.titles,at=excluded.at WHERE excluded.money>earnings.money`
  ).bind(player, career, earnings.money, earnings.races, earnings.titles, at));
  return work;
}

/** The scores that would beat what the player already has on the boards, or null. */
export async function better(env, player, { title, best, earnings }) {
  if (!title && !best.some(Boolean) && !earnings) return null;
  const [titles, times, most] = await env.DB.batch([
    env.DB.prepare('SELECT days,hp,cs FROM titles WHERE player=?').bind(player),
    env.DB.prepare('SELECT track,version,cs FROM times WHERE player=?').bind(player),
    env.DB.prepare('SELECT money FROM earnings WHERE player=?').bind(player)]);
  const old = titles.results[0];
  const out = {
    title: title && (!old || before(title, old, TITLE)) ? title : null,
    best: best.map((run, track) => {
      const had = run && times.results.find(t => t.track === track && t.version === run.version);
      return run && (!had || run.cs < had.cs) ? run : null;
    }),
    earnings: earnings && earnings.money > (most.results[0]?.money || 0) ? earnings : null
  };
  return out.title || out.best.some(Boolean) || out.earnings ? out : null;
}

/** What the player reads on a board while a better score of theirs is held. */
export async function mine(env, player, kind, shown) {
  const { results } = await env.DB.prepare('SELECT held,cleared FROM careers WHERE player=? AND held IS NOT NULL').bind(player).all();
  const track = ['strip', 'road'].indexOf(kind), keys = kind === 'earnings' ? ['owed'] : track < 0 ? TITLE : ['cs'];
  const ranked = x => x && { ...x, owed: -x.money };
  let found = null;
  for (const row of results) {
    const { title, best, earnings } = JSON.parse(row.held), run = kind === 'earnings' ? ranked(earnings) : track < 0 ? title : best[track];
    if (!run || track >= 0 && run.version !== COURSE[track] || shown && !before(run, kind === 'earnings' ? ranked(shown) : shown, keys)) continue;
    const next = { days: run.days, cs: run.cs, money: run.money, rejected: row.cleared < 0 };
    // A score that still waits says more than a rejected one.
    if (!found || found.rejected && !next.rejected || found.rejected === next.rejected && before(run, found.run, keys)) found = { ...next, run };
  }
  if (found) delete found.run;
  return found;
}

const FROM = 'FROM careers c JOIN players p ON p.id=c.player WHERE c.held IS NOT NULL AND p.hidden=0 AND c.cleared';
export const waiting = env => env.DB.prepare(`SELECT COUNT(*) AS n ${FROM}>=0`).first('n');

const moderator = player => { if (!player.admin) throw new HttpError(404, 'Not found.'); };

export async function list(env, player) {
  moderator(player);
  const pick = 'SELECT c.id AS career,p.id AS player,p.name,c.surplus,c.races,c.wins,c.updated,c.held ';
  const [open, rejected] = await env.DB.batch([
    env.DB.prepare(pick + FROM + '>=0 ORDER BY c.updated LIMIT 20'),
    env.DB.prepare(pick + FROM + '<0 ORDER BY c.updated DESC LIMIT 10')]);
  const read = ({ held, ...row }) => ({ ...row, ...JSON.parse(held) });
  return json({ waiting: open.results.map(read), rejected: rejected.results.map(read) });
}

export async function decide(request, env, player) {
  moderator(player);
  const { career, approve, surplus } = await readJson(request, 1000);
  if (typeof career !== 'string' || typeof approve !== 'boolean') throw new HttpError(400, 'Choose a score.');
  const row = await env.DB.prepare('SELECT player,held,surplus,updated FROM careers WHERE id=? AND held IS NOT NULL').bind(career).first();
  if (!row) throw new HttpError(404, 'This score is no longer waiting.');
  // The career may have changed since the moderator opened the list.
  if (row.surplus !== surplus) throw new HttpError(409, 'This career changed. Look at the list again.');
  if (!approve) await env.DB.prepare('UPDATE careers SET cleared=-1 WHERE id=?').bind(career).run();
  else await env.DB.batch([
    env.DB.prepare('UPDATE careers SET cleared=?,held=NULL WHERE id=?').bind(row.surplus, career),
    ...post(env, { player: row.player, career, at: row.updated, surplus: row.surplus }, JSON.parse(row.held))]);
  return json({ approved: approve });
}
