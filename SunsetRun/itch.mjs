// Pack the game for itch.io: node itch.mjs [label]
// A label makes a test version, which shows a frame meter during races. It also
// makes the same version as a single HTML file, to compare playing it directly.
// Players download the split files, which are smaller than the single HTML.
import { existsSync, mkdirSync, readFileSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import { crc32, deflateRawSync } from 'node:zlib';
import { bundle } from './build.mjs';

const root = new URL('./', import.meta.url), label = process.argv[2];
const single = bundle(); // Refuses missing includes and broken scripts.
const meter = readFileSync(new URL('meter.js', root), 'utf8');
const mark = html => html.replaceAll(/BUILD \d+/g, label.toUpperCase()).replace(/Build \d+/, label)
  .replace(/<\/body>(?![\s\S]*<\/body>)/, () => '<script>' + meter + '</script></body>');
const list = folder => readdirSync(new URL(folder + '/', root), { recursive: true })
  .map(name => folder + '/' + name.replaceAll('\\', '/')).filter(file => statSync(new URL(file, root)).isFile()).sort();
const code = ['index.html', ...list('src'), ...list('styles')];
const text = code.map(file => readFileSync(new URL(file, root), 'utf8')).join('\n');
const assets = list('assets').filter(file => text.includes(file));

// itch-art holds smaller WebP copies of the PNG art, only for this download.
// The car sheets are exact copies; the drivers are compressed a little.
const small = file => file.replace(/^assets\/(.*)\.png$/, 'itch-art/$1.webp');
const swapped = assets.filter(file => small(file) !== file && existsSync(new URL(small(file), root)));
const parts = [], central = [];
let offset = 0;
for (let file of [...code, ...assets]) {
  const smaller = swapped.includes(file);
  let data = readFileSync(new URL(smaller ? small(file) : file, root));
  if (smaller) file = file.replace('.png', '.webp');
  if (code.includes(file)) data = Buffer.from(swapped.reduce((text, png) => text.replaceAll(png, png.replace('.png', '.webp')), data.toString('utf8')));
  if (file === 'index.html') {
    let html = data.toString('utf8').replace(/<script id="offline">.*?<\/script>\r?\n/, '');
    if (label) html = mark(html);
    data = Buffer.from(html);
  }
  const packed = deflateRawSync(data, { level: 9 }), name = Buffer.from(file), head = Buffer.alloc(26);
  head.writeUInt16LE(20, 0); head.writeUInt16LE(0x800, 2); head.writeUInt16LE(8, 4); head.writeUInt16LE(0x21, 8);
  head.writeUInt32LE(crc32(data), 10); head.writeUInt32LE(packed.length, 14); head.writeUInt32LE(data.length, 18); head.writeUInt16LE(name.length, 22);
  parts.push(Buffer.from('PK\x03\x04'), head, name, packed);
  const tail = Buffer.alloc(14); tail.writeUInt32LE(offset, 10);
  central.push(Buffer.from('PK\x01\x02'), Buffer.from([20, 0]), head, tail, name);
  offset += 30 + name.length + packed.length;
}
const index = Buffer.concat(central), end = Buffer.alloc(18), count = code.length + assets.length;
end.writeUInt16LE(count, 4); end.writeUInt16LE(count, 6); end.writeUInt32LE(index.length, 8); end.writeUInt32LE(offset, 12);
const zip = Buffer.concat([...parts, index, Buffer.from('PK\x05\x06'), end]);
const out = new URL('../Builds/', root), name = 'SunsetRun-itch' + (label ? '-' + label.replace(/\W+/g, '-') : '') + '.zip';
mkdirSync(out, { recursive: true });
writeFileSync(new URL(name, out), zip);
if (label) writeFileSync(new URL(name.replace('.zip', '-direct.html'), out), mark(single));
console.log('Built Builds/' + name + ': ' + count + ' files, ' + (zip.length / 1e6).toFixed(1) + ' MB');
