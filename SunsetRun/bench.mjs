// Frame rate check: node bench.mjs <game folder> <Chrome or Edge program> <label> [iframe]
// Drives both courses by day and night in a separate, empty browser profile.
import {createServer} from 'node:http';import {readFileSync,existsSync,statSync,mkdtempSync,writeFileSync} from 'node:fs';import {spawn} from 'node:child_process';import {join} from 'node:path';import {tmpdir} from 'node:os';
const [dir,chrome,label,framed]=process.argv.slice(2);
const T={html:'text/html',js:'text/javascript',css:'text/css',png:'image/png',jpg:'image/jpeg',webp:'image/webp',mp3:'audio/mpeg'};
const drive=`(async()=>{
 const wait=ms=>new Promise(r=>setTimeout(r,ms));await wait(1200);const out=[];
 let gpu='';try{const g=document.createElement('canvas').getContext('webgl'),x=g.getExtension('WEBGL_debug_renderer_info');gpu=g.getParameter(x.UNMASKED_RENDERER_WEBGL)}catch(e){gpu='none'}
 const old=renderRoad,H=updateHud,A=advance;
 for(const t of [0,1])for(const night of [false,true]){
  state.sound=false;state.pending=null;if(!modal.hidden)closePage();goGarage(false);current().fuel=16;state.season.events.length=0;goDiner();pickRival(parking()[0]);pickTrack(t);pickBet(0);start();
  await wait(200);const r=race;r.night=night;r.patrol=null;resizeRoad();
  let draw=[],gaps=[],prev=0,hud=0,phys=0;
  controls=()=>{const d=r.you,need=t?curvature(d.s+d.v*.36)*d.v**2:0,lim=t?pace(d,.62,.5):60;return {gas:r.time<0?.4:d.v<lim?1:0,brake:d.v>lim+1?1:0,hand:0,steer:Math.max(-1,Math.min(1,(.75*need+((t?0:Math.sign(d.x)*2.3)-d.x)*2.1-d.vy*2)/(d.spec.grip*9.81)-d.angle*1.5))}};
  renderRoad=x=>{const a=performance.now();old(x);const b=performance.now();if(r.time>1){draw.push(b-a);if(prev)gaps.push(a-prev);prev=a}};
  updateHud=(...x)=>{const a=performance.now();H(...x);hud+=performance.now()-a};advance=(...x)=>{const a=performance.now();A(...x);phys+=performance.now()-a};
  while(race===r&&r.time<0)await wait(20);if(race===r&&r.neutral)changeGear(1);
  const end=performance.now()+9000;while(race===r&&performance.now()<end)await wait(50);
  const q=(v,p)=>+(v.sort((a,b)=>a-b)[Math.floor(v.length*p)]||0).toFixed(2);
  out.push({course:t?'Cliff':'Pier',night,frames:gaps.length,fps:+(1000/(gaps.reduce((a,b)=>a+b,0)/gaps.length)).toFixed(1),gap95:q(gaps,.95),drawMid:q(draw,.5),draw95:q(draw,.95),hud:+(hud/draw.length).toFixed(2),phys:+(phys/draw.length).toFixed(2)});
  cancelAnimationFrame(frame);race=null;$('#race')&&0;
 }
 await fetch('/done',{method:'POST',body:JSON.stringify({gpu,size:width+'x'+height,out})})
})()`;
let finish;const done=new Promise(r=>finish=r);
const srv=createServer(async(q,s)=>{const u=new URL(q.url,'http://x');if(u.pathname==='/done'){let b='';for await(const c of q)b+=c;s.end();return finish(JSON.parse(b))}
 if(u.pathname==='/frame'){s.setHeader('content-type','text/html');return s.end('<body style="margin:0"><iframe style="border:0;width:1280px;height:720px" src="http://localhost:'+srv.address().port+'/"></iframe>')}
 if(u.pathname==='/drive.js'){s.setHeader('content-type','text/javascript');return s.end(drive)}
 const f=join(dir,u.pathname==='/'?'index.html':u.pathname);if(!existsSync(f)||!statSync(f).isFile()){s.statusCode=404;return s.end()}
 s.setHeader('content-type',T[f.split('.').pop()]||'text/plain');s.end(u.pathname==='/'?readFileSync(f,'utf8').replace('</body>','<script src="/drive.js"></script></body>').replace(/(<\/html>)?\s*$/,m=>m):readFileSync(f))}).listen(0);
await new Promise(r=>srv.on('listening',r));
const idx=readFileSync(join(dir,'index.html'),'utf8');if(!idx.includes('</body>'))console.error('no body tag');
const args=['--headless=new','--no-first-run','--no-default-browser-check','--mute-audio','--window-size='+(process.env.SIZE||'1280,860'),'--user-data-dir='+mkdtempSync(join(tmpdir(),'srbench-')),...(process.env.EXTRA||'').split(' ').filter(Boolean),'http://127.0.0.1:'+srv.address().port+(framed?'/frame':'/')];
if(/firefox/i.test(chrome))args.splice(0,args.length,'-no-remote','-profile',mkdtempSync(join(tmpdir(),'srbench-')),'http://127.0.0.1:'+srv.address().port+(framed?'/frame':'/')); // Opens a window: hidden Firefox has no graphics card.
const c=spawn(chrome,args,{stdio:'ignore'});
const r=await Promise.race([done,new Promise(r=>setTimeout(()=>r({error:'timeout'}),90000))]);
console.log(label,r.gpu||'',r.size||'',r.error||'');console.table?.(r.out);c.kill();srv.close();setTimeout(()=>process.exit(),300);
