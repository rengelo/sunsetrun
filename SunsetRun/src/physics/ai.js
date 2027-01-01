"use strict";

// Seconds from green, shared with the workshop's standing start estimate.
function reactionDelay({reaction}){
 const lag=98-reaction;
 return .15+.009*lag+.00008*lag*lag
}

// Sample once per race, never per frame. A missed braking point affects one
// approach and fades by the exit. It cannot change the car's power or grip.
function rivalForm(skills,random=Math.random){
 const {reaction,consistency}=skills;
 const scatter=(100-consistency)/45;
 const jitter=()=>(2*random()-1)*scatter;
 const delay=reactionDelay(skills)+.095*jitter();
 const rpm=3300-50*Math.max(0,80-reaction)+900*jitter();
 const errors=bends.map(()=>{
   if(random()>=scatter*.34)return 0;
   return (random()<.7?-1:1)*(.35+.65*scatter)
 });
 return {delay,rpm,errors,next:0}
}

// Lane offsets are measured from the road centre. Positive is right.
// Read the next bend before turn in, then unwind towards the next straight.
function racingLine(d,road,cornering,nerve=0){
 if(!road)return Math.sign(d.x||-1)*laneCentre;
 const preview=d.s+d.v*.65;
 const apex=clamp(curvature(preview)*112,-1,1);
 const entry=clamp(curvature(preview+45)*112,-1,1);
 const line=1.65*apex-1.08*(1-Math.abs(apex))*entry;
 const usual=line*(.7+.3*(cornering-55)/43);
 if(!nerve)return usual;
 // The top tier uses the full road: out wide before the bend, then in to the apex.
 const ahead=d.s+d.v*.95;
 const turn=clamp(curvature(ahead)*112,-1,1),setup=clamp(curvature(ahead+46)*112,-1,1);
 return lerp(usual,clamp(3.3*turn-3.3*(1-Math.abs(turn))*setup,-4.2,4.2),nerve/100)
}
function passingSide(d,x,inside,skill){
 let best=-Infinity,choice=0;
 for(const side of [-1,1]){
   const lane=clamp(x+side*3.35,-3.45,3.45);
   const room=side*(lane-x);
   if(room<2.55)continue;
   const score=room-.7*Math.abs(lane-d.x)+side*inside*(.55+skill*.7)-.22*Math.abs(lane);
   if(score>best){best=score;choice=side}
 }
 return choice
}
function tactics(d,r,dt,skills){
 // The more assertive drivers look for smaller openings, with one defensive move per challenge.
 const a=r.you,road=r.track;
 const plan=d.plan??={mode:'line',side:0,aim:d.x,hold:0,used:false};
 const level=(skills.racecraft-55)/43;
 const press=skills.racecraft>=70,nerve=road?(skills.nerve||0)/100:0;
 // A brawler leaves less room, attacks from further back and never stops defending.
 const brawl=road&&skills.brawler?1:0;
 const line=racingLine(d,road,skills.cornering,skills.nerve);
 const inside=road?clamp(curvature(d.s+d.v*1.35+6)*112,-1,1):0;
 let aim=line,limit=100,avoid=0;
 plan.hold=Math.max(0,plan.hold-dt);
 // Nerve buys another defensive move once the last one is over. Each move still picks one line.
 if(nerve&&plan.used&&plan.mode==='line'){
   plan.rest=(plan.rest||0)+dt;
   if(plan.rest>(brawl?.25:3-2.2*nerve))plan.used=false
 }else plan.rest=0;
 if(a&&!a.failure){
   const gap=a.s-d.s,lead=-gap,closing=d.v-a.v;
   const x=clamp(a.x+clamp(a.vy*.48,-1.25,1.25),-5.3,5.3);
   const side=Math.sign(d.x-a.x)||plan.side||-1;
   const overlap=Math.abs(gap)<(press?7.2:5.4)||(plan.mode==='alongside'&&lead>0&&lead<7.8);
   const clearSide=Math.abs(d.x-a.x)>1.95;
   if(lead>(press?40:33)||gap>8)plan.used=false;
   // Once alongside, keep the same side until both bumpers are clear.
   if(overlap&&(clearSide||plan.mode==='alongside'||Math.abs(gap)<4.25)){
     if(plan.mode!=='alongside')plan.side=side;
     plan.mode='alongside';
   }else if(plan.mode==='alongside'){
     if(gap>0){plan.mode='pass';plan.hold=.42}
     else{plan.mode='clear';plan.hold=.66}
   }
   if(plan.mode==='clear'&&!plan.hold)plan.mode='line';
   if(plan.mode==='defend'&&(lead>(press?39:34)||gap>0||(!plan.hold&&lead>8)))plan.mode='line';
   const range=press?clamp(16+level*6+nerve*10+brawl*10+Math.max(0,closing)*2.85,18,65):clamp(11+level*5+Math.max(0,closing)*2.4,13,62);
   const abort=press?range+6:Math.max(26,closing*3+12);
   if(plan.mode==='pass'&&(lead>5.4||gap>abort||(gap>(press?16:12)&&closing<-2)))plan.mode='line';
   if(gap>4.25&&gap<range&&(!nerve||gap<14||Math.abs(inside)<.2)&&plan.mode!=='pass'&&plan.mode!=='alongside'&&(closing>-.8-nerve||gap<(press?14+6*nerve:10))){
     plan.mode='pass';plan.side=passingSide(d,x,inside,level);
     plan.hold=press ? .52 : .82;
   }
   if(plan.mode==='pass'){
     // Abandon a closed gap while there is still room to cross behind.
     if(press){
       // Switch behind the leader only if the predicted lane is closing.
       const blocked=plan.side*x>1.05&&plan.side*(d.x-x)<2.35;
       if(!plan.hold&&blocked&&gap>7+Math.max(0,closing)*.85){
         plan.side=-plan.side;plan.hold=.85
       }
     }else if(!plan.hold&&gap>5.3&&plan.side*x>1){
       plan.side=passingSide(d,x,inside,level);plan.hold=.78
     }
     if(gap<8&&Math.abs(d.x-a.x)>2.1)plan.side=side;
     const room=press&&road?3.4+.68*Math.max(0,-plan.side*inside):3.4;
     const lane=clamp(x+plan.side*room,-3.5,3.5);
     aim=plan.side*(d.x-x)>room?clamp(d.x,-3.5,3.5):lane;
     // Nobody goes around the outside of a leader in mid bend. Stay on the racing line
     // right behind them, then pull out as the road straightens.
     const bend=road&&nerve?clamp(curvature(d.s+d.v*.45)*112,-1,1):0;
     if(gap>13&&Math.abs(bend)>.25||-plan.side*bend>.3&&gap>4.25&&plan.side*(d.x-x)<2.1)aim=line;
   }
   if(plan.mode==='clear')aim=plan.aim;
   // One defensive move per challenge. No swerving in reaction to a feint
   // and no crossing in front of a car that has already drawn level.
   const eta=(lead-4.25)/Math.max(.1,-closing);
   const cover=Math.abs(inside)>.42?Math.sign(inside)*2.5:x;
   const threat=press?lead<25+10*level&&(closing<-.22+.2*nerve||lead<14+6*nerve&&closing<.25+nerve&&Math.abs(a.vy)>.6-.3*nerve):lead<18+11*level&&closing<-.45;
   // Through a bend the racing line is the best defence unless the challenger is close.
   const settled=nerve&&road&&lead>9&&Math.abs(curvature(d.s))*112>.3;
   if(settled&&plan.mode==='defend')plan.mode='line';
   const viable=press?Math.abs(cover-d.x)>.75&&eta>1.25-.3*nerve:eta>1.35;
   if(plan.mode==='line'&&!settled&&!plan.used&&(!nerve||lead<22+6*brawl)&&!d.cooldown&&lead>7-1.4*nerve&&threat&&viable&&d.v>9){
     const reach=press?Math.min(5.3,(eta-.58)*(2.65+.95*level)):Math.min(5.3,(eta-.64)*(2.1+.85*level));
     plan.block=clamp(d.x+clamp(cover-d.x,-reach,reach),-2.95,2.95);
     plan.mode='defend';plan.hold=(press?3.2:2.7)+level*1.5;plan.used=true;
   }
   if(plan.mode==='defend'){
     // Freeze the chosen line before a late move could pinch the challenger.
     if(eta<(press?1.05:.85)&&clearSide&&side*(plan.block-a.x)<2.4){
       plan.block=press?clamp(d.x-d.vy*.24,-3.6,3.6):clamp(d.x+d.vy*.14,-3.35,3.35);plan.mode='clear';plan.hold=1.1;plan.aim=plan.block
     }
     aim=plan.block
   }
   if(plan.mode==='alongside'){
     // Following a sideswipe, reclaim the lane without targeting the other car.
     aim=plan.side*2.35;
     const room=d.retaliate>0?2.45:3.04-.3*nerve-.3*brawl+Math.max(0,inside*plan.side)*.65;
     if(plan.side*(aim-x)<room)aim=clamp(x+plan.side*room,-3.8,3.8);
     // Reserve space for the other car's projected path as grip changes.
     const margin=plan.side*(d.x-a.x+.6*(d.vy-a.vy));
     avoid=plan.side*clamp((3.25-margin)*.6,0,1)*clamp(4.5-plan.side*d.x,0,1);
   }
   if(plan.mode==='line'&&lead>5.4&&lead<13&&closing<-.45&&eta<1.35&&clearSide){
     plan.used=true;plan.mode='clear';plan.hold=1.25;aim=plan.aim=clamp(d.x+d.vy*.14,-3.35,3.35)
   }
   // If the lane is still blocked, reserve stopping distance. Resume
   // accelerating when both the current and predicted paths are clear.
   if(gap>4.25&&gap<75){
     const sep=Math.abs(a.x-d.x);
     const projected=Math.abs(a.x-d.x+clamp((a.vy-d.vy)*.39,-1.25,1.25));
     if(sep<2.38||projected<2.21){
       const opening=press&&plan.mode==='pass'&&plan.side*(d.vy-a.vy)>.6&&plan.side*(d.x-a.x)>1.3;
       const space=Math.max(0,gap-(opening?5.25:5.8));
       const safe=Math.sqrt(2*Math.min(7,d.spec.stop*.78)*space);
       limit=Math.max(0,a.v+Math.min(safe,space*(opening?1.02:.72+.3*nerve))-Math.max(0,5.8-gap)*1.6);
     }
   }
 }
 const rate=plan.mode==='line'?2.45:plan.mode==='defend'?(press?5.55:4.5):press&&plan.mode==='pass'?7.95:6.8;
 plan.aim+=clamp(aim-plan.aim,-rate*dt,rate*dt);
 return {aim:plan.aim,limit,avoid}
}
function cornerPace(d,skills,form,attacking){
 while(form.next<bends.length&&d.s>=bends[form.next][1])form.next++;
 let error=form.errors[form.next]||0;
 if(error){
   const [start,end]=bends[form.next];
   error*=clamp((d.s-start+75)/60,0,1)*clamp((end-d.s)/55,0,1)
 }
 // Better braking lets a driver carry speed deeper into the approach.
 // A late brake risks running wide. An early one costs time before the apex.
 const nerve=(skills.nerve||0)/100;
 const braking=lerp(.46+.16*(skills.braking-55)/43+(attacking?.02:0),.6,nerve)+.105*error;
 // Most drivers back off in traffic. Nerve keeps the pace up beside another car.
 const cornerSpeed=attacking?1.08:1.15;
 const reserve=d.plan.mode==='pass'?.965:attacking?.935:1;
 // pace takes lateral acceleration, which scales with the square of corner speed.
 const usual=(.596+.0071*(skills.cornering-55))*reserve*square(cornerSpeed);
 // Around the outside there is less road to use, so the same bend has to be taken slower.
 const around=attacking?clamp(-Math.sign(curvature(d.s+d.v*.5))*d.plan.aim/3,0,1):0;
 const now=curvature(d.s)*112;
 const stuck=nerve?clamp(-Math.sign(now)*d.x/3,0,1)*clamp(Math.abs(now),0,1):0;
 const lateral=lerp(usual,(d.plan.mode==='alongside'?1.12:attacking?1.24:1.3)-.0025*(98-skills.cornering)-.25*Math.max(around,stuck),nerve);
 return pace(d,lateral*(1-.09*Math.abs(error)),braking)
}
function ai(d,r,dt){
 const skills=r.rival[3];
 const form=d.form??=rivalForm(skills);
 // Stage a controlled launch using the same rev window and grip limits as the player.
 if(r.time<form.delay){
   d.rpm=form.rpm;
   return
 }
 if(d.launch===undefined)d.launch=d.rpm>=2800&&d.rpm<=4100;
 const road=r.track,nerve=(skills.nerve||0)/100,hands=road&&nerve?1:0;
 const {aim,limit,avoid}=tactics(d,r,dt,skills);
 const attacking=d.plan.mode==='pass'||d.plan.mode==='defend'||d.plan.mode==='alongside';
 const paceLimit=road?cornerPace(d,skills,form,attacking):100;
 // Close to the limit a powerful car can run wide. Ease off before it reaches the edge.
 const outside=-Math.sign(curvature(d.s+d.v*.2));
 const wide=road&&nerve?clamp((outside*(d.x+d.vy*.5)-4.1)*.9,0,1):0;
 // The same on the inside, where turning in too sharply would clip the verge.
 const tight=hands?clamp(-outside*(d.x+d.vy*.35)-3.7,0,1.5):0;
 const loose=hands?clamp((Math.abs(d.angle)-.19)*3.8,0,.8):0;
 // On full lock and still drifting out, only less speed will bring it back.
 const drift=hands&&Math.abs(d.steer)>.95?clamp((outside*(d.x+d.vy*.85)-3.6)*.6,0,1):0;
 const speed=Math.min(limit,paceLimit*(1-Math.max(attacking?.16*wide:0,.14*drift)));
 // Shorter steering preview in traffic keeps the car in its lane on corner entry.
 const alongside=d.plan.mode==='alongside';
 const preview=alongside ? .18 : attacking ? .20 : lerp(.36,.54,hands);
 const need=road?curvature(d.s+d.v*preview)*square(d.v):0;
 // Correct drift sooner when another car occupies the other lane.
 const correction=alongside?(aim-d.x)*2.7-d.vy*2.35:(aim-d.x)*lerp(2.12,2.2,hands)-d.vy*lerp(2.02,1.7,hands)+outside*tight*6;
 const steering=((attacking?.84:lerp(.75,.91,hands))*need+correction)/(d.spec.grip*9.81);
 // Keep enough front grip to hold a side by side line under power.
 const bend=clamp(Math.abs(need)/(9.81*d.spec.grip),0,1);
 const runningWide=clamp((aim-d.x-d.vy*.5)*Math.sign(need)*.58,0,1);
 const throttle=1-Math.max(clamp((bend-.43)*2.8,0,1)*runningWide*.96,Math.abs(avoid)*bend,wide,loose);
 const wheel=road?clamp(steering*.91+avoid*.18-d.angle*lerp(1.5,3,hands)-d.yaw*lerp(.18,.33,hands),-1,1):clamp((aim-d.x)*.51-d.vy*.22,-1,1);
 drive(d,dt,clamp((speed-d.v)*.85,0,throttle),clamp((d.v-speed)*1.5,0,limit<paceLimit?1:.79),wheel,true,road,false,0,true);
}
