"use strict";

// The menu, home garage and diner share the same career and car instances.
const venue=$('#venue');
let locationView='title',parkedCar=null;
function setVenue(view){
 locationView=view;page='';modal.hidden=true;trade=null;talk=null;
 venue.hidden=view==='title';venue.inert=venue.hidden;
 $('#garage').hidden=!venue.hidden;$('#garage').inert=!venue.hidden;
 venue.className=view;
 syncRadio()
}
function titleScreen(){
 if(race||state.pending||!current())return;
 setVenue('title');home()
}
function placeBar(diner){
 const back=diner?'goGarage()':'titleScreen()';
 return '<div class="visitBar"><div>'+(current()?btn(diner?'‹ Garage':'‹ Menu',back):'')+
 '<strong>'+(diner?'Diner':'My garage')+'</strong></div><div class="visitFunds">'+
 (current()?'<button class="visitDate" onclick="openPage(\'Calendar\')">'+calendarLine()+'</button>':'')+
 '<b>'+icon('cash')+money(state.cash)+'</b></div>'+(diner||!current()?'':rideSummary(current()))+'</div>'
}
// One line under the garage header. A long name shortens before the figures do.
function rideSummary(c){
 return '<div class="rideTag"><b>'+label(c)+'</b><span>'+stats(c).hp+' hp · '+c.health+'% condition</span></div>'
}
function goGarage(roll=true){
 if(race||state.pending)return;
 if(!current()&&state.cash<minPrice())return emptyGarage();
 setVenue('workbay');paintGarage(roll)
}
function garagePin(cls,name,action,x,y){
 // Garage art faces the workbench. Reflect the anchors without flipping their labels.
 x=Math.round((100-x)*10)/10;
 return '<button class="carPin '+cls+'" style="left:'+x+'%;top:'+y+'%" onclick="'+action+'" aria-label="'+name+'"><i></i><span>'+name+'</span></button>'
}
function paintGarage(roll=false,prize=null){
 const c=prize||current();if(!prize)parkedCar=c;
 const header=placeBar(false);
 if(!c){
   venue.innerHTML=header+'<div class="emptyBay"><h2>Empty garage</h2><p>'+state.noRide+' Cheapest listing · '+cheapestLabel()+'.</p>'+btn('Buy a car','emptyGarage()',true)+'</div><div class="bayFoot">'+btn('Classifieds','emptyGarage()')+'</div>';
   return
 }
 const body=models[c.id].body,old=body===1,special=body>=2;
 const [fx,fy,rx,ry]=classics[body-2]?.rims||[old?47:52.4,old?76.7:74.8,old?85:87.3,old?76:74.7];
 const wheel=(x,y,w,h)=>{
   const rows=special?100:200;
   // Turn a circular crop, then project it back into the artwork's wheel ellipse.
   // Rotating the already stretched rectangle makes its rim wobble and clips it.
   const aspect=c.id===7?1199/476:3;
   return '<div class="wheelMask" style="left:'+x+'%;top:'+y+'%;width:'+w+'%;--wheel-stretch:'+h/(w*aspect)+'"><i style="background-image:var(--model,'+(c.stripped?'var(--bareCar,var(--rimSheet))':'var(--rimSheet)')+');background-size:'+10000/w+'% '+rows*100/h+'%;background-position:'+(x-w/2)*100/(100-w)+'% '+((old?100:0)+y-h/2)*100/(rows-h)+'%"></i></div>'
 };
 const rims=roll?wheel(fx,fy,special?8:old?9.5:9.6,old?33:34)+wheel(rx,ry,special?4.7:6.3,30):'';
 if(prize)return '<div class="bayVehicle arrive trophy44"><div class="shadow"></div><div class="carArt" style="'+paintStyle(c)+'">'+rims+'<i class="gloss44"></i></div><b></b><b></b><b></b></div>';
 const carBody='<div class="bayVehicle'+(roll?' arrive':'')+'"><div class="shadow"></div><div class="carArt" style="'+paintStyle(c)+'">'+rims+'</div>'+
 garagePin('motorPin','Engine bay','inspectZone(0)',body===5?29:21,38)+
 garagePin('tirePin','Wheels','inspectZone(1)',fx,fy)+
 garagePin('rearPin','Rear wheel','inspectZone(1)',rx,ry)+
 garagePin('doorPin','Body &amp; paint','inspectZone(2)',69,41)+
 garagePin('gearPin','Gearbox','inspectZone(3)',36,68)+'</div>';
 const bench='<div class="benchTools">'+btn('Workbench','bench(0,0)')+btn('Spares · '+spares().length,'openMarket(2)')+'</div>';
 const missing=c.p.indexOf(null);
 const actions='<div class="garageActions">'+btn('My cars',"openPage('My cars')")+btn('Classifieds',"openPage('Classifieds')")+(missing>=0?btn('Fit missing parts','bench(0,'+missing+')',true):btn('Race ›',"openPage('Race')",true))+'</div>';
 venue.innerHTML=header+bench+carBody+'<div class="bayFoot">'+actions+'</div>'
}
function bench(tab,part){
 if(!current())return;
 bay=tab;group=part;openPage('Workshop')
}
function inspectZone(z){
 if(!current()||race||state.pending)return;
 const c=current(),m=stats(c);
 const title=['Engine bay','Wheels & brakes','Body & paint','Gearbox'][z];
 const ids=[[0,1,2],[4,5],[],[3]][z];
 let details=ids.map(i=>{
   const p=mounted(c,i);
   if(!p)return row(partNames[i],'Empty >','bench(0,'+i+')');
   return row(partNames[i]+'<br><em>'+partTitle(p)+'</em>',p.q+'% life ›','bench(0,'+i+')')
 }).join('');
 if(z===2)details=row('Paint',paintName(c)+' ›','bench(2,0)')+row('Bumpers',c.stripped?'Removed ›':'Fitted ›','bench(3,0)')+line('Weight',pounds(m.kg)+' lb');
 if(z===3)details+=line('Gears',m.box.length)+row('Final drive',c.final.toFixed(2)+' ›','bench(1,3)');
 const summary=[line('Output',m.hp+' hp')+line('Torque peak',m.peak?m.peak+' rpm':'No engine'),line('Grip',Number(m.grip.toFixed(3))+' g')+line('Braking',(Math.min(m.stop,m.grip*9.81)/.3048).toFixed(2)+' ft/s²'),line('Car condition',c.health+'%'),line('Shift time',m.box.length?Math.round(m.shift*1000)+' ms':'No gearbox')][z];
 const extra=z===0||z===3?btn('Tune','bench(1,'+(z===0?0:3)+')',true):btn('Workbench','bench(0,'+(z===1?4:0)+')',true);
 page='Inspect';article.scrollTop=0;
 panel(title,'<div class="grid"><div>'+art(c)+summary+'</div><div><small>Fitted to your car</small>'+details+'</div></div>'+bar(btn('Garage','closePage()'),extra),label(c))
}
