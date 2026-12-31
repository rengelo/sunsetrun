// Run the service on this computer with a stand-in for itch.io. Nothing leaves
// the machine. Then open the game with node dev.mjs and add
// ?service=http://127.0.0.1:8787 to its address.
import { createHash } from 'node:crypto';
import { readFileSync, readdirSync } from 'node:fs';
import { createServer } from 'node:http';
import { build } from 'esbuild';
import { Miniflare } from 'miniflare';

export async function local({ port = 8787, itchPort = 8788, game = 'http://127.0.0.1:8050', persist } = {}) {
  const codes = new Map(), itch = 'http://127.0.0.1:' + itchPort;
  const fake = createServer(async (req, res) => {
    const url = new URL(req.url, itch), send = (data, status = 200) => { res.writeHead(status, { 'Content-Type': 'application/json' }); res.end(JSON.stringify(data)); };
    if (url.pathname === '/user/oauth') {
      const q = url.searchParams, name = q.get('as');
      if (!name) {
        res.setHeader('Content-Type', 'text/html');
        return res.end(`<h1>Stand-in for itch.io</h1><form>${[...q].map(([k, v]) => `<input type="hidden" name="${k}" value="${v.replaceAll('"', '')}">`).join('')}<input name="as" value="tester"> <button>Approve</button></form>`);
      }
      const code = Math.random().toString(36).slice(2);
      codes.set(code, { name, challenge: q.get('code_challenge') });
      res.writeHead(302, { Location: q.get('redirect_uri') + '?code=' + code + '&state=' + q.get('state') });
      return res.end();
    }
    let body = ''; for await (const part of req) body += part;
    const form = new URLSearchParams(body);
    if (url.pathname === '/oauth/token') {
      const c = codes.get(form.get('code'));
      const good = c && createHash('sha256').update(form.get('code_verifier')).digest('base64url') === c.challenge;
      return good ? send({ access_token: c.name, token_type: 'bearer' }) : send({}, 400);
    }
    if (url.pathname === '/profile') {
      const name = req.headers.authorization.slice(7);
      return send({ user: { id: parseInt(createHash('md5').update(name).digest('hex').slice(0, 8), 16), username: name } });
    }
    send({});
  }).listen(itchPort, '127.0.0.1');
  const { outputFiles } = await build({ entryPoints: [new URL('../src/index.js', import.meta.url).pathname], bundle: true, format: 'esm', write: false, external: ['cloudflare:workers'] });
  const mf = new Miniflare({ modules: true, script: outputFiles[0].text, compatibilityDate: '2026-08-01', host: '127.0.0.1', port,
    d1Databases: ['DB'], d1Persist: persist, durableObjects: { REFEREE: { className: 'Referee', useSQLite: true } },
    bindings: { ITCH_CLIENT_ID: 'local', ITCH_SITE: itch, ITCH_API: itch, GAME_ORIGINS: game } });
  const db = await mf.getD1Database('DB');
  const folder = new URL('../migrations/', import.meta.url);
  const schema = readdirSync(folder).sort().map(f => readFileSync(new URL(f, folder), 'utf8')).join('\n').replace(/--.*$/gm, '');
  if (!await db.prepare("SELECT 1 FROM sqlite_master WHERE name='players'").first()) for (const sql of schema.split(';').filter(s => s.trim())) await db.prepare(sql).run();
  await mf.ready;
  return { db, stop: async () => { fake.close(); await mf.dispose(); } };
}
if (process.argv[1] === new URL(import.meta.url).pathname) { await local(); console.log('Service at http://127.0.0.1:8787'); }
