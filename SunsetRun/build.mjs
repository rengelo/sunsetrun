// index.html is the load order for both versions. No package install is needed.
import { readFileSync, mkdirSync, writeFileSync, readdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { resolve } from 'node:path';
import { Script } from 'node:vm';

const root = new URL('./', import.meta.url);
const read = file => readFileSync(new URL(file, root), 'utf8');
const index = read('index.html');
const styleTag = /<link rel="stylesheet" href="(styles\/[\w./-]+\.css)">/g;
const scriptTag = /<script src="(src\/[\w./-]+\.js)"><\/script>/g;
export const scripts = [...index.matchAll(scriptTag)].map(m => m[1]);

function embedAsset(match, file) {
  const ext = file.split('.').pop();
  const type = { jpg:'image/jpeg', jpeg:'image/jpeg', png:'image/png', webp:'image/webp', mp3:'audio/mpeg' }[ext];
  if (!type) throw Error('Unsupported asset ' + file);
  const bytes = readFileSync(new URL(file,root));
  return 'data:' + type + ';base64,' + bytes.toString('base64');
}

export function bundle() {
  const seen = new Set();
  function inline(file, tag) {
    if (seen.has(file)) throw Error('Duplicate include ' + file);
    seen.add(file);
    const code = read(file);
    if (tag === 'script') new Script(code, { filename:file });
    if (code.toLowerCase().includes('</' + tag)) throw Error('Unexpected closing tag in ' + file);
    const text = code.replace(/(?:\.\.\/)?(assets\/[\w/-]+\.\w+)/g, embedAsset);
    return '<' + tag + '>' + text + '</' + tag + '>';
  }

  const output = index.replace(/<script id="offline">.*?<\/script>\n/, '')
    .replace(styleTag, (_, file) => inline(file, 'style'))
    .replace(scriptTag, (_, file) => inline(file, 'script'));
  for (const dir of ['src','styles']) {
    for (const name of readdirSync(new URL(dir + '/', root), {recursive:true})) {
      const file = dir + '/' + name.replaceAll('\\','/');
      if (/\.(js|css)$/.test(file) && !seen.has(file)) throw Error('Add to index.html first: ' + file);
    }
  }
  if (!scripts.length || /<script[^>]+src=|<link rel="stylesheet"|assets\//.test(output))
    throw Error('Unresolved resource in standalone HTML');
  return output;
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const html = bundle();
  mkdirSync(new URL('dist/',root), {recursive:true});
  writeFileSync(new URL('dist/SunsetRun.html',root), html);
  console.log('Built dist/SunsetRun.html (' + Buffer.byteLength(html) + ' bytes)');
}
