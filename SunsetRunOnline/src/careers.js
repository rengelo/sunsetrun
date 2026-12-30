// One active career per account. "rev" stops two copies from overwriting each
// other, and "device" makes the latest device the only one that saves.
import { HttpError, json, now, readJson } from './http.js';
import { BadLog, COURSE, continues, readLog } from './log.js';

const LIMIT = 400_000, KEEP = 30 * 86_400_000, PER_MINUTE = 30;

const answer = (player, row) => ({
  career: row && { id: row.id, rev: row.rev, save: row.save, updated: row.updated },
  device: player.device === player.session
});
const active = (env, player) => player.career
  ? env.DB.prepare('SELECT * FROM careers WHERE id=? AND player=?').bind(player.career, player.id).first() : null;

export async function get(env, player) { return json(answer(player, await active(env, player))); }

export async function take(env, player) {
  await env.DB.prepare('UPDATE players SET device=? WHERE id=?').bind(player.session, player.id).run();
  player.device = player.session;
  return get(env, player);
}

export async function listAside(env, player) {
  const { results } = await env.DB.prepare(
    'SELECT id,races,wins,titles,updated,aside FROM careers WHERE player=? AND aside IS NOT NULL AND save IS NOT NULL ORDER BY aside DESC').bind(player.id).all();
  return json({ careers: results.map(c => ({ ...c, until: c.aside + KEEP })) });
}
export async function getAside(env, player, id) {
  const row = await env.DB.prepare('SELECT save FROM careers WHERE id=? AND player=? AND save IS NOT NULL').bind(id, player.id).first();
  if (!row) throw new HttpError(404, 'This career is no longer stored.');
  return json({ save: row.save });
}

async function limit(env, player) {
  const minute = Math.floor(now() / 60_000);
  const row = await env.DB.prepare(
    'UPDATE players SET uses=CASE WHEN window=?1 THEN uses+1 ELSE 1 END, window=?1 WHERE id=?2 AND (window<>?1 OR uses<?3) RETURNING uses'
  ).bind(minute, player.id, PER_MINUTE).first();
  if (!row) throw new HttpError(429, 'Too many saves. Trying again shortly.', 'slow');
}

function parse(text) {
  let data;
  if (typeof text === 'string') try { data = JSON.parse(text); } catch { /* reported below */ }
  const career = data?.career;
  if (!career || !/^[\w-]{16,40}$/.test(career.id || '') || !Array.isArray(career.log)) throw new HttpError(400, 'Unreadable career.');
  return { id: career.id, start: career.start, log: career.log };
}

const refuse = message => new HttpError(409, message, 'version');
const date = (start, i) => 'June ' + ((start + i) % 30 + 1) + ', ' + (1973 + Math.floor((start + i) / 30));

