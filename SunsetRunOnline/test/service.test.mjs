import assert from 'node:assert/strict';
import { createHash, randomBytes } from 'node:crypto';
import { readFileSync, readdirSync } from 'node:fs';
import { after, before, test } from 'node:test';
import { build as bundle } from 'esbuild';
import { Miniflare, Response } from 'miniflare';
import { build as engine } from '../engine.mjs';
import { courseVersion } from '../src/engine.js';
import { drive, game } from './driver.mjs';

const ORIGIN = 'https://html-classic.itch.zone', HOST = 'https://service.test';
const sha = text => createHash('sha256').update(text).digest('base64url');
let mf, db, itch = { users: {}, revoked: [], challenge: {}, down: false };

// Stands in for itch.io, including its check of the PKCE verifier.
async function fakeItch(request) {
  const url = new URL(request.url);
  if (itch.down) return new Response('no', { status: 500 });
  const form = request.method === 'POST' ? new URLSearchParams(await request.text()) : null;
  if (url.pathname === '/oauth/token') {
    const code = form.get('code');
    if (sha(form.get('code_verifier')) !== itch.challenge[code]) return Response.json({ error: 'verifier' }, { status: 400 });
    return Response.json({ access_token: 'itch-' + code, token_type: 'bearer' });
  }
  if (url.pathname === '/profile') return Response.json({ user: itch.users[request.headers.get('Authorization').replace('Bearer itch-', '')] });
  if (url.pathname === '/oauth/revoke') { itch.revoked.push(form.get('token')); return Response.json({}); }
  return new Response('?', { status: 404 });
}

before(async () => {
  const { outputFiles } = await bundle({ entryPoints: ['src/index.js'], bundle: true, format: 'esm', write: false, external: ['cloudflare:workers'] });
  mf = new Miniflare({
    modules: true, script: outputFiles[0].text, compatibilityDate: '2026-08-01',
    d1Databases: ['DB'], durableObjects: { REFEREE: { className: 'Referee', useSQLite: true } },
    bindings: { ITCH_CLIENT_ID: 'client', GAME_ORIGINS: 'https://*.itch.zone' }, outboundService: fakeItch
  });
  db = await mf.getD1Database('DB');
  const schema = readdirSync('migrations').sort().map(f => readFileSync('migrations/' + f, 'utf8')).join('\n').replace(/--.*$/gm, '');
  for (const sql of schema.split(';').filter(s => s.trim())) await db.prepare(sql).run();
});
after(() => mf.dispose());

const ask = (path, options = {}) => mf.dispatchFetch(HOST + path, { redirect: 'manual', ...options });
async function api(key, method, path, body) {
  const answer = await ask(path, { method, headers: { Origin: ORIGIN, ...(key ? { Authorization: 'Bearer ' + key } : {}) }, body: body && JSON.stringify(body) });
  return { status: answer.status, headers: answer.headers, ...(await answer.json()) };
}

let people = 100;
async function windowFor(secret, user, { origin = ORIGIN } = {}) {
  const start = await ask('/auth/start?claim=' + sha(secret) + '&origin=' + encodeURIComponent(origin));
  if (start.status !== 302) return { start };
  const to = new URL(start.headers.get('Location')), cookie = start.headers.get('Set-Cookie').split(';')[0];
  const code = randomBytes(6).toString('hex');
  itch.challenge[code] = to.searchParams.get('code_challenge'); itch.users[code] = user;
  return { start, to, cookie, code, state: to.searchParams.get('state') };
}
async function signIn(username, id = people++) {
  const secret = randomBytes(32).toString('base64url'), w = await windowFor(secret, { id, username });
  const page = await (await ask('/auth/callback?code=' + w.code + '&state=' + w.state, { headers: { Cookie: w.cookie } })).text();
  const word = /class="code">(\w+)</.exec(page)?.[1];
  assert.ok(word, page);
  const { key } = await api(null, 'POST', '/auth/claim', { secret, code: word.toLowerCase() });
  await api(key, 'POST', '/career/take');
  return { key, id, username };
}

