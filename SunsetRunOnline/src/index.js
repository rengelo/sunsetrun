// Sunset Run online: accounts, one career per account, and leaderboards.
import * as auth from './auth.js';
import * as boards from './boards.js';
import * as careers from './careers.js';
import * as reviews from './reviews.js';
import { HttpError, json, page } from './http.js';
export { Referee } from './referee.js';

const PRIVACY = `<h1>Privacy</h1><p>You can play Sunset Run without an account. If you sign in, this service stores your itch.io ID, your display name, your career and your scores. It never receives your itch.io password or email address.</p>
<p>Your display name and scores are public on the leaderboards. Nothing is sold or used for advertising. Cloudflare hosts the service and handles your IP address to deliver it.</p>
<p>Open Profile in the game and choose Delete my account to erase everything at once. A career you replace is erased after 30 days.</p>`;

// "*" stands for one or more subdomains, as in https://*.itch.zone
function matcher(list = '') {
  const rules = list.split(/[\s,]+/).filter(Boolean).map(rule =>
    new RegExp('^' + rule.replace(/[.+?^${}()|[\]\\]/g, '\\$&').replace('*', '[a-z0-9.-]+') + '$'));
  return origin => rules.some(rule => rule.test(origin));
}

async function route(request, env, url) {
  const path = url.pathname, at = request.method + ' ' + path;
  const player = () => auth.session(request, env);
  switch (at) {
    case 'GET /': return page('Online', '<h1>Sunset Run</h1><p>This address keeps accounts and leaderboards. <a href="/privacy">Privacy</a></p>');
    case 'GET /privacy': return page('Privacy', PRIVACY);
    case 'GET /auth/start': return auth.start(request, env, url);
    case 'GET /auth/callback': return auth.callback(request, env, url);
    case 'POST /auth/claim': return auth.claim(request, env);
    case 'DELETE /session': {
      const p = await player();
      await env.DB.prepare('DELETE FROM sessions WHERE id=?').bind(p.session).run();
      return json({ signedOut: true });
    }
    case 'GET /me': return boards.me(env, await player());
    case 'PUT /me': return boards.rename(request, env, await player());
    case 'DELETE /me': return boards.remove(env, await player());
    case 'GET /career': return careers.get(env, await player());
    case 'POST /career/take': return careers.take(env, await player());
    case 'PUT /career': return careers.put(request, env, await player());
    case 'GET /careers': return careers.listAside(env, await player());
    case 'GET /admin/reviews': return reviews.list(env, await player());
    case 'POST /admin/review': return reviews.decide(request, env, await player());
    case 'POST /admin/hide': return boards.hide(request, env, await player());
  }
  const [, kind, id] = /^GET \/(boards|players|careers)\/([\w-]{1,40})$/.exec(at) || [];
  if (kind === 'boards') return boards.read(env, id, request.headers.has('Authorization') ? await player().catch(() => null) : null);
  if (kind === 'players') return boards.profile(env, id);
  if (kind === 'careers') return careers.getAside(env, await player(), id);
  throw new HttpError(404, 'Not found.');
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url), origin = request.headers.get('Origin');
    env = { ...env, allowed: matcher(env.GAME_ORIGINS) };
    const cors = origin && env.allowed(origin) ? { 'Access-Control-Allow-Origin': origin, Vary: 'Origin' } : { Vary: 'Origin' };
    if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers: { ...cors,
      'Access-Control-Allow-Methods': 'GET, PUT, POST, DELETE', 'Access-Control-Allow-Headers': 'Authorization, Content-Type', 'Access-Control-Max-Age': '86400' } });
    let response;
    try {
      response = await route(request, env, url);
    } catch (error) {
      const known = error instanceof HttpError;
      if (!known) console.error(error);
      const status = known ? error.status : 500, message = known ? error.message : 'Something went wrong. Try again.';
      response = url.pathname.startsWith('/auth/') && request.method === 'GET'
        ? page('Sign in', '<h1>Not signed in</h1><p>' + message + '</p>', status)
        : json({ error: message, reason: error.reason }, status);
    }
    for (const [name, value] of Object.entries(cors)) response.headers.append(name, value);
    return response;
  },
  async scheduled(event, env) { await careers.clean(env); }
};
