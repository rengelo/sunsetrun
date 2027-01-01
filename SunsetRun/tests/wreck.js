function checkWreck(ok,message){if(!ok)throw Error(message)}
// The rail and the other car do damage. The verge only costs grip and speed.
{
 const hit=(v,vy,c=car(0))=>{const d=driver(c,0);d.v=v;hitCar(d,vy,1,'Guardrail');return d};
 const blow=(v,vy)=>1.1*vy**1.67+.12*v*vy+.1*v;
 for(const [v,vy] of [[27,2],[40,5],[55,5]])checkWreck(Math.abs(hit(v,vy).damage-blow(v,vy)/2)<1e-6,'Damage is not half the blow');
 for(const course of [0,1]){
   const run=x=>{const d=driver(car(0),x);d.v=36;d.gear=2;for(let i=0;i<360;i++){d.x=x;d.vy=0;drive(d,1/120,1,0,0,true,course)}return d};
   const verge=run(5.9),lane=run(2);
   checkWreck(verge.off&&verge.damage===0&&verge.v<lane.v-5,'Verge on course '+course)
 }
}
// The glass breaks for a wreck only, outlasts the race and goes with the result.
for(const kind of ['body','box'])for(const bet of [0,1,2]){
 state=stock();state.sound=false;state.cash=1500;state.cars.push(car(2));rival=0;track=1;wager=bet;goGarage(false);
 launchRace(bet===1?10:0);race.neutral=false;race.time=12;race.you.s=410;race.you.v=40;race.patrol=null;
 if(kind==='body')damageCar(race.you,105,'Guardrail',28);else race.you.failure={kind,cause:'Transmission failure',speed:30};
 let now=last,shown=0;
 for(let i=0;i<400&&race;i++){loop(now+=1000/60);if(race&&!windshield.hidden)shown++}
 checkWreck(!race&&!modal.hidden,'No result after '+kind);
 checkWreck(kind==='body'?shown>95&&!windshield.hidden:!shown&&windshield.hidden,'Windshield after '+kind+' '+shown);
 if(state.pending)resolveDamage(false);else closePage();
 checkWreck(modal.hidden&&windshield.hidden,'Windshield stayed after the result')
}
// Sparks fly off the rail above 40 mph only, and the rail stands at the side of the car.
{
 checkWreck(railLine>6.65+1.05&&railLine<6.65+1.35,'Rail is not at the side of the car');
 const count=(v,cause)=>{const d=driver(car(0),0);let drawn=0;d.v=v;hitCar(d,4,1,cause);d.hit.age=.15;
   const pen=new Proxy({},{get:(_,name)=>name==='fill'?()=>{drawn++}:()=>({addColorStop(){}}),set:()=>true});
   railSparks(pen,d,700,600,75,1280,290,1060);return drawn};
 checkWreck(count(17,'Guardrail')===0&&count(18.5,'Guardrail')>20&&count(40,'Front impact')===0,'Sparks')
}
console.log('PASS halved damage, harmless verge and broken windshield')
