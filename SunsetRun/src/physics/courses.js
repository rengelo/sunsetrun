"use strict";

const routes=[['Pier Strip','Rolling straight',1207.008],['Cliff Road','Coastal sprint',2150]];
const laneCentre=2.65; // Metres from the middle of the road, on both courses.
// Raise a course's number when it changes, and both when car physics or rival
// driving change. Its leaderboard then starts again and old times stay apart.
const courseVersion=[1,2];

// Start, end and signed inverse radius in metres. Negative turns left.
const bends=[
 [152,358,1/130],[417,609,-1/89],[649,794,1/114],[848,1064,-1/108],
 // Unwind after turn four, sweep left, then brake on the straight for the tight right.
 [1130,1330,-1/315],
 [1454,1628,1/68],[1662,1820,-1/92],[1858,2006,1/138]
];
function curvature(s){
 for(let [a,b,k] of bends)if(s>=a&&s<b){
   const u=(s-a)/(b-a);
   // Smooth entry and exit, with a sustained radius near the apex.
   const t=Math.min(1,Math.min(u,1-u)*2.35);
   return t*t*(3-2*t)*k
 }
 return 0;
}
function cliffSlope(s){return .027*exact.sin(s/84)+.014*exact.sin(s/39)}
function grade(s){
 // Rejoin the original hills before the tight right and keep the finish approach intact.
 const exit=bends[4][1],entry=bends[5][0];
 if(s<=exit)return cliffSlope(s);
 if(s>=entry)return cliffSlope(s-290);
 const t=(s-exit)/(entry-exit);
 return lerp(cliffSlope(s),cliffSlope(s-290),t*t*(3-2*t))
}
// Pier Strip stays straight. Distances and elevations are in metres.
const pierProfile=[[50,0],[315,14],[500,5],[740,19],[925,10],[1130,19]];
const pierWind=19; // Steady onshore headwind in m/s, shared by both lanes.
function pierGrade(s){
 for(let i=1;i<pierProfile.length;i++){
   const [start,base]=pierProfile[i-1],[end,top]=pierProfile[i];
   if(s>=start&&s<end){
     const phase=Math.PI/(end-start);
     return .5*(top-base)*phase*exact.sin((s-start)*phase)
   }
 }
 return 0
}
