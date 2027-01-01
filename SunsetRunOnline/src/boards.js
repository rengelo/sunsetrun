import { HttpError, json, now, readJson } from './http.js';
import { cleanName } from './auth.js';
import { COURSE } from './log.js';
import { mine as held, waiting } from './reviews.js';

const TOP = 50;
const TITLE = 'days,hp,cs,at';

function board(kind) {
  if (kind === 'title') return { from: 'titles', where: 'b.hidden=0', order: TITLE, pick: 'days,hp,cs,races,car,at,surplus', bind: [] };
  if (kind === 'earnings') return { from: 'earnings', where: 'b.hidden=0', order: 'owed,at', pick: 'money,races,titles,owed,at', bind: [] };
  const track = ['strip', 'road'].indexOf(kind);
  if (track < 0) throw new HttpError(404, 'No such board.');
  return { from: 'times', where: 'b.hidden=0 AND b.track=? AND b.version=?', order: 'cs,at', pick: 'cs,hp,car,at', bind: [track, COURSE[track]] };
}
const columns = text => text.split(',').map(c => 'b.' + c).join(',');

export async function read(env, kind, player) {
  const b = board(kind);
  const { results } = await env.DB.prepare(
    `SELECT p.id AS player,p.name,${columns(b.pick)} FROM ${b.from} b JOIN players p ON p.id=b.player
     WHERE ${b.where} AND p.hidden=0 ORDER BY ${columns(b.order)} LIMIT ${TOP}`).bind(...b.bind).all();
  // Only a moderator sees the garage check.
  const rows = results.map(({ at, owed, surplus, ...row }, i) => ({ rank: i + 1, ...row, ...(player?.admin && surplus ? { surplus } : {}) }));
  let me = null;
  if (player) {
    me = rows.find(row => row.player === player.id) || null;
    if (!me && !player.hidden) {
      const mine = await env.DB.prepare(`SELECT ${columns(b.pick)} FROM ${b.from} b WHERE ${b.where} AND b.player=?`).bind(...b.bind, player.id).first();
      if (mine) {
        const keys = b.order.split(',');
        const ahead = await env.DB.prepare(
          `SELECT COUNT(*) AS n FROM ${b.from} b JOIN players p ON p.id=b.player WHERE ${b.where} AND p.hidden=0 AND (${columns(b.order)})<(${keys.map(() => '?')})`
        ).bind(...b.bind, ...keys.map(k => mine[k])).first('n');
        const { at, owed, surplus, ...row } = mine;
        me = { rank: ahead + 1, player: player.id, name: player.name, ...row };
      }
    }
  }
  const review = player ? await held(env, player.id, kind, me) : null;
  const reviews = player?.admin ? await waiting(env) : undefined;
  return json({ rows, me, review, reviews }, 200, player ? {} : { 'Cache-Control': 'public, max-age=30' });
}

export async function profile(env, id) {
  const p = await env.DB.prepare('SELECT id,name FROM players WHERE id=? AND hidden=0').bind(id).first();
  if (!p) throw new HttpError(404, 'No such player.');
  return json({ ...p, ...await totals(env, id) });
}
const totals = (env, id) => env.DB.prepare(
  'SELECT COALESCE(SUM(races),0) races,COALESCE(SUM(wins),0) wins,COALESCE(SUM(titles),0) titles,COALESCE(SUM(money),0) money FROM careers WHERE player=?').bind(id).first();
export const me = async (env, p) => json({ id: p.id, name: p.name, admin: !!p.admin, hidden: !!p.hidden, ...await totals(env, p.id) });

export async function rename(request, env, player) {
  const pick = cleanName((await readJson(request, 1000)).name);
  if (!pick) throw new HttpError(400, 'Use 3 to 16 letters, numbers, spaces, dots, dashes or underscores.');
  try {
    await env.DB.prepare('UPDATE players SET name=?,name_key=? WHERE id=?').bind(pick.name, pick.key, player.id).run();
  } catch (error) {
    if (/UNIQUE/.test(error.message)) throw new HttpError(409, 'Another player has this name.', 'name');
    throw error;
  }
  return json({ name: pick.name });
}

export async function remove(env, player) {
  // A copied key alone must not be able to erase an account.
  if (now() - player.since > 15 * 60_000) throw new HttpError(403, 'Sign in again to delete your account.', 'fresh');
  await env.DB.batch(['sessions', 'claims', 'titles', 'times', 'earnings', 'careers'].map(t => env.DB.prepare(`DELETE FROM ${t} WHERE player=?`).bind(player.id))
    .concat(env.DB.prepare('DELETE FROM players WHERE id=?').bind(player.id)));
  return json({ deleted: true });
}

export async function hide(request, env, player) {
  if (!player.admin) throw new HttpError(404, 'Not found.');
  const { what, id, hidden } = await readJson(request, 1000), value = hidden ? 1 : 0;
  if (typeof id !== 'string') throw new HttpError(400, 'Choose a player.');
  if (what === 'player') await env.DB.prepare('UPDATE players SET hidden=? WHERE id=?').bind(value, id).run();
  else {
    const b = board(what);
    await (what === 'title' || what === 'earnings'
      ? env.DB.prepare(`UPDATE ${b.from} SET hidden=? WHERE player=?`).bind(value, id)
      : env.DB.prepare('UPDATE times SET hidden=? WHERE player=? AND track=? AND version=?').bind(value, id, ...b.bind)).run();
  }
  return json({ hidden: !!value });
}
