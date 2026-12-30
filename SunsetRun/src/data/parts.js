"use strict";

const partNames=['Engine','Intake','Exhaust','Gearbox','Tires','Brakes'];
// Scale the gain over the factory value once, before wear. A faster gearbox
// saves time relative to the stock 0.39 seconds, so its bonus is negative.
const upgradeScale=.9;
// The array positions are saved part IDs. Preserve the old factory, close and race slots.
const transmissions=[
 {name:'Automatic',price:0,shift:.39,auto:true,ratios:[2.62,1.65,1.12]},
 {name:'4-Speed Automatic',price:280,shift:.24,auto:true,ratios:[2.85,1.90,1.35,1]},
 {name:'4-Speed Racing Manual',price:605,shift:.13,auto:false,ratios:[3.08,2.14,1.54,1.09]},
 {name:'4-Speed Manual',price:355,shift:.20,auto:false,ratios:[3.00,2.04,1.45,1.04]}
];
const transmission=c=>transmissions[c.p[3]];
const parts=[
 [], // Engines are catalogued by exact model below.
 [['Stock carb',0,0],['Four barrel',155,23],['Twin carbs',390,48]],
 [['Cast manifold',0,0],['Headers',110,16],['Open pipes',300,34]],
 transmissions.map(t=>[t.name,t.price,t.shift]),
 [['Street',0,0],['Sport',205,.14],['Competition',510,.29]],
 [['Drums',0,0],['Front discs',160,1.3],['Race discs',400,2.4]]
].map(group=>group.map(([name,price,rating])=>[
 name,price,+lerp(group[0][2],rating,upgradeScale).toFixed(5)
]));
