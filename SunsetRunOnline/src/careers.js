// One active career per account. "rev" stops two copies from overwriting each
// other, and "device" makes the latest device the only one that saves.
import { HttpError, json, now, readJson } from './http.js';
import { BadLog, continues, readLog, seasonOf } from './log.js';
import { better, post } from './reviews.js';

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
  return { id: career.id, start: career.start, short: career.short, log: career.log };
}

const refuse = message => new HttpError(409, message, 'version');
// The game's calendar: race days run from July 1.
const date = (career, i) => {
  const { season, first } = seasonOf(career.start + i, career.short), n = career.start + i - first;
  return (n < 31 ? 'July ' + (n + 1) : 'August ' + (n - 30)) + ', ' + (1973 + season);
};

export async function put(request, env, player) {
  const body = await readJson(request, LIMIT);
  if (player.device !== player.session) throw new HttpError(409, 'This career is open on another device.', 'device');
  await limit(env, player);
  const next = parse(body.save), time = now();
  const stored = await env.DB.prepare('SELECT player,rev,save,log,proven,race,surplus,won,cleared,updated FROM careers WHERE id=?').bind(next.id).first();
  if (stored && stored.player !== player.id) throw new HttpError(403, 'This career belongs to another account.', 'owner');
  let race = stored?.race ? JSON.parse(stored.race) : null;
  // The answer to an earlier save was lost on the way. Repeat it.
  if (stored && next.id === player.career && stored.rev === body.rev + 1 && stored.save === body.save)
    return json({ rev: stored.rev, updated: stored.updated, seed: race?.seed });
  if (next.id === player.career ? stored && stored.rev !== body.rev : player.career && !body.replace) throw refuse('Your account has another version of this career.');

  const proven = new Set(stored ? JSON.parse(stored.proven) : []);
  const won = stored ? JSON.parse(stored.won) : {};
  let score, unproven, surplus = stored?.surplus || 0;
  const referee = () => env.REFEREE.get(env.REFEREE.idFromName(player.id));
  const last = next.log.length - 1;
  try {
    readLog(next);
    if (stored) continues(JSON.parse(stored.log), next);
    if (race && next.log[race.day].o !== 'S') {
      const entry = next.log[race.day];
      if (entry.o === 'W' && entry.w === 2 && race.prize) won[race.day] = race.prize;
      if (entry.cs !== undefined) {
        const { ok, why } = await referee().judge({ entry, setup: race.setup, seed: race.seed, tape: body.proof, elapsed: time - race.at });
        if (ok) proven.add(race.day);
        else unproven = 'Your race on ' + date(next, race.day) + ' ' + why + ', so it does not count for the leaderboards.';
      }
      race = null;
    }
    // Only a start the service has not seen before gets a seed, so it cannot be drawn again.
    if (body.setup && next.log[last]?.o === 'S' && !race && !(stored && JSON.parse(stored.log).log.length > last)) {
      const seen = await referee().inspect({ entry: next.log[last], setup: body.setup, log: next.log, save: body.save, won });
      if (seen.error) throw new HttpError(422, seen.error, 'log');
      surplus = Math.max(surplus, seen.surplus);
      race = { day: last, seed: crypto.getRandomValues(new Uint32Array(1))[0], at: time, setup: seen.setup, prize: seen.prize };
    }
    score = readLog(next, proven);
  } catch (error) {
    if (error instanceof BadLog) throw new HttpError(422, error.message, 'log');
    throw error;
  }

  // A garage richer than its winnings keeps the scores off the boards until a moderator has looked.
  const flagged = surplus > Math.max(0, stored?.cleared || 0);
  const held = flagged ? await better(env, player.id, score) : null;

  const rev = (stored?.rev || 0) + 1, log = JSON.stringify({ start: next.start, short: next.short, log: next.log });
  // The revision in the condition decides a race between two requests.
  const saved = await env.DB.prepare(
    `INSERT INTO careers (id,player,rev,save,log,races,wins,titles,money,updated,proven,race,surplus,won,held) VALUES (?1,?2,?3,?4,?5,?6,?7,?8,?9,?10,?11,?12,?13,?14,?15)
     ON CONFLICT(id) DO UPDATE SET rev=?3,save=?4,log=?5,races=?6,wins=?7,titles=?8,money=?9,updated=?10,proven=?11,race=?12,surplus=?13,won=?14,held=?15,aside=NULL
     WHERE careers.player=?2 AND careers.rev=?3-1 RETURNING rev`
  ).bind(next.id, player.id, rev, body.save, log, score.races, score.wins, score.titles, score.money, time, JSON.stringify([...proven]), race && JSON.stringify(race), surplus, JSON.stringify(won), held && JSON.stringify(held)).first();
  if (!saved) throw refuse('Your account has another version of this career.');

  const work = [];
  if (player.career !== next.id) {
    if (player.career) work.push(env.DB.prepare('UPDATE careers SET aside=? WHERE id=?').bind(time, player.career));
    work.push(env.DB.prepare('UPDATE players SET career=? WHERE id=?').bind(next.id, player.id));
  }
  // Scores come from the whole log each time, so a missed write repairs itself.
  if (!flagged) work.push(...post(env, { player: player.id, career: next.id, at: time, surplus }, score));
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
