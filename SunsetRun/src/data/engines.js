"use strict";

// Each line belongs to a model ID, including variants that share bodywork.
// Limit, intake and exhaust gains, then [engine, price, output, torque peak].
const enginePaths=[
 [390,38,25,['302 V8',0,212,4140],['302 Street V8',495,264,4250],['331 Stroker V8',1095,327,4350]],
 [245,18,12,['235 Six',0,163,3300],['235 Street Six',290,188,3500],['261 Race Six',660,215,3750]],
 [465,42,30,['283 V8',0,278,3850],['283 High Lift V8',550,332,4050],['327 Race V8',1190,393,4300]],
 [560,44,32,['440 V8',0,360,3600],['440 Six Pack V8',635,420,3850],['493 Stroker V8',1345,484,4050]],
 [425,42,28,['289 V8',0,225,4000],['289 HiPo V8',525,280,4300],['347 Stroker V8',1155,355,4450]],
 [550,44,30,['327 V8',0,340,4200],['327 Fuelie V8',690,402,4300],['377 Race V8',1430,476,4550]],
 [535,42,28,['389 V8',0,360,3700],['389 Tri Power V8',605,410,3950],['421 HO V8',1265,465,4100]],
 [270,20,14,['216 Stovebolt Six',0,150,3500],['235 Truck Six',225,190,3700],['261 Hot Rod Six',585,236,4000]]
].map(([limit,intake,exhaust,...engines],id)=>{
 const m=models[id];
 if(engines[0][2]!==m.hp||engines[2][2]+intake+exhaust!==limit)throw Error('Engine rating: '+m.name);
 return {limit,intake,exhaust,engines}
});
const enginePart=(id,l,q=100)=>({g:0,l,q,model:id,make:models[id].body});
const itemSpec=(id,g,l)=>g===0?enginePaths[id].engines[l]:parts[g][l];
const shopPart=(c,g,l)=>g===0?enginePart(c.id,l):{g,l,q:100,make:l||g>=4?-1:models[c.id].body};
