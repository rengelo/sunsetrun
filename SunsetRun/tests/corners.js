// SR018 and SR031. Isolate the driver by running the same car with no random errors.
const dt=1/120;
// SR051. Turn four and the new sweeper are separate lefts before the tight right.
const [sweepStart,sweepEnd]=bends[4];
if(bends.length!==8||bends[3][2]>=0||curvature((sweepStart+sweepEnd)/2)>=0||
   bends[5][2]!==1/68||sweepStart<=bends[3][1]||sweepEnd>=bends[5][0]||
   routes[1][2]-bends[7][1]!==144)throw Error('Cliff Road turn order or finish approach');
if(routes[0][2]!==1207.008)throw Error('Pier Strip length changed');
const clean=skills=>rivalForm(skills,()=>.5);
const times=[[],[]],apex=[],carSpec=rivals[RAY][1];
for(const [id,rival] of rivals.entries()){
 const skills=rival[3];
 function check(ok,reason){if(!ok)throw Error(rival[0]+': '+reason)}
 for(const key of ['reaction','cornering','braking','racecraft','consistency']){
   check(skills[key]>=55&&skills[key]<=98,key);
   if(id!==RAY)check(skills[key]<rivals[RAY][3][key],'Ray should lead in '+key);
 }
 for(const track of [0,1]){
   const cpu=driver(carSpec,-2.32),you=driver(carSpec,2.32);
   cpu.form=clean(skills);
   const r={cpu,you,track,rival,event:{rival:id},time:0,neutral:true,length:routes[track][2]};
   let sum=0,count=0;
   for(let i=0;i<80/dt&&!r.cpuTime;i++){
     advance(r,dt,{gas:0,brake:0,steer:0});
     check(!cpu.off&&!cpu.failure,'left the road');
     if(track&&id===RAY&&cpu.s>=sweepStart&&cpu.s<sweepEnd){
       check(cpu.pressure<.1&&cpu.v*2.23694>100,'braking too early on the fast left');
     }
     if(track&&count<bends.length){
       const [a,b]=bends[count];
       if(cpu.s>=(a+b)/2){sum+=cpu.v;count++}
     }
   }
   check(r.cpuTime>0,'failed to finish');
   times[track][id]=r.cpuTime;
   if(id===RAY)check(cpu.launch,'Ray missed the controlled launch');
   if(track){
     check(count===bends.length,'missed a bend');
     apex[id]=sum*2.23694/count;
   }
 }
 if(skills.racecraft<70)continue;
 for(const side of [-1,1]){
   const d=driver(carSpec,0),you=driver(carSpec,side*2.32);
   const plan=()=>tactics(d,{you,track:1},dt,skills);
   d.s=100;d.v=25;you.s=80;you.v=28;
   plan();
   const block=d.plan.block;
   check(d.plan.mode==='defend'&&side*block>0,'no defensive move');
   you.x*=-1;
   plan();
   check(d.plan.block===block,'followed a feint');
   you.s=d.s;
   plan();
   check(d.plan.mode==='alongside'&&d.plan.side===side,'crossed an occupied lane');
   d.plan=null;you.s=120;you.x=0;you.v=22;
   plan();
   const pass=d.plan.side;
   you.x=pass*2.32;d.plan.hold=0;
   plan();
   check(d.plan.mode==='pass'&&d.plan.side===-pass,'missed the open lane');
   you.s=106;you.x=d.x;
   check(plan().limit<d.v,'failed to back off');
 }
}
const [strip,cliff]=times;
for(const field of times){
 if(field.some((t,i)=>i!==RAY&&t<=field[RAY]))throw Error('Ray lost the equal car benchmark');
}
if(strip[9]!==Math.min(...strip.filter((_,i)=>i!==RAY))||cliff[9]<=cliff[2])throw Error('Hank and Kit specialties');
// The top tier all drive near the limit, so the gaps between them are small.
if(cliff[3]-cliff[14]<.1||apex[2]<=apex[3]||apex[RAY]<86||cliff[5]<=cliff[1])throw Error('Corner pace spread');
if(rivals.length!==new Set(rivals.map(r=>JSON.stringify(r[3]))).size)throw Error('Duplicate profiles');
// Change consistency alone. A low roll makes the less consistent driver brake early.
{
 const steady={...rivals[RAY][3],nerve:0},erratic={...steady,consistency:55};
 const a=rivalForm(steady,()=>.2),b=rivalForm(erratic,()=>.2);
 if(a.errors.some(Boolean)||!b.errors.every(x=>x<0)||Math.abs(a.delay-.15)>=Math.abs(b.delay-.15))throw Error('Consistency');
 const d=driver(carSpec,0);
 d.s=bends[0][0];d.plan={mode:'line'};
 const target=cornerPace(d,steady,a,false);
 if(cornerPace(d,erratic,b,false)>=target)throw Error('Early braking mistake');
 if(cornerPace(d,{...steady,braking:55},a,false)>=target)throw Error('Braking skill');
 d.s=(bends[0][0]+bends[0][1])/2;
 const base=pace(d,.596+.0071*(steady.cornering-55),.62);
 if(Math.abs(cornerPace(d,steady,a,false)/base-1.15)>.001)throw Error('Clear road pace');
 d.plan.mode='alongside';
 if(Math.abs(cornerPace(d,steady,a,true)/base-1.08*Math.sqrt(.935))>.001)throw Error('Traffic pace');
}
// Nerve makes the top tier faster on Cliff Road and changes nothing on Pier Strip.
// The early rivals have none, so new careers start as before.
{
 const lap=(id,track,nerve)=>{
   const rival=[...rivals[id]];rival[3]={...rival[3],nerve};
   const cpu=driver(rival[1],-2.32),you=driver(rival[1],2.32);cpu.form=clean(rival[3]);
   const r={cpu,you,track,rival,event:{},time:0,neutral:true,length:routes[track][2]};
   for(let i=0;i<80/dt&&!r.cpuTime;i++)advance(r,dt,{gas:0,brake:0,steer:0});
   return r.cpuTime
 };
 for(const id of [TOBY,NELL,0,1,5,6,7])if(rivals[id][3].nerve)throw Error(rivals[id][0]+' should have no nerve');
 for(const id of [2,3,8,9,10,11,12,13,14,VIC]){
   const {nerve}=rivals[id][3];
   if(!(nerve>0&&nerve<rivals[RAY][3].nerve))throw Error(rivals[id][0]+' nerve');
 }
 for(const [id,gain] of [[RAY,1],[13,1],[3,.7],[8,.3],[9,1.2]])if(lap(id,1,0)-lap(id,1,rivals[id][3].nerve)<gain)throw Error(rivals[id][0]+' is no faster with nerve');
 if(lap(RAY,0,0)!==lap(RAY,0,100))throw Error('Pier Strip changed');
}
// Hold a car level with upgraded Doc through every bend, including the tight right.
{
 const c=car(3,1,[1,1,1,1,2,2]),cpu=driver(c,2.32),you=driver(c,-2.32);
 cpu.form=clean(rivals[3][3]);
 const r={cpu,you,track:1,rival:rivals[3],event:{rival:3},time:1};
 for(let i=0;i<80/dt&&cpu.s<routes[1][2];i++){
   you.s=cpu.s;you.v=cpu.v;
   ai(cpu,r,dt);
   if(cpu.off||cpu.x-you.x<=1.95)throw Error('Doc ran wide or squeezed the other car');
 }
 if(cpu.s<routes[1][2])throw Error('Doc stalled in traffic');
}
console.log('PASS Cliff Road apex speeds, Pier Strip times, defensive moves and closed lanes');
