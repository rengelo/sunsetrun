"use strict";

// Keep the original MP3s in the project. The offline build embeds them here.
const musicFiles={
 title:'assets/music/ignition.mp3',
 workbay:'assets/music/after-hours.mp3',
 diner:'assets/music/blue-plate.mp3',
 victory:'assets/music/victory.mp3',
 defeat:'assets/music/defeat.mp3',
 crown:'assets/music/ray-victory.mp3'
};
const radio={};
let radioReady=false,radioCue=null;

function volumeRow(label,k){
 return '<label class="volume42"><span>'+label+'</span><input aria-label="'+label+' volume" type="range" min="0" max="100" value="'+state[k]+'" oninput="mixLevel(this,\''+k+'\')"><output>'+state[k]+'%</output></label>'
}
function mixLevel(el,k){
 state[k]=Number(el.value);el.nextElementSibling.textContent=el.value+'%';save();audioLevel();syncRadio()
}

// Only create a player when its track is first needed. Venue loops resume
// at their last position. Each result gets a fresh start.
function musicPlayer(slot){
 const a=new Audio();
 a.loop=slot==='title'||slot==='workbay'||slot==='diner';
 a.volume=0;
 a.onended=()=>{
   if(radioCue===slot){radioCue=null;syncRadio()}
 };
 a.onerror=a.onended;
 a.src=musicFiles[slot];
 return a
}
function fadeRadio(a,target,ms){
 if(a.target===target&&(!target||!a.paused)&&ms)return;
 a.target=target;
 cancelAnimationFrame(a.fade);
 if(!target&&(a.paused||!ms)){a.volume=0;a.pause();return}
 if(target&&a.paused){
   if(!a.loop)a.currentTime=0;
   a.play().catch(()=>{
     if(!a.paused||!a.target)return;
     cancelAnimationFrame(a.fade);a.target=0;
     if(radio[radioCue]===a){radioCue=null;syncRadio()}
   })
 }
 const from=a.volume,start=performance.now();
 function step(now){
   const t=Math.min(1,Math.max(0,(now-start)/ms));
   a.volume=from+(target-from)*t;
   if(t<1)a.fade=requestAnimationFrame(step);
   else if(!target)a.pause()
 }
 a.fade=requestAnimationFrame(step)
}
function syncRadio(){
 if(!radioReady)return;
 if(race||locationView!=='workbay')radioCue=null;
 const quiet=document.hidden||!state.sound||!state.musicLevel;
 const slot=quiet||race?null:radioCue??locationView;
 if(slot&&musicFiles[slot])radio[slot]??=musicPlayer(slot);
 for(const [name,a] of Object.entries(radio)){
   fadeRadio(a,name===slot?state.musicLevel/100:0,quiet?0:race?120:a.loop?360:35)
 }
}
function enableRadio(){
 radioReady=true;syncRadio()
}
function initRadio(){
 window.addEventListener('pointerdown',enableRadio,true);
 window.addEventListener('keydown',enableRadio,true);
 document.addEventListener?.('visibilitychange',syncRadio)
}