// A minimal career file, holding what the service reads.
const STRONG = { ...game.car(5, 0, [2, 2, 2, 1, 2, 2]), final: 3.08, stripped: true };
class Player {
  // Most tests race a car that nobody starts with, so their garage counts as approved unless "checked" is set.
  constructor(login, { start = 0, cash = 450, id = randomBytes(16).toString('hex'), checked = false, cars = [game.firstCar()] } = {}) {
    Object.assign(this, login, { rev: 0, cars, cash, checked, career: { id, start, log: [] } });
  }
  text() { return JSON.stringify({ cash: this.cash, cars: this.cars, spares: [], season: { year: 1973, events: [] }, career: this.career }); }
  async save(extra = {}) {
    const got = await api(this.key, 'PUT', '/career', { rev: this.rev, save: this.text(), ...extra });
    if (got.status === 200) this.rev = got.rev;
    return got;
  }
  // Drive until the result is the one asked for. Police stops are simply lost days.
  async race(r, t, w, { you = STRONG, stake = w === 1 ? 10 : 0, cheat = x => x, wait = 200, car = structuredClone(game.rivals[r][1]) } = {}) {
    const entry = { o: 'S', r, t, w, s: stake, c: you.id, hp: game.stats(you).hp };
    this.career.log.push(entry);
    const began = await this.save({ setup: { you, car, assist: false } });
    if (began.status !== 200) return began;
    assert.ok(Number.isInteger(began.seed), 'seed');
    if (!this.checked) await db.prepare('UPDATE careers SET cleared=1e9 WHERE id=?').bind(this.career.id).run();
    const run = drive({ seed: began.seed, course: t, you, car, stake, r });
    if (run.police) entry.o = 'P';
    else Object.assign(entry, { o: w ? run.win ? 'W' : 'L' : 'T', cs: run.cs, v: courseVersion[t] });
    if (run.win && w === 1) this.cash += stake;
    const proof = run.police ? run.tape : cheat(run.tape, entry);
    await db.prepare("UPDATE careers SET race=json_set(race,'$.at',json_extract(race,'$.at')-?) WHERE id=?").bind(wait * 1000, this.career.id).run();
    return { ...await this.save({ proof }), run, entry, seed: began.seed };
  }
}
const board = async (kind, key) => (await api(key, 'GET', '/boards/' + kind));

test('the service runs the race code that is in the game', () => assert.equal(readFileSync('src/engine.js', 'utf8'), engine()));

