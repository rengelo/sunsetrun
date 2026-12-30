// Frame cost by part: node profile.mjs <game folder> <Chrome or Edge program> <pier|cliff> <day|night> [rounds]
// Draws the same stretch over and over with one part switched off at a time, taking
// turns every few frames, so heat and other programs affect every part alike.
import {createServer} from 'node:http';import {readFileSync,existsSync,statSync,mkdtempSync} from 'node:fs';import {spawn} from 'node:child_process';import {join} from 'node:path';import {tmpdir} from 'node:os';
const [dir,chrome,course='cliff',light='night',rounds='4']=process.argv.slice(2);
const T={js:'text/javascript',css:'text/css',png:'image/png',jpg:'image/jpeg',webp:'image/webp',mp3:'audio/mpeg'};
const drive=`(async()=>{
 const wait=ms=>new Promise(r=>setTimeout(r,ms)),next=()=>new Promise(requestAnimationFrame);await wait(1200);
 let gpu='none';try{const g=document.createElement('canvas').getContext('webgl');gpu=g.getParameter(g.getExtension('WEBGL_debug_renderer_info').UNMASKED_RENDERER_WEBGL)}catch{}
 const t=${course==='cliff'?1:0},night=${light==='night'};
 state.sound=false;goGarage(false);current().fuel=16;state.season.events.length=0;goDiner();pickRival(parking()[0]);pickTrack(t);pickBet(0);start();
 await wait(150);cancelAnimationFrame(frame);const r=race;r.night=night;r.patrol=null;resizeRoad();r.time=0;r.neutral=false;r.launchPending=true;r.auto=true;
 for(let i=0;i<1300&&!r.finish;i++){const d=r.you,need=t?curvature(d.s+d.v*.36)*d.v**2:0,lim=t?pace(d,.62,.5):60;
  advance(r,1/120,{gas:d.v<lim?1:0,brake:d.v>lim+1?1:0,hand:0,steer:Math.max(-1,Math.min(1,(.75*need+((t?0:Math.sign(d.x)*2.3)-d.x)*2.1-d.vy*2)/(d.spec.grip*9.81)-d.angle*1.5))})}
 const s0=r.you.s,c0=r.cpu.s=s0+14,none=()=>{};let swap=false;const copies=new Map(),P=CanvasRenderingContext2D.prototype,D=P.drawImage;
 P.drawImage=function(im,...a){if(swap&&im instanceof ImageBitmap){let c=copies.get(im);if(!c){c=surface(im.width,im.height);D.call(c.getContext('2d'),im,0,0);copies.set(im,c)}im=c}return D.call(this,im,...a)};
 const TV=terrainView,DS=drawScene,RB=railBatch,meters=$('#meters'),W=width,H=height;
 const only=back=>()=>{drawScene=(...a)=>{if(a[4]!==back)DS(...a)};return ()=>drawScene=DS};
 const off={
  base:()=>none,
  everything:()=>{const f=renderRoad;renderRoad=none;return ()=>renderRoad=f},
  objects:()=>{const f=drawRoadObjects;drawRoadObjects=none;return ()=>drawRoadObjects=f},
  'mirror scene':only(true),'main scene':only(false),
  'mirror frame':()=>{const f=drawMirror;drawMirror=none;return ()=>drawMirror=f},
  'both cars':()=>{const f=chaseCar,q=reflectedCar;chaseCar=reflectedCar=none;return ()=>{chaseCar=f;reflectedCar=q}},
  'palms poles shrubs':()=>{const f=queueScenery;queueScenery=none;return ()=>queueScenery=f},
  landscape:()=>{const f=drawLandscapeItem;drawLandscapeItem=none;return ()=>drawLandscapeItem=f},
  rails:()=>{railBatch=(...a)=>({...RB(...a),add:none});return ()=>railBatch=RB},
  'hill clips':()=>{terrainView=(...a)=>({...TV(...a),clip:g=>g.save()});return ()=>terrainView=TV},
  'hill ground':()=>{terrainView=(...a)=>({...TV(...a),paint:none});return ()=>terrainView=TV},
  sky:()=>{const f=sky,q=mirrorSky;sky=mirrorSky=none;return ()=>{sky=f;mirrorSky=q}},
  'head beam':()=>{const f=beams44;beams44=none;return ()=>beams44=f},
  glows:()=>{const f=bloom44;bloom44=none;return ()=>bloom44=f},
  'gauge shadow':()=>{meters.style.filter='none';return ()=>meters.style.filter=''},
  gauges:()=>{meters.style.visibility='hidden';return ()=>meters.style.visibility=''},
  'image copies on the card':()=>{swap=true;return ()=>swap=false},
 };
 const got={};for(const k in off)got[k]={ms:[],js:[],gain:[]};let hud=0;
 const mid=v=>[...v].sort((a,b)=>a-b)[v.length>>1];
 async function block(name){
  const back=off[name](),gaps=[],js=[];let prev=0;
  for(let i=0;i<26;i++){
   await next();const now=performance.now();if(i>5)gaps.push(now-prev);prev=now;
   r.you.s=s0+(i%26)*1.1;r.cpu.s=c0+(i%26)*1.1;r.you.rpm=3000+i*90;renderRoad(r);js.push(performance.now()-now);
   if(now-hud>45){updateHud();hud=now}
  }
  back();return {ms:gaps.reduce((a,b)=>a+b)/gaps.length,js:mid(js)}
 }
 const spin=()=>{const a=performance.now();let x=1;for(let i=0;i<3e6;i++)x=Math.sin(x)+1.1;return performance.now()-a+(x>9?1:0)};
 const pace0=[];await block('image copies on the card');
 for(let k=0;k<${+rounds};k++){
  pace0.push(+spin().toFixed(0));let last=await block('base');
  for(const name in off){if(name==='base')continue;const v=await block(name),then=await block('base'),g=got[name];
   g.ms.push(v.ms);g.js.push(v.js);g.gain.push((last.ms+then.ms)/2-v.ms);got.base.ms.push(then.ms);got.base.js.push(then.js);last=then}
 }
 const out=Object.entries(got).map(([part,v])=>({off:part,ms:+mid(v.ms).toFixed(1),script:+mid(v.js).toFixed(1),saves:v.gain.length?+mid(v.gain).toFixed(1):'',each:v.gain.map(x=>x.toFixed(1)).join(' ')}));
 await fetch('/done',{method:'POST',body:JSON.stringify({gpu,size:W+'x'+H,pace0,out})})
})().catch(e=>fetch('/done',{method:'POST',body:JSON.stringify({error:e.stack})}))`;
let finish;const done=new Promise(r=>finish=r);
const srv=createServer(async(q,s)=>{const u=new URL(q.url,'http://x');if(u.pathname==='/done'){let b='';for await(const c of q)b+=c;s.end();return finish(JSON.parse(b))}
 if(u.pathname==='/drive.js'){s.setHeader('content-type','text/javascript');return s.end(drive)}
 const f=join(dir,u.pathname==='/'?'index.html':u.pathname);if(!existsSync(f)||!statSync(f).isFile()){s.statusCode=404;return s.end()}
 s.setHeader('content-type',u.pathname==='/'?'text/html':T[f.split('.').pop()]||'text/plain');s.end(u.pathname==='/'?readFileSync(f,'utf8').replace('</body>','<script src="/drive.js"></script></body>'):readFileSync(f))}).listen(0,'127.0.0.1');
await new Promise(r=>srv.on('listening',r));
const c=spawn(chrome,['--headless=new','--no-first-run','--no-default-browser-check','--mute-audio','--disable-gpu-vsync','--disable-frame-rate-limit','--window-size='+(process.env.SIZE||'1280,860'),'--user-data-dir='+mkdtempSync(join(tmpdir(),'srprof-')),...(process.env.EXTRA||'').split(' ').filter(Boolean),'http://127.0.0.1:'+srv.address().port+'/'],{stdio:'ignore'});
const r=await Promise.race([done,new Promise(r=>setTimeout(()=>r({error:'timeout'}),240000))]);
console.log(course,light,r.gpu||'',r.size||'','processor check ms',String(r.pace0),r.error||'');if(r.out)console.table(r.out);c.kill();srv.close();setTimeout(()=>process.exit(),300);
