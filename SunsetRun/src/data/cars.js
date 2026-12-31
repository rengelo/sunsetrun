"use strict";

const clamp=(x,a,b)=>Math.max(a,Math.min(x,b)),lerp=(a,b,k)=>a+(b-a)*k;
const models=[
 {name:'Vandal 302',year:1969,kg:1460,hp:212,body:0,grip:.94,price:1600,resale:.6},
 {name:'Marlin Six',year:1956,kg:1330,hp:163,body:1,grip:1.04,price:900},
 {name:'Marlin V8',year:1957,kg:1520,hp:278,body:1,grip:.96,price:1950},
 {name:'Vandal 440',year:1970,kg:1540,hp:360,body:0,grip:1,price:3100},
 {name:'Ford Mustang',year:1965,kg:1280,hp:225,body:2,grip:.96,price:1850,wheelbase:2.74},
 {name:'Corvette Stingray',year:1963,kg:1420,hp:340,body:3,grip:1.02,price:3400,wheelbase:2.49},
 {name:'Pontiac GTO',year:1966,kg:1590,hp:360,body:4,grip:.99,price:2125,wheelbase:2.92},
 {name:'Chevrolet Master De Luxe',year:1938,kg:1275,hp:150,body:5,grip:.89,price:425,wheelbase:2.85}
];
const colors=['Torch red','Lagoon blue','Citrus gold','Seafoam','Violet','Arctic silver'];
// Keep Ray's black paint ID outside the regular workshop and classifieds palette.
const BLACK=6;
const paintName=c=>c.paint===BLACK?'Jet black':colors[c.paint];
const hues=[0,205,44,163,275,0];
const swatches=['#d92224','#2787d4','#ffc534','#30cbaa','#9554d1','#dbdfe1'];

const car=(id,paint=0,p=[0,0,0,0,0,0],health=100)=>({id,paint,p:[...p],health,fuel:16,final:3.55,tune:0});

// The first ride: a Marlin Six with half its upgrades, 203 hp against 212 in a stock 302.
const firstCar=()=>car(1,0,[1,1,1,0,0,0]);
const listings=[car(1,3,[0,1,0,0,0,0],82),car(7,0),car(0,2,[0,0,0,1,0,0],92),car(2,1),car(3,5),car(4,1),car(6,4),car(5,0)];