test('sign-in', async t => {
  const secret = randomBytes(32).toString('base64url');
  await t.test('sends only the public number and a PKCE challenge', async () => {
    const { to, start } = await windowFor(secret, {});
    assert.equal(to.origin + to.pathname, 'https://itch.io/user/oauth');
    assert.equal(to.searchParams.get('redirect_uri'), HOST + '/auth/callback');
    assert.equal(to.searchParams.get('scope'), 'profile:me');
    assert.match(start.headers.get('Set-Cookie'), /HttpOnly; SameSite=Lax; Secure/);
  });
  await t.test('refuses unknown sites', async () => {
    for (const origin of ['https://evil.example', 'https://itch.zone.evil.example', 'https://evilitch.zone', 'null', ''])
      assert.equal((await windowFor(secret, {}, { origin })).start.status, 400, origin);
  });
  await t.test('refuses another browser, a changed state and a changed cookie', async () => {
    const w = await windowFor(secret, { id: 1, username: 'someone' }), path = '/auth/callback?code=' + w.code + '&state=';
    assert.equal((await ask(path + w.state)).status, 400);
    assert.equal((await ask(path + 'x'.repeat(w.state.length), { headers: { Cookie: w.cookie } })).status, 400);
    assert.equal((await ask(path + w.state, { headers: { Cookie: w.cookie.replace('login=', 'login=A') } })).status, 400);
  });
  await t.test('needs the code shown to the player, and allows five tries', async () => {
    const mine = randomBytes(32).toString('base64url'), w = await windowFor(mine, { id: 2, username: 'coder' });
    const page = await (await ask('/auth/callback?code=' + w.code + '&state=' + w.state, { headers: { Cookie: w.cookie } })).text();
    const word = /class="code">(\w+)</.exec(page)[1];
    for (let i = 0; i < 5; i++) assert.equal((await api(null, 'POST', '/auth/claim', { secret: mine, code: 'AAAAAA' })).status, 403);
    assert.equal((await api(null, 'POST', '/auth/claim', { secret: mine, code: word })).status, 410);
  });
  await t.test('revokes the itch.io key and never stores it', async () => {
    const before = itch.revoked.length; await signIn('revoker');
    assert.equal(itch.revoked.length, before + 1);
    assert.ok(!JSON.stringify((await db.prepare('SELECT * FROM players').all()).results).includes('itch-'));
  });
  await t.test('copes with itch.io being down', async () => {
    itch.down = true;
    const w = await windowFor(secret, { id: 3, username: 'late' });
    assert.equal((await ask('/auth/callback?code=' + w.code + '&state=' + w.state, { headers: { Cookie: w.cookie } })).status, 502);
    itch.down = false;
  });
  await t.test('keeps one profile per itch.io user, with unique names', async () => {
    const a = await signIn('Same_Name', 50), b = await signIn('same-name', 51), again = await signIn('Renamed', 50);
    const [x, y, z] = await Promise.all([a, b, again].map(p => api(p.key, 'GET', '/me')));
    assert.equal(x.id, z.id); assert.notEqual(x.id, y.id); assert.notEqual(x.name.toLowerCase(), y.name.toLowerCase());
    assert.equal((await api(b.key, 'PUT', '/me', { name: 'SAME NAME' })).status, 409);
    for (const name of ['ab', '<b>hi</b>', 'x'.repeat(17), '   ', null]) assert.equal((await api(b.key, 'PUT', '/me', { name })).status, 400);
    assert.equal((await api(b.key, 'PUT', '/me', { name: 'Zé Trovão' })).name, 'Zé Trovão');
  });
  await t.test('signs out', async () => {
    const p = await signIn('leaver'); await api(p.key, 'DELETE', '/session');
    assert.equal((await api(p.key, 'GET', '/me')).status, 401);
    assert.equal((await api('x'.repeat(43), 'GET', '/me')).status, 401);
  });
  await t.test('lets only the game read answers', async () => {
    assert.equal((await ask('/boards/title', { headers: { Origin: ORIGIN } })).headers.get('Access-Control-Allow-Origin'), ORIGIN);
    assert.equal((await ask('/boards/title', { headers: { Origin: 'https://evil.example' } })).headers.get('Access-Control-Allow-Origin'), null);
  });
});

test('a confirmed race reaches the board', async () => {
  const p = new Player(await signIn('racer'));
  const got = await p.race(6, 0, 1);
  assert.equal(got.status, 200); assert.equal(got.unproven, undefined);
  const { rows, me } = await board('strip', p.key);
  assert.equal(me.cs, Math.min(...rows.map(r => r.cs)));
  assert.equal(me.cs, got.entry.cs);
});

test('Cliff Road replays too', async () => {
  const p = new Player(await signIn('climber'));
  let got; do got = await p.race(6, 1, 0); while (got.run.police);
  assert.equal(got.unproven, undefined);
  assert.equal((await board('road', p.key)).me.cs, got.entry.cs);
});

