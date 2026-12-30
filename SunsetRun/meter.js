"use strict";
// Test builds only: show the frame rate and what draws it, bottom left during a race.
// F hides it and shows it again. The browser remembers the choice.
(()=>{
 const box=document.createElement('div');
 box.style.cssText='position:fixed;left:8px;bottom:8px;z-index:20;padding:5px 8px;background:#000b;color:#fff;font:12px/1.4 monospace;white-space:pre-wrap;max-width:46vw;pointer-events:none';
 box.hidden=true;document.body.append(box);
 let shown=true;
 try{shown=localStorage.getItem('sunset-run-meter')!=='off'}catch{ /* Private windows may refuse storage. */ }
 window.addEventListener('keydown',e=>{
   if(e.code!=='KeyF'||e.repeat||e.ctrlKey||e.altKey||e.metaKey||e.target.closest?.('input,textarea,select'))return;
   shown=!shown;box.hidden=!race||!shown;
   try{localStorage.setItem('sunset-run-meter',shown?'on':'off')}catch{}
 });
 let gpu='';
 try{
   const probe=document.createElement('canvas');
   probe.addEventListener('webglcontextcreationerror',e=>{gpu='No graphics card access: '+(e.statusMessage||'no reason given')});
   const gl=probe.getContext('webgl'),info=gl.getExtension('WEBGL_debug_renderer_info');
   gpu=gl.getParameter(info?info.UNMASKED_RENDERER_WEBGL:gl.RENDERER);
   gl.getExtension('WEBGL_lose_context')?.loseContext()
 }catch{gpu||='No graphics card access: no reason given'}
 const paint=renderRoad;
 let drawn=0,frames=0,since=0,slowest=0,before=0;
 renderRoad=r=>{const t=performance.now();paint(r);drawn+=performance.now()-t};
 function tick(now){
   requestAnimationFrame(tick);
   const racing=!!race;box.hidden=!racing||!shown;
   if(!racing||now-before>1000){before=since=now;frames=drawn=slowest=0;return}
   frames++;slowest=Math.max(slowest,now-before);before=now;
   if(now-since<1000)return;
   box.textContent=(frames*1000/(now-since)).toFixed(0)+' fps   slowest frame '+slowest.toFixed(0)+' ms   drawing '+(drawn/frames).toFixed(1)+' ms\n'+
     width+'x'+height+'   window '+innerWidth+'x'+innerHeight+' at '+devicePixelRatio.toFixed(2)+'x   '+
     (window===top?'direct':'embedded')+(document.fullscreenElement?' fullscreen':'')+'\n'+(painter?'WebGL   ':'plain canvas   ')+gpu+'\n'+navigator.userAgent.replace(/^.*?\) /,'');
   since=now;frames=drawn=slowest=0
 }
 requestAnimationFrame(tick)
})();
