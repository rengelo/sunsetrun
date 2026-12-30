// SR046. Cover both orders within a single tick and a lead beyond the old cutoff.
function checkFinish(ok,message){if(!ok)throw Error(message)}
const tick46=1/120,controls46={gas:1,brake:0,steer:0};
let rivalDraws=0;
const originalDrawCar=drawCar;
drawCar=(d)=>{if(d===race.cpu)rivalDraws++};
function visibleRival(){
 rivalDraws=0;
 drawScene(race,ctx,width,height,false);
 checkFinish(rivalDraws===1,'Rival missing or drawn twice at '+(race.cpu.s-race.length));
}
for(const course of [0,1])for(const gap of [-.12,.12,175]){
 state=stock();state.sound=false;
 goGarage(false);goDiner();pickRival(parking()[0]);pickTrack(course);pickBet(0);launchRace(0);
 const r=race,a=r.you,b=r.cpu;
 r.time=40;r.neutral=false;r.patrol=null;
 b.s=r.length-.18;a.s=b.s-gap;
 for(const d of [a,b]){d.v=40;d.gear=2;d.rpm=rpmAt(d)}
 const before=b.s;
 advance(r,tick46,controls46);
 const rivalTime=40+tick46*(r.length-before)/(b.s-before);
 checkFinish(Math.abs(r.cpuTime-rivalTime)<1e-8,'Incorrect rival crossing time');
 visibleRival();
 for(let i=0;i<900&&!r.finish;i++){
   const last=b.s;
   advance(r,tick46,controls46);
   checkFinish(b.s>last,'Rival stopped beyond finish');
   if(last<r.length+135&&b.s>=r.length+135)visibleRival();
 }
 checkFinish(r.finish&&r.finish.win===(gap<0),'Wrong finishing order');
 if(gap>100)checkFinish(b.s>r.length+140,'Large gap test missed cutoff');
 const result=JSON.stringify(r.finish),recorded=r.cpuTime,pos=b.s;
 settle(false,true);
 runOut(r,tick46);
 checkFinish(b.s>pos,'Rival froze during braking');
 visibleRival();
 for(let i=0;i<1500&&r.rollout.rest<.4;i++)runOut(r,tick46);
 checkFinish(r.rollout.rest>=.4&&r.cpuTime===recorded&&Math.abs(recorded-rivalTime)<1e-8&&
   JSON.stringify(r.finish)===result&&r.time===r.finish.time,'Result changed during rollout');
 stopRace()
}
drawCar=originalDrawCar;
console.log('PASS rival visibility, finish order, crossing times and braking on both courses');
