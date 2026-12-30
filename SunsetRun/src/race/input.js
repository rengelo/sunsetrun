"use strict";

function changeGear(n){
 if(!race||race.paused||race.finish||race.you.failure)return;
 if(race.neutral){
   if(n!==1)return;
   if(race.time<0){
     race.finish={win:false,jumped:true};
     settle();return
   }
   race.neutral=false;race.launchPending=true;
   const shiftButton=$('#engage');
   if(shiftButton){
     if(race.auto)shiftButton.style.visibility='hidden';
     else{shiftButton.textContent='▲';shiftButton.setAttribute?.('aria-label','Shift up')}
   }
   updateHud();return
 }
 if(!race.auto&&!race.you.failure)powerShift(race.you,n,Math.max(+(!!keys.KeyW||!!keys.ArrowUp),keys.padGas||0));
 if(failed(race.you))registerLoss();
}
function input(k,down){
 if(!race||race.paused||race.finish||race.you.failure)return;
 if(down&&!keys[k]&&(k==='KeyE'||k==='KeyQ')){
  changeGear(k==='KeyE'?1:-1);
  if(!race)return;
 }
 keys[k]=down
}