test('cheating', async t => {
  const fresh = async name => new Player(await signIn(name));
  const kept = async p => assert.equal((await board('strip', p.key)).me, null);
  const unproven = async (name, options) => {
    const p = await fresh(name); let got;
    do got = await p.race(6, 0, 1, options); while (got.run?.police);
    assert.equal(got.status, 200, JSON.stringify(got)); assert.match(got.unproven, /does not count/); await kept(p);
    return got;
  };
  await t.test('a better time than the race', () => unproven('faster', { cheat: (tape, e) => { e.cs -= 1; return tape; } }));
  await t.test('no replay', () => unproven('silent', { cheat: () => undefined }));
  await t.test('someone else’s replay', () => unproven('copycat', { cheat: (tape, e) => {
    const other = drive({ seed: 1234, course: 0, you: { ...STRONG, final: 3.55 }, car: game.rivals[6][1], stake: 10, r: 6 }); e.cs = other.cs; return other.tape; } }));
  await t.test('a race that ends too soon', async () => assert.match((await unproven('hasty', { wait: 0 })).unproven, /sooner/));
  await t.test('a race that takes an hour to prepare', () => unproven('sleeper', { wait: 3600 }));
  await t.test('broken replays', async () => {
    for (const [i, tape] of [{ inputs: [[1e9, 64, 0, 0, 0]], shifts: [] }, { inputs: [[1, 640, 0, 0, 0]], shifts: [] }, { inputs: 'x', shifts: [] }, { inputs: [[1.5, 0, 0, 0, 0]], shifts: [] }].entries())
      await unproven('broken' + i, { cheat: () => tape });
  });
  await t.test('a loss reported as a win', async () => {
    const p = await fresh('sore'), weak = game.car(7), strong = game.rivals[12][1]; let got;
    do got = await p.race(12, 0, 1, { you: weak, car: strong, cheat: (tape, e) => { e.o = 'W'; return tape; } }); while (got.run.police);
    assert.match(got.unproven, /does not count/);
  });
  await t.test('impossible cars and weakened rivals', async () => {
    const p = await fresh('tuner');
    const tries = [{ you: { ...STRONG, final: 9 } }, { you: { ...STRONG, mount: [null, null, null, null, { g: 4, l: 2, q: 500 }] } }, { car: game.car(7) }, { car: { ...game.rivals[6][1], health: 20 } }];
    for (const options of tries) { assert.equal((await p.race(6, 0, 1, options)).status, 422); p.career.log.pop(); }
    p.career.log.push({ o: 'S', r: 6, t: 0, w: 1, s: 10, c: 5, hp: 549 });
    assert.equal((await p.save({ setup: { you: STRONG, car: game.rivals[6][1] } })).status, 422);
  });
  await t.test('a second draw of the same start', async () => {
    const p = await fresh('gambler');
    p.career.log.push({ o: 'S', r: 6, t: 0, w: 1, s: 10, c: 5, hp: game.stats(STRONG).hp });
    const setup = { you: STRONG, car: game.rivals[6][1] }, first = await p.save({ setup });
    p.cash++; assert.equal((await p.save({ setup })).seed, first.seed);
    p.career.log.pop(); assert.equal((await p.save()).status, 422);
  });
  await t.test('changed history', async () => {
    const p = await fresh('historian'); await p.race(6, 0, 1); const good = structuredClone(p.career.log);
    for (const change of [{ hp: 300 }, { cs: 2000 }, { o: 'J' }, { r: 7 }]) { p.career.log = [{ ...good[0], ...change }]; assert.equal((await p.save()).status, 422, JSON.stringify(change)); }
    p.career.log = []; assert.equal((await p.save()).status, 422);
    p.career.log = [{ ...good[0] }, { ...good[0], r: 4 }]; assert.equal((await p.save()).status, 422, 'Ray before qualifying');
  });
  await t.test('a career from another account', async () => {
    const a = await fresh('owner'); await a.save();
    const b = new Player(await signIn('thief'), { id: a.career.id });
    assert.equal((await b.save()).status, 403);
  });
  await t.test('a flood of saves', async () => {
    const p = await fresh('flooder'); let status;
    for (let i = 0; i < 32; i++) { p.cash++; ({ status } = await p.save()); }
    assert.equal(status, 429);
  });
  await t.test('a career too large to store', async () => {
    const p = await fresh('hoarder'); p.cars = Array(9000).fill(game.car(0));
    assert.equal((await p.save()).status, 413);
    p.cars = [game.car(0)]; assert.equal((await p.save()).status, 200);
  });
});

