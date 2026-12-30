"use strict";

// Ratings are out of 100. They stay with the driver through upgrades and car wagers.
function driverSkills(reaction,cornering,braking,racecraft,consistency){
 return {reaction,cornering,braking,racecraft,consistency}
}
const rivals=[
 ['Jo Vega',car(1,3,[0,1,0,0,0,0]),100,driverSkills(62,62,60,58,66)],
 ['Cal Rivers',car(0,2,[0,1,1,0,0,0]),180,driverSkills(82,79,80,83,82)],
 ['Kit Lane',car(2,4,[0,1,1,1,1,1]),280,driverSkills(85,94,88,84,86)],
 ['Doc Quinn',car(3,1,[0,1,1,1,1,1]),420,driverSkills(89,84,91,93,91)],
 ['Ray Silva',car(5,BLACK,[1,1,2,1,2,2]),650,driverSkills(98,98,98,98,98)],
 ['Eddie Pike',car(7,2,[2,2,2,2,2,2]),100,driverSkills(65,60,58,63,56)],
 ['June Park',car(0,5,[0,1,0,1,0,0]),155,driverSkills(73,74,71,70,76)],
 ['Lou Cruz',car(4,0,[0,1,0,0,1,0]),215,driverSkills(80,77,76,80,69)],
 ['Pearl West',car(6,0,[0,1,2,1,1,1]),440,driverSkills(90,89,82,87,85)],
 ['Hank Mills',car(4,3,[2,2,2,3,1,1]),455,driverSkills(96,74,76,75,92)],
 ['Ruby Bell',car(2,3,[2,1,0,1,1,2]),460,driverSkills(93,81,86,88,78)],
 ['Mack Reed',car(3,4,[0,2,1,3,1,2]),470,driverSkills(92,93,83,86,73)],
 ['Ken Sato',car(5,1,[1,0,2,2,1,1]),485,driverSkills(94,95,96,94,95)],
 ['Dee Knox',car(3,2,[1,0,1,1,1,2]),490,driverSkills(91,87,94,96,89)],
 ['Tex Ward',car(2,0,[2,2,0,3,1,2]),500,driverSkills(95,90,90,91,84)],
 ['Toby Nash',car(7,3),75,driverSkills(55,55,55,55,55)],
 ['Nell Brooks',car(7,0,[0,2,2,0,0,0],94),115,driverSkills(67,66,67,65,79)],
 ['Vic Moretti',car(6,1,[0,0,0,3,1,1],92),350,driverSkills(87,82,78,79,72)]
];
// Append new IDs only. The display order can change independently of saved races.
const RAY=4,TOBY=15,NELL=16,VIC=17;
const drivers=[TOBY,0,NELL,6,1,7,5,2,VIC,3,8,9,10,11,12,13,14];
const targetWins=8,rayHP=400;
// Models a rival can bring after losing a car. Ray always returns in a Stingray.
const rivalPool=i=>[
 [1,0,7],[0,4,2],[2,0,3,4],[3,2,6],[5],[7,1,0],[0,1,4],[0,2,4]
][i]||([TOBY,NELL].includes(i)?[7,1]:[3,2,6]);
const rayRequirements='Beat 8 different rivals on each course and bring a car with at least 400 hp.';
const rayQuips=[
 'Try racing the ketchup out of that bottle first. I’ve got five bucks on the ketchup.',
 'By the time you finish, they’ll be serving breakfast again.',
 'The waitress says you’re fast. I think she means at paying the bill.',
 'I saw your last run. So did the guy who passed you on his bicycle.',
 'You’re getting closer. Last week I could finish the whole crossword before you crossed the line.'
];
const rayMotorQuips=[
 'Four hundred horses. And quit counting the ones on the hood ornament.',
 'You’re a few horses short. Try the petting zoo down the road.',
 'Come back with 400 horses. And no, you can’t bring two cars.'
];
