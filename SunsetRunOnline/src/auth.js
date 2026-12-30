// Sign in with itch.io. The player's itch.io key is used once and revoked.
// The game collects its own key with a secret it made plus the code shown to
// the player, so a sign-in link sent by someone else gives them nothing.
import { HttpError, hash, json, now, page, random, readJson, sameText } from './http.js';

const MINUTE = 60_000, DAY = 86_400_000;
export const SESSION_DAYS = 30;
const LOGIN = 10 * MINUTE;
const CODE = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
const b64 = bytes => btoa(String.fromCharCode(...bytes)).replaceAll('+', '-').replaceAll('/', '_').replaceAll('=', '');
const unb64 = text => Uint8Array.from(atob(text.replaceAll('-', '+').replaceAll('_', '/')), c => c.charCodeAt(0));

const itch = env => ({ site: env.ITCH_SITE || 'https://itch.io', api: env.ITCH_API || 'https://api.itch.io' });

// The service makes its own signing key on first use, so nobody handles one.
async function signingKey(env) {
  const find = () => env.DB.prepare("SELECT value FROM settings WHERE name='login_key'").first('value');
  let value = await find();
  if (!value) {
    await env.DB.prepare("INSERT OR IGNORE INTO settings VALUES ('login_key',?)").bind(random(32)).run();
    value = await find();
  }
  return crypto.subtle.importKey('raw', new TextEncoder().encode(value), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign', 'verify']);
}

export async function start(request, env, url) {
  const claim = url.searchParams.get('claim') || '', origin = url.searchParams.get('origin') || '';
  if (!/^[\w-]{43}$/.test(claim)) throw new HttpError(400, 'Open sign-in from the game.');
  if (!env.allowed(origin)) throw new HttpError(400, 'Open sign-in from the game.');
  if (!env.ITCH_CLIENT_ID) throw new HttpError(503, 'Sign-in is not set up yet.');
  const login = { state: random(24), verifier: random(48), claim, origin, expires: now() + LOGIN };
  const body = b64(new TextEncoder().encode(JSON.stringify(login)));
  const mark = b64(new Uint8Array(await crypto.subtle.sign('HMAC', await signingKey(env), new TextEncoder().encode(body))));
  const to = new URL(itch(env).site + '/user/oauth');
  to.search = new URLSearchParams({
    client_id: env.ITCH_CLIENT_ID, scope: 'profile:me', response_type: 'code', state: login.state,
    redirect_uri: url.origin + '/auth/callback',
    code_challenge: await hash(login.verifier), code_challenge_method: 'S256'
  });
  return new Response(null, { status: 302, headers: {
    Location: to.href, 'Cache-Control': 'no-store', 'Referrer-Policy': 'no-referrer',
    'Set-Cookie': `login=${body}.${mark}; Path=/auth; Max-Age=600; HttpOnly; SameSite=Lax` + (url.protocol === 'https:' ? '; Secure' : '')
  } });
}

async function readLogin(request, env, url) {
  const [body, mark] = (/(?:^|;\s*)login=([\w-]+\.[\w-]+)/.exec(request.headers.get('Cookie') || '')?.[1] || '').split('.');
  const again = () => new HttpError(400, 'This sign-in expired. Close this window and press Sign in again.');
  if (!mark) throw again();
  const good = await crypto.subtle.verify('HMAC', await signingKey(env), unb64(mark), new TextEncoder().encode(body));
  if (!good) throw again();
  const login = JSON.parse(new TextDecoder().decode(unb64(body)));
  if (login.expires < now() || !sameText(login.state, url.searchParams.get('state') || '')) throw again();
  return login;
}

async function itchProfile(env, url, login, code) {
  const { api } = itch(env), form = fields => ({ method: 'POST', body: new URLSearchParams(fields) });
  const failed = () => new HttpError(502, 'itch.io did not answer. Close this window and try again.');
  let key;
  try {
    const answer = await fetch(api + '/oauth/token', form({
      grant_type: 'authorization_code', code, code_verifier: login.verifier,
      redirect_uri: url.origin + '/auth/callback', client_id: env.ITCH_CLIENT_ID
    }));
    key = answer.ok && (await answer.json()).access_token;
    if (!key) throw failed();
    const reply = await fetch(api + '/profile', { headers: { Authorization: 'Bearer ' + key } });
    const user = reply.ok && (await reply.json()).user;
    if (!Number.isInteger(user?.id)) throw failed();
    return { id: user.id, name: String(user.username || '') };
  } catch {
    throw failed();
  } finally {
    if (key) await fetch(api + '/oauth/revoke', form({ token: key, client_id: env.ITCH_CLIENT_ID })).catch(() => {});
  }
}

export function cleanName(text) {
  const name = String(text ?? '').normalize('NFKC').replace(/\s+/g, ' ').trim();
  if (!/^[\p{L}\p{N}](?:[\p{L}\p{M}\p{N} _.-]*)$/u.test(name) || [...name].length < 3 || [...name].length > 16) return null;
  return { name, key: name.toLowerCase().replace(/[ _.-]/g, '') };
}

async function findPlayer(env, user) {
  const find = () => env.DB.prepare('SELECT id,name FROM players WHERE itch_id=?').bind(user.id).first();
  const known = await find();
  if (known) return known;
  const base = [...user.name.replace(/[^\p{L}\p{N}_-]/gu, '')].slice(0, 16).join('');
  for (let i = 0; i < 6; i++) {
    const tail = String(1000 + crypto.getRandomValues(new Uint16Array(1))[0] % 9000);
    const pick = cleanName(i ? ((base.length >= 3 ? base : 'Driver').slice(0, 12) + tail) : base);
    if (!pick) continue;
    await env.DB.prepare('INSERT OR IGNORE INTO players (id,itch_id,name,name_key,created) VALUES (?,?,?,?,?)')
      .bind(random(9), user.id, pick.name, pick.key, now()).run();
    const made = await find();
    if (made) return made;
  }
  throw new HttpError(500, 'Could not create the profile. Try again.');
}

export async function callback(request, env, url) {
  const login = await readLogin(request, env, url);
  const code = url.searchParams.get('code');
  if (!code) throw new HttpError(400, 'Sign-in was cancelled. You can close this window.');
  const player = await findPlayer(env, await itchProfile(env, url, login, code));
  const word = [...crypto.getRandomValues(new Uint8Array(6))].map(n => CODE[n % CODE.length]).join('');
  await env.DB.prepare('INSERT OR REPLACE INTO claims (id,player,code,expires) VALUES (?,?,?,?)')
    .bind(login.claim, player.id, await hash(login.claim + word), now() + LOGIN).run();
  const nonce = random(12), safe = value => JSON.stringify(value).replaceAll('<', '\\u003c');
  return page('Signed in', `<h1>Signed in</h1><p>Go back to Sunset Run. If the game asks for a code, enter:</p><p class="code">${word}</p>
<p>Never give this code to anyone.</p>
<script nonce="${nonce}">if(window.opener){window.opener.postMessage({sunsetRun:'code',code:${safe(word)}},${safe(login.origin)});setTimeout(()=>window.close(),1200)}</script>`,
    200, { nonce, 'Set-Cookie': 'login=; Path=/auth; Max-Age=0' });
}

export async function claim(request, env) {
  const body = await readJson(request, 2000);
  if (!/^[\w-]{43}$/.test(body.secret || '') || typeof body.code !== 'string') throw new HttpError(400, 'Sign in again.');
  const id = await hash(body.secret);
  // Count the attempt before checking it, so parallel guesses share one limit.
  const row = await env.DB.prepare('UPDATE claims SET tries=tries+1 WHERE id=? AND expires>? AND tries<5 RETURNING player,code').bind(id, now()).first();
  if (!row) throw new HttpError(410, 'This sign-in expired. Sign in again.');
  const word = body.code.toUpperCase().replace(/[^A-Z0-9]/g, '');
  if (!sameText(row.code, await hash(id + word))) throw new HttpError(403, 'That code does not match.');
  const used = await env.DB.prepare('DELETE FROM claims WHERE id=? RETURNING id').bind(id).first();
  if (!used) throw new HttpError(410, 'This sign-in expired. Sign in again.');
  const key = random(32), expires = now() + SESSION_DAYS * DAY;
  await env.DB.prepare('INSERT INTO sessions VALUES (?,?,?,?)').bind(await hash(key), row.player, now(), expires).run();
  return json({ key, expires });
}

export async function session(request, env) {
  const key = /^Bearer ([\w-]{43})$/.exec(request.headers.get('Authorization') || '')?.[1];
  const row = key && await env.DB.prepare(
    `SELECT s.id AS session, s.created AS since, p.* FROM sessions s JOIN players p ON p.id=s.player WHERE s.id=? AND s.expires>?`
  ).bind(await hash(key), now()).first();
  if (!row) throw new HttpError(401, 'Sign in again.');
  return row;
}
