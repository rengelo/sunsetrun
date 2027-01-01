"use strict";

function opponent(i){
 const entry=[...rivals[i]];
 const lot=state.season.parking;
 const tuned=lot?.format===40&&lot.ids.includes(i)&&lot.prepared?.[i];
 entry[1]=tuned||state.rivalCars?.[i]||entry[1];
 return entry
}
function replaceRivalCar(data,i,previous){
 const base=rivals[i][1],pool=rivalPool(i);
 // Ray replaces a lost Stingray with an identical black car.
 if(i===RAY)return (data.rivalCars??={})[i]=car(base.id,base.paint,base.p);
 const seen=data.cars.concat(rivals.map((r,j)=>data.rivalCars?.[j]||r[1]));
 let best,score=Infinity;
 for(const id of pool)for(let k=1;k<=colors.length;k++){
   if(id===previous.id)continue;
   const paint=(previous.paint+k)%colors.length;
   const cost=seen.filter(c=>c.id===id&&c.paint===paint).length*100+(paint===previous.paint?20:0)+k;
   if(cost<score){best=car(id,paint,base.p);score=cost}
 }
 if(data.season?.parking?.prepared)delete data.season.parking.prepared[i];
 (data.rivalCars??={})[i]=best;
 return best
}

// Regular drivers stay for the day. Ray only rolls on a fresh diner visit.
function carRating(c){
 const m=stats(c);
 return m.hp*1450/m.kg+155*(m.grip-1)+140*(.39-m.shift);
}
function parking(entering=false){
 const season=state.season,day=season.events.length,q=standingsForSeason(),champ=qualified(q);
 const previous=season.parking,player=carRating(current());
 // Lock the day's draw. A large upgrade can promote the field, never reroll it down.
 const tier=player>=455?3:player>=340?2:player>=265?1:0;
 const same=previous?.format===40&&previous.day===day;
 if(same&&previous.tier>=tier){
   if(entering)visitRay(previous,q);
   return previous.ids
 }
 const ids=[];
 const recent=season.events.filter(e=>e.wager&&e.result!=='Start'&&e.result!=='Ticket').slice(-6);
 const record=recent.reduce((s,e)=>s+(e.result==='Win'?1:-1),0);
 const target=player+24+clamp(record*10,-22,54);
 const waiting=drivers.filter(i=>canEarn(i,0,q)||canEarn(i,1,q));
 const prepared={};
 // Faster fields bring fixed upgrade packages to the diner. The entire
 // car is fixed before terms are offered, including what changes hands.
 const upgradeDrivers=tier===3?[1,2,3,8,9,10,11,12,13,14,17]:[1,2,3];
 for(const i of upgradeDrivers){
   if(tier<2||tier===2&&waiting.includes(i))continue;
   const base=state.rivalCars?.[i]||rivals[i][1];
   const upgrades=tier===3?[2,2,2,2,2,2]:[[1,1,1,1,1,1],[1,1,1,1,2,1],[1,1,1,1,1,1]][i-1];
   // Transmission IDs are not ordered by performance: 2 is the racing manual.
   const kit=upgrades.map((level,j)=>j===3&&tier===3?2:Math.max(level,base.p[j]??0));
   prepared[i]={...base,p:kit};
 }
 // Keep three prior lineups, even across a reload. A promotion on the same
 // day changes the field without counting as another day of appearances.
 const weights=[60,28,12];
 const history=previous?.history?.slice()||[];
 if(previous&&!same)history.unshift(previous.regular||previous.ids);
 history.splice(weights.length);
 const yesterday=history[0]||[];
 const ratings=drivers.map(i=>{
   const power=carRating(prepared[i]||state.rivalCars?.[i]||rivals[i][1]);
   const penalty=history.reduce((sum,lot,d)=>sum+(lot.includes(i)?weights[d]:0),0);
   const diff=power-target;
   const priority=Math.abs(diff)*(diff<0?1.55:1)+penalty+Math.random()*(tier?40:58);
   return {i,power,priority}
 }).sort((a,b)=>a.priority-b.priority);
 const order=ratings.map(r=>r.i);
 const close=ratings.filter(r=>r.power<=player+12).map(r=>r.i);
 const challenge=ratings.filter(r=>r.power>=player+20).map(r=>r.i);
 function add(i){if(i!=null&&!ids.includes(i)&&ids.length<3)ids.push(i)}
 // The starting car outranks all three beginners. Keep them in the early rotation.
 if(!tier){
   if(!day)add(0);
   const beginner=[TOBY,NELL,0][day%3];
   if(waiting.includes(beginner))add(beginner)
 }
 // Ray can replace the third driver. Reserve a fresh face and a qualifying
 // option for each unfinished course in the first two slots.
 const needed=[0,1].filter(t=>(t?q.road:q.strip)<targetWins);
 const covered=t=>ids.some(i=>canEarn(i,t,q));
 // A wholly unbeaten regular can advance either course, even if Ray visits.
 if(tier===3){
   const unbeaten=i=>canEarn(i,0,q)&&canEarn(i,1,q);
   add(order.find(i=>unbeaten(i)&&!yesterday.includes(i))??order.find(unbeaten));
 }
 // First choice: a rival who still counts, in a car close to the player's.
 const counts=i=>needed.some(t=>canEarn(i,t,q));
 const even=ratings.filter(r=>counts(r.i)&&r.power>=player*.75&&r.power<=player*1.25).map(r=>r.i);
 if(!ids.some(i=>even.includes(i)))add(even.find(i=>!yesterday.includes(i))??even[0]);
 if(ids.every(i=>yesterday.includes(i))){
   const open=needed.filter(t=>!covered(t));
   add(order.find(i=>!yesterday.includes(i)&&(!open.length||open.some(t=>canEarn(i,t,q)))))
 }
 for(const t of needed)if(!covered(t))add(order.find(i=>canEarn(i,t,q)));
 if(!ids.some(i=>close.includes(i)))add(close.find(counts)??close[0]);
 if(!champ&&tier&&!ids.some(i=>challenge.includes(i)))add(challenge[0]);
 // At most one far stronger car, while anyone nearer is around.
 const far=ratings.filter(r=>r.power>player*1.35).map(r=>r.i);
 for(const i of order)if(!far.includes(i)||!ids.some(j=>far.includes(j)))add(i);
 for(const i of order)add(i);
 // Ray takes the third space only. The first two can still advance each course.
 const lot=season.parking={format:40,day,tier,regular:ids,ids,prepared,history};
 const rayStayed=same&&previous.ids.includes(RAY)&&qualified(q);
 if(entering||rayStayed)visitRay(lot,q,rayStayed);else save();
 return lot.ids
}
function visitRay(lot,q,alreadyPresent=lot.ids.includes(RAY)){
 const chance=rayChance(q);
 lot.ids=lot.regular.slice();
 if(chance&&(alreadyPresent&&qualified(q)||Math.random()<chance)){
   lot.ids[2]=RAY;
   const count=q.ready?rayMotorQuips.length:rayQuips.length;
   const last=state.season.lastQuip;
   lot.quip=last==null?Math.floor(Math.random()*count):(last+1+Math.floor(Math.random()*(count-1)))%count;
   if(!qualified(q))state.season.lastQuip=lot.quip
 }
 save()
}
