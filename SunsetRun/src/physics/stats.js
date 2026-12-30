"use strict";

// Older saves contain the tier only. Treat those upgrades as full condition.
// A null tier is an empty slot. Zero is a fitted factory part, including
// on older cars with no saved mount data.
const missingParts=c=>partNames.filter((_,g)=>c.p[g]===null);
function missingNotice(c){
 const missing=missingParts(c);
 return missing.length?'Missing parts: '+missing.join(', ')+'. Fit them in the workshop before racing.':''
}
function mounted(c,g){
 if(c.p[g]===null)return null;
 const l=c.p[g],p=c.mount?.[g];
 if(g===0){
   if(p?.l===l&&p.model!=null&&p.model!==c.id)return enginePart(c.id,0);
   return enginePart(c.id,l,p?.l===l?p.q:100)
 }
 return p?.l===l?p:{g,l,q:100,make:l||g>=4?-1:models[c.id].body}
}
function stats(c){
 const m=models[c.id],path=enginePaths[c.id],block=mounted(c,0);
 const [engineName,,rated,basePeak]=path.engines[block?.l??0];
 const v=c.p.map((l,i)=>{
   if(l===null)return 0;
   const q=clamp(mounted(c,i).q/100,0,1);
   if(i===0)return (rated-m.hp)*q;
   if(i<=2){
     const gain=i===1?path.intake:path.exhaust;
     return gain*[0,.5,1][l]*q
   }
   return lerp(parts[i][0][2],parts[i][l][2],q)
 });
 const hp=c.p.slice(0,3).includes(null)?0:Math.min(path.limit,Math.round((m.hp+v[0]+v[1]+v[2])*(.65+.0035*c.health)));
 const peak=block?basePeak+c.tune*650:0;
 return {...m,engineName:block?engineName:"Empty",peak,maxHP:path.limit,kg:m.kg-(c.stripped?28:0),hp,grip:c.p[4]===null?0:m.grip+v[4],stop:c.p[5]===null?0:7.6+v[5]+v[4]*4,shift:v[3],box:transmission(c)?.ratios??[],final:c.final,tune:c.tune};
}
