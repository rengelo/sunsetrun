// Serve only the development files on this machine. Reload to pick up edits.
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';

const types = {html:'text/html; charset=utf-8', js:'text/javascript; charset=utf-8',
  css:'text/css; charset=utf-8', jpg:'image/jpeg', png:'image/png', webp:'image/webp', mp3:'audio/mpeg'};
const port = Number(process.argv[2] || 8050);
const address = 'http://127.0.0.1:' + port;
const server = createServer(async (req,res) => {
  const path = req.url.split('?')[0];
  const file = path === '/' ? 'index.html' : path.slice(1);
  if (!/^(index\.html|(?:assets|src|styles)\/[\w/-]+\.(?:js|css|jpg|png|webp|mp3))$/.test(file)) {
    res.writeHead(404).end();
    return;
  }
  try {
    const data = await readFile(new URL(file,import.meta.url));
    res.setHeader('Content-Type', types[file.split('.').pop()]);
    res.setHeader('Cache-Control', 'no-cache');
    // Audio seeks and loop restarts need byte ranges in development.
    if (file.endsWith('.mp3')) {
      res.setHeader('Accept-Ranges', 'bytes');
      const range = /^bytes=(\d+)-(\d*)$/.exec(req.headers.range || '');
      if (range) {
        const start = Number(range[1]);
        const end = Math.min(Number(range[2] || data.length - 1), data.length - 1);
        if (start > end) {
          res.writeHead(416, {'Content-Range':'bytes */' + data.length}).end();
          return;
        }
        res.writeHead(206, {'Content-Range':'bytes ' + start + '-' + end + '/' + data.length,
          'Content-Length':end - start + 1});
        res.end(data.subarray(start, end + 1));
        return;
      }
    }
    res.setHeader('Content-Length', data.length);
    res.end(data);
  } catch {
    res.writeHead(404).end();
  }
});
server.once('error', async error => {
  if (error.code !== 'EADDRINUSE') throw error;
  // A second launch should point to the running game without stopping it.
  try {
    const response = await fetch(address, {redirect:'error', signal:AbortSignal.timeout(2000)});
    const index = await readFile(new URL('index.html',import.meta.url), 'utf8');
    if (response.ok && await response.text() === index) {
      console.log('Sunset Run is already running. Open ' + address + '/ and refresh.');
      return;
    }
  } catch { /* The other listener may not be an HTTP server. */ }
  console.error('Port ' + port + ' is busy. Try node dev.mjs ' + (port === 8051 ? 8052 : 8051));
  process.exitCode = 1;
});
server.listen(port,'127.0.0.1',() => console.log('Sunset Run at ' + address));