test('careers from 30 day seasons', async t => {
  const win = (r, track = 0) => ({ o: 'W', r, t: track, w: 1, s: 10, c: 5, hp: 550, cs: 3000, v: 1 }), filler = { o: 'T', r: 0, t: 0, w: 0, s: 0, c: 5, hp: 550 };
  const quick = [15, 0, 16, 6, 1, 7, 5, 2].flatMap(r => [win(r), win(r, 1)]), ray = { ...win(4) };
  const fill = (log, n) => [...log, ...Array(n - log.length).fill(filler)];
  // [name, log stored by the old game, finished short seasons, log after the update, status]
  for (const [name, old, short, more, status] of [
    ['mid-first', fill([], 18), 0, [filler], 200], ['season-over', fill([], 30), 0, [filler], 200],
    ['long-first', fill(quick, 30), 0, [ray], 200], ['second', fill([], 41), 1, [filler], 200],
    ['reset-wins', fill(quick, 30), 1, [ray], 422], ['too-few', fill([], 75), 0, [filler], 422], ['too-many', fill([], 18), 2, [filler], 422],
    ['old-game', fill(quick, 31), undefined, [filler], 200], ['old-reset', fill(quick, 30), undefined, [ray], 422]
  ]) await t.test(name, async () => {
    const p = new Player(await signIn(name)); p.career.log = structuredClone(old);
    assert.equal((await p.save()).status, 200);
    if (short !== undefined) p.career.short = short;
    p.career.log.push(...more); const got = await p.save();
    assert.equal(got.status, status, JSON.stringify(got));
    if (status === 200 && short !== undefined) {
      p.cash++; assert.equal((await p.save()).status, 200);
      p.career.short++; assert.equal((await p.save()).status, 422, 'the count is fixed');
    }
  });
  await t.test('a new career has 60 day seasons', async () => {
    const p = new Player(await signIn('newcomer')); p.career.short = 0;
    p.career.log = [...fill(quick, 59), ray]; assert.equal((await p.save()).status, 200);
    const q = new Player(await signIn('latecomer')); q.career.short = 0;
    q.career.log = [...fill(quick, 60), ray]; assert.equal((await q.save()).status, 422);
  });
});

test('titles', async t => {
  const order = [15, 0, 16, 6, 1, 7, 5, 2];
  const again = async (p, ...race) => { let got; do { await db.prepare('UPDATE players SET uses=0').run(); got = await p.race(...race); } while (got.run && got.entry.o !== 'W' && p.career.log.length < 59); return got; };
  const qualify = async (p, options) => { for (const r of order) for (const track of [0, 1]) await again(p, r, track, 1, options); };
  const champion = new Player(await signIn('champion'));
  await t.test('a full career ranks by its calendar days', { timeout: 120000 }, async () => {
    await qualify(champion);
    assert.equal((await board('title', champion.key)).me, null);
    await again(champion, 4, 0, 1); const last = await again(champion, 4, 1, 2);
    assert.equal(last.entry.o, 'W', JSON.stringify(champion.career.log.map(e => e.o)));
    const { me } = await board('title', champion.key);
    assert.equal(me.days, champion.career.log.length); assert.ok(me.days >= 18);
    assert.equal(me.hp, game.stats(STRONG).hp); assert.equal(me.cs, last.entry.cs);
    const totals = await api(null, 'GET', '/players/' + me.player);
    assert.equal(totals.titles, 1); assert.equal(totals.money, (champion.career.log.filter(e => e.o === 'W').length - 1) * 10 + 2000);
  });
  await t.test('confirmed winnings rank on the earnings board', async () => {
    const { me, rows } = await board('earnings', champion.key);
    assert.equal(me.money, (champion.career.log.filter(e => e.o === 'W').length - 1) * 10 + 2000);
    assert.equal(me.titles, 1); assert.equal(me.rank, 1); assert.deepEqual(rows.map(r => r.money), rows.map(r => r.money).sort((a, b) => b - a));
    assert.equal(me.owed, undefined);
  });
  await t.test('one unconfirmed win keeps the title off the board', async () => {
    const p = new Player(await signIn('shortcut')), log = structuredClone(champion.career.log);
    p.career.log = log; const got = await p.save();
    assert.equal(got.status, 200); assert.equal((await board('title', p.key)).me, null);
    assert.equal((await board('strip', p.key)).me, null); assert.equal((await board('earnings', p.key)).me, null);
  });
  await t.test('a garage richer than its winnings is flagged for the moderator only', async () => {
    await db.prepare("UPDATE players SET admin=1 WHERE name='champion'").run();
    const { rows } = await board('title', champion.key);
    assert.ok(rows[0].surplus > 0); assert.equal((await board('title')).rows[0].surplus, undefined);
  });
  await t.test('ties go to lower power, then the faster final', async () => {
    const id = async name => (await db.prepare('SELECT id FROM players WHERE name=?').bind(name).first()).id, days = champion.career.log.length;
    for (const [name, hp, cs] of [['racer', 420, 7000], ['climber', 410, 8000], ['tuner', 420, 6900]])
      await db.prepare('INSERT INTO titles (player,career,days,hp,cs,races,car,at) VALUES (?,?,?,?,?,18,5,1)').bind(await id(name), 'x', days, hp, cs).run();
    assert.deepEqual((await board('title')).rows.map(r => r.name), ['climber', 'tuner', 'racer', 'champion']);
  });
  await t.test('the moderator can hide scores, others cannot', async () => {
    const { rows } = await board('title'), victim = rows[0].player, other = await signIn('nosy');
    assert.equal((await api(other.key, 'POST', '/admin/hide', { what: 'title', id: victim, hidden: true })).status, 404);
    await api(champion.key, 'POST', '/admin/hide', { what: 'title', id: victim, hidden: true });
    assert.equal((await board('title')).rows.length, rows.length - 1);
  });
});

