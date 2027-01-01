// Test source by default. Only assemble the offline game during a requested release.
import { readFileSync } from 'node:fs';
import { createContext, runInContext } from 'node:vm';
import { bundle, scripts } from './build.mjs';

const read = file => readFileSync(new URL(file,import.meta.url), 'utf8');
const pages = {source: scripts.map(read)};
if (process.argv.includes('--standalone')) {
  pages.standalone = [...bundle().matchAll(/<script>([\s\S]*?)<\/script>/g)].map(m=>m[1]);
  if (scripts.length !== pages.standalone.length) throw Error('Script count differs');
}

function game(chunks) {
  const box = {};
  const ctx = new Proxy({}, {get: (_,key) => (...args) => {
    if (args.some(n => typeof n === 'number' && !Number.isFinite(n))) throw Error('Invalid geometry');
    if (key==='createImageData') return {data:new Uint8ClampedArray(args[0]*args[1]*4)};
    return {addColorStop(){}};
  }});
  function element() {
    return {
      style:{},hidden:true,getContext(){return ctx},addEventListener(){},
      set innerHTML(html) {
        this.html=html;
        for (const match of html.matchAll(/onclick="(.*?)"/g)) new Function(match[1]);
      }
    };
  }
  const world = createContext({
    console, document:{querySelector(k){return box[k]??=element()},querySelectorAll(){return []},
      createElement:element,body:{}},
    localStorage:{getItem(k){return box[k]},setItem(k,v){box[k]=v}},
    Image:class{naturalWidth=1254},window:{addEventListener(){},matchMedia(){return {matches:false}}},location:{hash:'#test'},
    setTimeout(){},clearTimeout(){},cancelAnimationFrame(){},requestAnimationFrame(){},
    innerWidth:1360,innerHeight:768,devicePixelRatio:1,performance
  });
  chunks.forEach((code,i)=>runInContext(code,world,{filename:scripts[i]}));
  return world;
}

for (const [mode,chunks] of Object.entries(pages)) {
  console.log('Testing ' + mode);
  for (const name of ['engines','classifieds','police','music','rivals','top-tier','title','corners','lighting','wheels','textures','landmarks','workshop','betting','starts','finish','cash','summary','economy','vandal440','gameplay','replay','log','about','wreck']) {
    const file = 'tests/' + name + '.js';
    runInContext(read(file),game(chunks),{filename:file});
  }
}
