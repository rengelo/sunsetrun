"use strict";

function changeGear(n){
 if(!race||race.paused||race.finish||race.you.failure)return;
 const throttle=step64(Math.max(+(!!keys.KeyW||!!keys.ArrowUp),keys.padGas||0)),engaging=race.neutral;
 if(!applyShift(race,n,throttle))return;
 tapeShift(race,n,throttle);
 if(engaging){
   if(race.finish){settle();return}
   $('#engage').hidden=true;
   if(!race.auto)$('#shifts').hidden=false;
   updateHud();return
 }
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