test('scores under review', async t => {
  const FIRST = game.firstCar();
  const surplusOf = async p => (await db.prepare('SELECT surplus FROM careers WHERE id=?').bind(p.career.id).first()).surplus;
  // Test runs set a time without needing a win. A police stop sets none.
  const timed = async (p, options) => { let got; do { await db.prepare('UPDATE players SET uses=0').run(); got = await p.race(6, 0, 0, options); } while (got.run?.police); assert.equal(got.status, 200, JSON.stringify(got)); return got; };
  const mod = await signIn('moderator'); await db.prepare("UPDATE players SET admin=1 WHERE name='moderator'").run();
  const list = async () => api(mod.key, 'GET', '/admin/reviews');
  const decide = (row, approve, key = mod.key) => api(key, 'POST', '/admin/review', { career: row.career, surplus: row.surplus, approve });
  const find = (rows, p) => rows.find(r => r.career === p.career.id);
  const make = async (name, options) => new Player(await signIn(name), { checked: true, ...options });

  await t.test('an honest score goes straight to the board', async () => {
    const p = await make('honest'), got = await timed(p, { you: FIRST });
    assert.equal(await surplusOf(p), 0);
    const { me, review } = await board('strip', p.key);
    assert.equal(me.cs, got.entry.cs); assert.equal(review, null); assert.equal(find((await list()).waiting, p), undefined);
  });
  const rich = await make('richer', { cash: 90000 });
  await t.test('a garage richer than its winnings waits, and the player is told', async () => {
    const got = await timed(rich, { you: FIRST }), { me, rows, review } = await board('strip', rich.key);
    assert.equal(me, null); assert.ok(!rows.some(r => r.name === 'richer'));
    assert.deepEqual(review, { cs: got.entry.cs, rejected: false });
    assert.equal((await board('strip')).review, null); assert.equal((await board('strip', rich.key)).reviews, undefined);
    assert.equal((await board('strip', mod.key)).reviews, 1);
    const row = find((await list()).waiting, rich);
    assert.equal(row.name, 'richer'); assert.equal(row.best[0].cs, got.entry.cs); assert.equal(row.best[0].car, FIRST.id); assert.ok(row.surplus > 80000);
  });
  await t.test('only a moderator can see and decide', async () => {
    const row = find((await list()).waiting, rich);
    assert.equal((await api(rich.key, 'GET', '/admin/reviews')).status, 404);
    assert.equal((await decide(row, true, rich.key)).status, 404);
    assert.equal((await api(null, 'GET', '/admin/reviews')).status, 401);
    assert.equal((await decide({ ...row, surplus: 1 }, true)).status, 409);
    assert.equal((await board('strip', rich.key)).me, null);
  });
  await t.test('a rejected score stays hidden through later saves, and can still be approved', async () => {
    await decide(find((await list()).waiting, rich), false);
    rich.cash--; await rich.save(); await timed(rich, { you: FIRST });
    const { me, review } = await board('strip', rich.key), all = await list();
    assert.equal(me, null); assert.equal(review.rejected, true); assert.equal(find(all.waiting, rich), undefined);
    assert.equal((await decide(find(all.rejected, rich), true)).approved, true);
    assert.equal((await board('strip', rich.key)).me.cs, review.cs);
  });
  await t.test('an approved career posts its later scores until the gap grows', async () => {
    let best = (await board('strip', rich.key)).me.cs;
    const { entry } = await timed(rich, { you: { ...FIRST, final: 3.08 } }); best = Math.min(best, entry.cs);
    const after = await board('strip', rich.key); assert.equal(after.me.cs, best); assert.equal(after.review, null);
    rich.cash = 200000; const fast = await timed(rich, { you: STRONG }), next = await board('strip', rich.key);
    assert.ok(fast.entry.cs < best); assert.equal(next.me.cs, best, 'the approved score stays'); assert.equal(next.review.cs, fast.entry.cs);
    await decide(find((await list()).waiting, rich), true);
    assert.equal((await board('strip', rich.key)).me.cs, fast.entry.cs);
  });
  await t.test('a raced car missing from the garage and a negative balance are caught', async () => {
    const p = await make('borrower'); await timed(p, { you: STRONG }); assert.ok(await surplusOf(p) > 2000);
    const q = await make('debtor', { cash: -6000, cars: [STRONG] }); await timed(q, { you: STRONG }); assert.ok(await surplusOf(q) > 2000);
    for (const x of [p, q]) assert.equal((await board('strip', x.key)).me, null);
  });
  await t.test('a stake no rival would offer does not explain a fortune', async () => {
    const p = await make('roller'); let got;
    do { await db.prepare('UPDATE players SET uses=0').run(); p.cars = [FIRST]; p.cash = 450; got = await p.race(0, 0, 1, { you: STRONG, stake: 50000 }); } while (got.entry.o !== 'W');
    await db.prepare('UPDATE careers SET surplus=0 WHERE id=?').bind(p.career.id).run();
    p.cash = 50450; await timed(p, { you: FIRST }); assert.ok(await surplusOf(p) > 45000);
  });
  await t.test('held earnings keep growing, and show once approved', async () => {
    const p = await make('earner', { cash: 90000 }), log = () => p.career.log.filter(e => e.o === 'W').length * 10;
    const win = async () => { const had = log(); while (log() === had) { await db.prepare('UPDATE players SET uses=0').run(); await p.race(15, 0, 1); } };
    await win(); assert.equal((await board('earnings', p.key)).me, null); assert.equal((await board('earnings', p.key)).review.money, 10);
    await win(); assert.equal((await board('earnings', p.key)).review.money, 20);
    const row = find((await list()).waiting, p); assert.equal(row.earnings.money, 20); await decide(row, true);
    assert.equal((await board('earnings', p.key)).me.money, 20);
    await win(); const { me, review } = await board('earnings', p.key); assert.equal(me.money, 30); assert.equal(review, null);
    await api(mod.key, 'POST', '/admin/hide', { what: 'earnings', id: me.player, hidden: true });
    assert.ok(!(await board('earnings')).rows.some(r => r.name === 'earner'));
  });
  await t.test('a won car counts at its own value', async () => {
    // Jo's Marlin is worth under $1,000. It cannot explain a Stingray.
    const p = await make('winner', { cash: 1000 }); let got;
    do { await db.prepare('UPDATE players SET uses=0').run(); p.cars = [FIRST]; got = await p.race(0, 1, 2, { you: STRONG }); } while (got.entry.o !== 'W');
    const won = JSON.parse((await db.prepare('SELECT won FROM careers WHERE id=?').bind(p.career.id).first()).won), day = p.career.log.length - 1;
    assert.equal(won[day], Math.round(game.resale(game.rivals[0][1], true)));
    await db.prepare('UPDATE careers SET surplus=0 WHERE id=?').bind(p.career.id).run();
    p.cars = [FIRST, structuredClone(game.rivals[0][1])]; p.cash = 450; await timed(p, { you: FIRST });
    assert.equal(await surplusOf(p), 0);
    p.cars = [structuredClone(STRONG)]; await timed(p, { you: STRONG });
    assert.ok(await surplusOf(p) > 1500, String(await surplusOf(p)));
  });
});

