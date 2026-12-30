// Drive real races through the game's own input code, then repeat them from the tape alone.
function checkTape(ok,message){if(!ok)throw Error(message)}
let tapeSeed=5;const tapeRandom=raceRandom(77);
const quick={count:0};
for(const course of [0,1])for(const box of [0,2])for(const assist of [false,true]){
 const c=car(5,0,[0,0,0,box,2,2]);c.stripped=true;c.final=3.08;
 const entry=['x',car(4,1),10,rivals[12][3]],setup={seed:tapeSeed++*7919,course,you:JSON.parse(JSON.stringify(c)),entry,assist};
 race=prepareRace({...setup,you:c});race.event={};race.staked=true;race.paused=false;keys={KeyW:true};
 for(let i=0;i<14000&&!race.finish&&!failed(race.you);i++){
   const d=race.you;
   if(race.neutral&&race.time>=.1)changeGear(1);
   if(!race.auto&&!race.neutral&&d.gear<3&&d.rpm>5900&&!d.cut){keys.KeyW=tapeRandom()<.5;changeGear(1);keys.KeyW=true}
   const need=course?curvature(d.s+d.v*.36)*d.v**2:0,limit=course?pace(d,.62,.5):100;
   const k={gas:race.time<0?.3:d.v<limit?1:0,brake:d.v>limit+1?.81:0,steer:clamp((.75*need+(d.x>0?2.3-d.x:-2.3-d.x)*2.1*(1-course)-d.x*2.1*course-d.vy*2)/(d.spec.grip*9.81)-d.angle*1.5,-1,1)+(tapeRandom()-.5)*.02,hand:0};
   for(const pedal in k)k[pedal]=step64(k[pedal]);
   tapeInput(race,k);advance(race,1/120,k);race.tick++
 }
 checkTape(race.finish?.time>0,'No finish on course '+course+' '+JSON.stringify(race.finish)+race.you.failure?.cause);
 const tape=JSON.parse(JSON.stringify(closeTape(race))),again=replayRace(setup,tape);
 checkTape(again.finish.time===race.finish.time&&again.finish.win===race.finish.win&&again.you.damage===race.you.damage&&again.cpu.s===race.cpu.s,'Replay differs on course '+course);
 // Any edit to the tape must change the result.
 if(course){
   const cut=JSON.parse(JSON.stringify(tape));cut.inputs[Math.floor(cut.inputs.length/2)][3]*=-1;cut.inputs[Math.floor(cut.inputs.length/2)][0]+=20;
   checkTape(replayRace(setup,cut).finish?.time!==race.finish.time,'Edited tape kept its time')
 }
 checkTape(replayRace({...setup,you:{...setup.you,p:[0,0,0,box,0,0]}},tape).finish?.time!==race.finish.time,'Another car kept the time');
 quick.count++
}
race=null;keys={};
console.log('PASS '+quick.count+' races repeated exactly from their inputs')
