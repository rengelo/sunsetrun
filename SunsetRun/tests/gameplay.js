"use strict";
(()=>{
function ensure(condition, message) { if(!condition) throw Error(message) }
ensure(models.length===8 && rivals[RAY][1].paint===BLACK, 'Car roster or Ray paint');
ensure(remaining()===60 && state.cash===450,'New season');
ensure(landscapePlots(0).length>0 && landscapePlots(1).length>0, 'Scenery');
const controls={gas:1,brake:0,steer:0,hand:0};
for(let course=0;course<=1;course++){
  for(let id=0;id<8;id++){
    const rivalEntry=rivals.find(entry=>entry[1].id===id);
    const d=driver(rivalEntry[1],2.32);
    const r={cpu:d,track:course,length:routes[course][2],rival:rivalEntry,time:-.1};
    d.form=rivalForm(rivalEntry[3],()=>.5);
    for(let i=0;i<120*180 && d.s<r.length;i++){
      r.time+=1/120;
      ai(d,r,1/120);
      ensure(Number.isFinite(d.s+d.x+d.v+d.angle+d.roll+d.pitch),'Car geometry or physics');
    }
    ensure(d.s>=r.length,'Course '+course+' did not finish in model '+id);
    for(let i=0;i<120*20&&d.v>0;i++)slowCar(d,i/120,1/120);
    ensure(d.v===0,'Failed to stop after finish');
  }
}
console.log('All eight rival models finished both courses and stopped.');
const sample={you:driver(car(3),-2.32),cpu:driver(car(1),2.32),track:0,rival:rivals[0],
  auto:true,assist:false,time:-1,neutral:true,length:routes[0][2],holdTicks:80};
for(let i=0;i<120;i++)advance(sample,1/120,controls);
ensure(sample.time===0 && sample.you.s===0 && startSignal(sample)===0,'Countdown');
sample.neutral=false;
sample.launchPending=true;
for(let i=0;i<120*90&&!sample.finish;i++)advance(sample,1/120,controls);
ensure(sample.finish && sample.finish.time>0 && sample.you.s>=sample.length,'Player finish');
sample.rollout={elapsed:0,rest:0,side:1};
for(let i=0;i<120*20&&!sample.rollout.rest;i++)runOut(sample,1/120);
ensure(sample.you.v===0,'Player rollout');
console.log('Player countdown, launch, finish and rollout passed.');
state=stock();wager=0;track=0;
const startCash=state.cash;
const event=recordStart(0);
ensure(remaining()===59 && gallons()===14.5 && state.cash===startCash && event.testInProgress,'Free run accounting');
ensure(JSON.parse(localStorage.getItem(key)).season.events.length===1,'Save failed');
console.log('Free run accounting and save passed.');
})();