test('one career on several devices', async t => {
  const a = await signIn('traveller', 900), one = new Player(a);
  await one.save();
  const b = await signIn('traveller', 900), two = new Player(b);
  await t.test('the latest device takes over', async () => {
    one.cash++; const got = await one.save();
    assert.equal(got.status, 409); assert.equal(got.reason, 'device');
    const { career } = await api(b.key, 'GET', '/career');
    assert.equal(career.id, one.career.id);
    Object.assign(two, { career: JSON.parse(career.save).career, rev: career.rev, cash: 777 });
    assert.equal((await two.save()).status, 200);
  });
  await t.test('an old copy cannot overwrite a newer one', async () => {
    await api(a.key, 'POST', '/career/take');
    const got = await one.save(); assert.equal(got.status, 409); assert.equal(got.reason, 'version');
  });
  await t.test('a lost answer can be asked for again', async () => {
    one.rev = two.rev; one.cash = 5; const body = { rev: one.rev, save: one.text() };
    const first = await api(a.key, 'PUT', '/career', body), second = await api(a.key, 'PUT', '/career', body);
    assert.equal(second.status, 200); assert.equal(first.rev, second.rev); one.rev = first.rev;
  });
  await t.test('a replaced career is kept for 30 days and cannot be rewound', async () => {
    await one.race(6, 0, 0); const old = structuredClone(one.career), next = new Player(a);
    assert.equal((await next.save()).status, 409);
    assert.equal((await next.save({ replace: true })).status, 200);
    const { careers } = await api(a.key, 'GET', '/careers');
    assert.equal(careers[0].id, old.id);
    assert.equal(JSON.parse((await api(a.key, 'GET', '/careers/' + old.id)).save).career.id, old.id);
    const rewound = new Player(a, { id: old.id });
    assert.equal((await rewound.save({ replace: true, rev: one.rev })).status, 422);
    await db.prepare('UPDATE careers SET aside=1 WHERE id=?').bind(old.id).run();
    await (await mf.getWorker()).scheduled({ cron: '17 4 * * *' });
    assert.equal((await api(a.key, 'GET', '/careers')).careers.length, 0);
    assert.equal((await rewound.save({ replace: true, rev: one.rev })).status, 422);
  });
});

test('deleting an account erases everything and needs a recent sign-in', async () => {
  const p = new Player(await signIn('goodbye', 950)); await p.race(6, 0, 1);
  const { id } = await api(p.key, 'GET', '/me');
  await db.prepare('UPDATE sessions SET created=created-1800000 WHERE player=?').bind(id).run();
  assert.equal((await api(p.key, 'DELETE', '/me')).status, 403);
  await db.prepare('UPDATE sessions SET created=created+1800000 WHERE player=?').bind(id).run();
  assert.equal((await api(p.key, 'DELETE', '/me')).status, 200);
  for (const table of ['sessions', 'claims', 'careers', 'titles', 'times'])
    assert.equal((await db.prepare(`SELECT COUNT(*) n FROM ${table} WHERE player=?`).bind(id).first()).n, 0, table);
  assert.equal(await db.prepare('SELECT id FROM players WHERE itch_id=950').first(), null);
});