export async function put(request, env, player) {
  const body = await readJson(request, LIMIT);
  if (player.device !== player.session) throw new HttpError(409, 'This career is open on another device.', 'device');
  await limit(env, player);
  const next = parse(body.save), time = now();
  const stored = await env.DB.prepare('SELECT player,rev,save,log,proven,race,surplus,updated FROM careers WHERE id=?').bind(next.id).first();
  if (stored && stored.player !== player.id) throw new HttpError(403, 'This career belongs to another account.', 'owner');
  let race = stored?.race ? JSON.parse(stored.race) : null;
  // The answer to an earlier save was lost on the way. Repeat it.
  if (stored && next.id === player.career && stored.rev === body.rev + 1 && stored.save === body.save)
    return json({ rev: stored.rev, updated: stored.updated, seed: race?.seed });
  if (next.id === player.career ? stored && stored.rev !== body.rev : player.career && !body.replace) throw refuse('Your account has another version of this career.');

  const proven = new Set(stored ? JSON.parse(stored.proven) : []);
  let score, unproven, surplus = stored?.surplus || 0;
  const referee = () => env.REFEREE.get(env.REFEREE.idFromName(player.id));
  const last = next.log.length - 1;
  try {
    readLog(next);
    if (stored) continues(JSON.parse(stored.log), next);
    if (race && next.log[race.day].o !== 'S') {
      const entry = next.log[race.day];
      if (entry.cs !== undefined) {
        const { ok, why } = await referee().judge({ entry, setup: race.setup, seed: race.seed, tape: body.proof, elapsed: time - race.at });
        if (ok) proven.add(race.day);
        else unproven = 'Your race on ' + date(next.start, race.day) + ' ' + why + ', so it does not count for the leaderboards.';
      }
      race = null;
    }
    // Only a start the service has not seen before gets a seed, so it cannot be drawn again.
    if (body.setup && next.log[last]?.o === 'S' && !race && !(stored && JSON.parse(stored.log).log.length > last)) {
      const seen = await referee().inspect({ entry: next.log[last], setup: body.setup, log: next.log, save: body.save });
      if (seen.error) throw new HttpError(422, seen.error, 'log');
      surplus = Math.max(surplus, seen.surplus);
      race = { day: last, seed: crypto.getRandomValues(new Uint32Array(1))[0], at: time, setup: seen.setup };
    }
    score = readLog(next, proven);
  } catch (error) {
    if (error instanceof BadLog) throw new HttpError(422, error.message, 'log');
    throw error;
  }

  const rev = (stored?.rev || 0) + 1, log = JSON.stringify({ start: next.start, log: next.log });
  // The revision in the condition decides a race between two requests.
  const saved = await env.DB.prepare(
    `INSERT INTO careers (id,player,rev,save,log,races,wins,titles,money,updated,proven,race,surplus) VALUES (?1,?2,?3,?4,?5,?6,?7,?8,?9,?10,?11,?12,?13)
     ON CONFLICT(id) DO UPDATE SET rev=?3,save=?4,log=?5,races=?6,wins=?7,titles=?8,money=?9,updated=?10,proven=?11,race=?12,surplus=?13,aside=NULL
     WHERE careers.player=?2 AND careers.rev=?3-1 RETURNING rev`
  ).bind(next.id, player.id, rev, body.save, log, score.races, score.wins, score.titles, score.money, time, JSON.stringify([...proven]), race && JSON.stringify(race), surplus).first();
  if (!saved) throw refuse('Your account has another version of this career.');

  const work = [];
  if (player.career !== next.id) {
    if (player.career) work.push(env.DB.prepare('UPDATE careers SET aside=? WHERE id=?').bind(time, player.career));
    work.push(env.DB.prepare('UPDATE players SET career=? WHERE id=?').bind(next.id, player.id));
  }
  // Scores come from the whole log each time, so a missed write repairs itself.
  const { title, best } = score;
  if (title) work.push(env.DB.prepare(
    `INSERT INTO titles (player,career,days,hp,cs,races,car,at,surplus) VALUES (?,?,?,?,?,?,?,?,?)
     ON CONFLICT(player) DO UPDATE SET career=excluded.career,days=excluded.days,hp=excluded.hp,cs=excluded.cs,races=excluded.races,car=excluded.car,at=excluded.at,surplus=excluded.surplus
     WHERE (excluded.days,excluded.hp,excluded.cs)<(titles.days,titles.hp,titles.cs)`
  ).bind(player.id, next.id, title.days, title.hp, title.cs, title.races, title.car, time, surplus));
  best.forEach((run, track) => { if (run) work.push(env.DB.prepare(
    `INSERT INTO times (player,track,version,cs,hp,car,at) VALUES (?,?,?,?,?,?,?)
     ON CONFLICT(player,track,version) DO UPDATE SET cs=excluded.cs,hp=excluded.hp,car=excluded.car,at=excluded.at WHERE excluded.cs<times.cs`
  ).bind(player.id, track, COURSE[track], run.cs, run.hp, run.car, time)); });
  if (work.length) await env.DB.batch(work);
  return json({ rev, updated: time, seed: race?.seed, unproven });
}

export async function clean(env) {
  await env.DB.batch([
    env.DB.prepare('UPDATE careers SET save=NULL WHERE aside<? AND save IS NOT NULL').bind(now() - KEEP),
    env.DB.prepare('DELETE FROM sessions WHERE expires<?').bind(now()),
    env.DB.prepare('DELETE FROM claims WHERE expires<?').bind(now())
  ]);
}
