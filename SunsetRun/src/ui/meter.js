"use strict";

// The frame rate and what draws it, bottom left during a race. Off until F is
// pressed; F again hides it. Nothing is measured while it is off.
const meter={on:false,box:null,gpu:'',drawn:0,frames:0,since:0,slowest:0,before:0};

function graphicsName(){
 let name='';
 try{
   const probe=document.createElement('canvas');
   probe.addEventListener('webglcontextcreationerror',e=>{name='No graphics card access: '+(e.statusMessage||'no reason given')});
   const gl=probe.getContext('webgl'),info=gl.getExtension('WEBGL_debug_renderer_info');
   name=gl.getParameter(info?info.UNMASKED_RENDERER_WEBGL:gl.RENDERER);
   gl.getExtension('WEBGL_lose_context')?.loseContext()
 }catch{name||='No graphics card access: no reason given'}
 return name
}
function toggleMeter(){
 meter.on=!meter.on;
 if(!meter.on){meter.box.hidden=true;return}
 if(!meter.box){
   meter.box=document.createElement('div');meter.box.id='meter';document.body.append(meter.box);
   meter.gpu=graphicsName();
   // Time the road drawing from the first time the meter opens.
   const paint=renderRoad;
   renderRoad=r=>{
     if(!meter.on)return paint(r);
     const t=performance.now();paint(r);meter.drawn+=performance.now()-t
   }
 }
 meter.before=0;
 showMeter('Measuring');meter.box.hidden=false;
 requestAnimationFrame(tickMeter)
}
function showMeter(speed){
 meter.box.textContent=speed+'\n'+width+'x'+height+'   window '+innerWidth+'x'+innerHeight+' at '+devicePixelRatio.toFixed(2)+'x   '+
   (window===top?'direct':'embedded')+(document.fullscreenElement?' fullscreen':'')+'\n'+(painter?'WebGL   ':'plain canvas   ')+meter.gpu+'\n'+navigator.userAgent.replace(/^.*?\) /,'')
}
let meterFrame=0;
function tickMeter(now){
 cancelAnimationFrame(meterFrame);
 if(!meter.on)return;
 meterFrame=requestAnimationFrame(tickMeter);
 meter.box.hidden=!race;
 if(!race||now-meter.before>1000){meter.before=meter.since=now;meter.frames=meter.drawn=meter.slowest=0;return}
 meter.frames++;meter.slowest=Math.max(meter.slowest,now-meter.before);meter.before=now;
 if(now-meter.since<1000)return;
 showMeter((meter.frames*1000/(now-meter.since)).toFixed(0)+' fps   slowest frame '+meter.slowest.toFixed(0)+' ms   drawing '+(meter.drawn/meter.frames).toFixed(1)+' ms');
 meter.since=now;meter.frames=meter.drawn=meter.slowest=0
}
window.addEventListener('keydown',e=>{
 if(!race||e.code!=='KeyF'||e.repeat||e.ctrlKey||e.altKey||e.metaKey||e.target.closest?.('input,textarea,select'))return;
 toggleMeter()
});
