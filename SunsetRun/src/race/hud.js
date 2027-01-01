"use strict";

const touchLayout=window.matchMedia?.('(pointer:coarse), (max-width:760px)');
const touchRace=()=>touchLayout?.matches&&!race.pad;

function startSignal(r){
 if(r.time>=0)return 0;
 const ticks=Math.round(-r.time*120);
 return ticks>r.holdTicks+216?4:ticks>r.holdTicks+108?3:ticks>r.holdTicks?2:1
}
function updateHud(){
 chaseMessage(race);
 const r=race,d=r.you,t=r.time,gap=d.s-r.cpu.s,ct=startSignal(r);
 if(ct!==r.count){if(ct>0&&ct<4)tone(480);r.count=ct}
 const staged=t<0,engage=r.auto?'Drive':'1st',hint=touchRace()?'Tap '+engage:(r.pad?'RB':'E')+' for '+engage;
 const sign=d.failure?'DNF':staged?'WAIT':r.neutral?'GO · '+hint:t<.62?'GO':'';
 const msg=sign+(r.neutral&&staged?'<small>'+hint+' on green. Early shift loses.</small>':'');
 if(msg!==r.signal||r.lamps!==ct){
   r.signal=msg;r.lamps=ct;
   const lamps='<div class="lights" aria-hidden="true">'+[3,2,1].map(n=>'<i class="'+(staged&&ct<=n?'lit':'')+'"></i>').join('')+'<i class="'+(staged?'':'green')+'"></i></div>';
   $('#count').innerHTML=sign?((d.failure?'':lamps)+'<strong class="'+(staged?'':'go')+'">'+msg+'</strong>'):''
 }
 $('#tele').innerHTML='<small>'+routes[r.track][0]+' / '+r.limit+' mph</small>'+Math.max(0,t).toFixed(2)+' s · '+distanceLeft(r.length-d.s);
 if(!r.rollout?.split)$('#split').innerHTML=(r.cpu.failure?r.rival[0]+' out of race':r.cpuTime!=null?r.rival[0]+' finished · '+r.cpuTime.toFixed(2)+' s':(gap>=0?'Leading by ':'Behind by ')+feet(Math.abs(gap)))+'<div class="trackline"><i style="left:'+Math.min(100,100*r.cpu.s/r.length)+'%"></i><b style="left:'+Math.min(100,100*d.s/r.length)+'%"></b></div>';
 const speed=Math.max(0,d.v*2.23694);
 $('#tachHand').style.transform='rotate('+(-130+260*clamp(d.rpm/8000,0,1))+'deg)';
 $('#speedHand').style.transform='rotate('+(-130+260*clamp(speed/200,0,1))+'deg)';
 const indicated=r.neutral||r.rollout&&d.v<.01?'N':(r.auto?'D':'M')+(d.gear+1);
 $('#gearWindow').textContent=indicated;
 $('#instruments').setAttribute?.('aria-label',Math.round(speed)+' miles per hour, '+Math.round(d.rpm)+' RPM, gear '+indicated);
 let meterHtml='';
 if(r.track)meterHtml+='<div class="turn"><i style="left:'+(50+47*d.steer)+'%"></i></div>';
 const value=damagePercent(d);
 meterHtml+='<div class="damage"><span>Damage</span><b>'+value+'%</b></div><div class="damageBar"><i style="width:'+value+'%"></i></div>';
 if(!r.auto&&(d.heat>.12||d.stress>.1))meterHtml+='<div class="damage">Heat '+Math.round(100*d.heat)+'% · Gear wear '+Math.min(100,Math.round(100*d.stress))+'%</div>';
 $('#gaugeStatus').innerHTML=meterHtml;
}
function controls(){
 let k={gas:+!!(keys.KeyW||keys.ArrowUp),brake:+!!(keys.KeyS||keys.ArrowDown),steer:+!!(keys.KeyD||keys.ArrowRight)-!!(keys.KeyA||keys.ArrowLeft),hand:+!!keys.Space};
 let pad;
 if(typeof navigator!=='undefined'&&navigator.getGamepads)try{
   pad=Array.from(navigator.getGamepads()).find(p=>p&&p.mapping==='standard')
 }catch{}
 if(pad){
   let stick=pad.axes[0]||0;
   if(!k.steer&&Math.abs(stick)>.09)k.steer=Math.sign(stick)*Math.pow(clamp((Math.abs(stick)-.09)/.91,0,1),1.12);
   const button=i=>pad.buttons[i]?.value||0;
   if(button(7)>.03)k.gas=Math.max(k.gas,button(7));
   if(button(6)>.03)k.brake=Math.max(k.brake,button(6));
   k.hand=Math.max(k.hand,button(0));
   if(race.neutral||!race.auto){
     race.pad=true;
     keys.padGas=k.gas;
     if(button(5)&&!keys.padUp)changeGear(1);
     if(!race)return k;
     if(!race.auto&&button(4)&&!keys.padDown)changeGear(-1);
     keys.padUp=button(5);keys.padDown=button(4)
   }
 }
 return k
}
