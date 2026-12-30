"use strict";

function wagerTerms(){
 if(state.cars.length>1)return 'Win their car or lose your active car.';
 const price=Math.min(...dailyLot(state.races+1).map(asking));
 return 'Last car. Lose or quit and '+(state.cash<price?'your career ends.':'you must buy another car.')+' Next issue starts at '+money(price)+'.'
}
function emptyGarage(rayWon=false){
 setVenue('workbay');paintGarage(false);wager=0;article.scrollTop=0;
 if(state.cash>=minPrice()){
   page='Classifieds';section=0;idx=stockList().indexOf(cheapest());lot();return
 }
 page='Game Over';
 endOfRoad(rayWon)
}
// Results have their own poster layout. Keep the timing slip available on demand.
function ending({amounts,title,kicker,lead,story,actions,details='',scene='',style='loss',remark=''}){
 modal.hidden=false;venue.inert=true;$('#garage').inert=true;
 article.className='aftermath';
 const words=title.split(' ');
 const extra=details?'<details class="slip"><summary>Race details</summary><div>'+details+'</div></details>':'';
 article.innerHTML=cashStrip(amounts)+'<section class="ending '+style+'"><div class="endArt" aria-hidden="true">'+scene+'</div>'+
 '<div class="endCopy"><div class="endKicker"><i></i>'+kicker+'</div>'+
 '<h1 aria-label="'+title+'"><span>'+words[0]+'</span> <span>'+words.slice(1).join(' ')+'</span></h1>'+
 '<div class="endLead">'+lead+'</div><p class="endStory">'+story+'</p>'+remark+extra+'</div>'+
 '<div class="endActions">'+actions+'</div></section>';
 article.scrollTop=0
}
const rayRemark='<blockquote class="rayRemark"><cite>Ray Silva</cite>“You gotta check this engine and tires, buddy.”</blockquote>';
function endOfRoad(rayWon=false){
 const cash=state.cash,price=minPrice(),count=state.wins;
 const short=Number.isFinite(price)?money(price-cash)+' short':'No cars left';
 const reason=Number.isFinite(price)?'You have '+money(cash)+'. The cheapest car costs '+money(price)+'.':'No seller in this issue will sell you a car.';
 ending({amounts:Number.isFinite(price)?{Cheapest:price}:{},title:'Game Over',style:'bankrupt',kicker:'Pacific County &nbsp; / &nbsp; '+state.season.year+' &nbsp; / &nbsp; '+count+(count===1?' win':' wins'),
   lead:short,story:state.noRide+' '+reason,remark:rayWon?rayRemark:'',
   actions:btn('Main menu','mainMenu()')+btn('Restart career','resetGame()',true),scene:`<svg aria-hidden="true" class="lastRoad" viewBox="0 0 960 820" preserveAspectRatio="xMidYMid slice" xmlns="http://www.w3.org/2000/svg">
<defs>
 <linearGradient id="dusky" x2="0" y2="1"><stop stop-color="#18142b"/><stop offset=".22" stop-color="#8f2840"/><stop offset=".46" stop-color="#fc522a"/><stop offset=".62" stop-color="#ffad46"/><stop offset="1" stop-color="#782637"/></linearGradient>
 <radialGradient id="afterglow"><stop stop-color="#ffef80"/><stop offset=".68" stop-color="#ff9417" stop-opacity=".8"/><stop offset="1" stop-color="#ff4925" stop-opacity="0"/></radialGradient>
 <linearGradient id="asphalt" x2="0" y2="1"><stop stop-color="#ee7236"/><stop offset=".23" stop-color="#893738"/><stop offset=".83" stop-color="#271827"/><stop offset="1" stop-color="#10121c"/></linearGradient>
 <linearGradient id="fire" x2="0" y2="1"><stop stop-color="#fff6ac"/><stop offset="1" stop-color="#ffae37"/></linearGradient>
 <clipPath id="disk"><circle cx="559" cy="372" r="205"/></clipPath>
 <g id="pole" fill="#140f20"><path d="M-6 7L5 7L10 400H-11ZM-61 25H64V34H-61ZM-46 60H50V66H-46ZM-54 15H-49V28H-54ZM51 15H56V28H51ZM26 15H31V28H26ZM-30 15H-25V28H-30Z"/><path d="M-40 30L0 77L42 31M-38 62L0 100L39 63" stroke="#140f20" stroke-width="3" fill="none"/></g>
 <g id="palm" fill="#190f21"><path d="M-12 0Q15-131 6-321L13-320Q24-193 10 0Z"/><g transform="translate(9 -310)"><path d="M0 0Q34-92 112-40Q83-46 69-37L71-46L63-36L49-33L47-38L41-30L22-20L22-26Z M0 0Q-4-85-96-73L-74-61L-72-66L-64-56L-51-51L-51-59L-42-49L-29-39L-28-47Z M0 0Q-52-54-120 12L-96 2L-96-3L-88 1L-68-5L-67-11L-60-6L-36-8L-37-15L-29-7Z M0 0Q55-39 99 31L74 17L72 10L64 11L43 4L42-1L32 2Z M0 0Q-60-19-73 63L-49 34L-50 24L-43 29L-29 17L-34 11L-25 16Z M0 0Q39-13 51 71L36 45L33 33L29 37L24 25L22 15L17 20Z M0 0Q-38-94 32-109L13-82L4-82L9-75L4-54L-1-52L6-46Z M0 0Q-22-17-21 56L-9 36L-11 29L-5 30L7 3Z"/></g></g>
</defs>
<path fill="url(#dusky)" d="M0 0H960V820H0Z"/><circle fill="url(#afterglow)" cx="559" cy="391" r="383"/>
<g clip-path="url(#disk)" fill="url(#fire)"><path d="M340 155H780V325H340Z M340 328H780V351H340Z M340 356H780V378H340Z M340 385H780V406H340Z M340 416H780V434H340Z M340 446H780V464H340Z M340 477H780V493H340Z M340 510H780V527H340Z"/></g>
<path fill="#941d36" opacity=".53" d="M0 220L280 248L238 251L447 269L290 267L303 275L0 268ZM960 280L846 296L878 287L659 309L773 310L710 317L960 307ZM956 162L708 210L742 210L622 231L896 195Z"/>
<path fill="none" stroke="#341223" stroke-width="3" d="M450 265q9-2 17 7q4-11 17-11M501 245q8-2 12 4q6-8 12-8M394 299q8 1 11 6q4-7 12-6"/>
<path fill="#c34030" d="M0 408L178 370L362 448L410 443L491 481L538 490L638 474L709 435L743 440L821 389L960 354V575H0Z"/>
<path fill="#692035" d="M0 345L291 433L346 442L399 475L457 480L545 517L656 497L712 480L790 475L960 374V570H0Z"/>
<path fill="#32162a" d="M0 406L263 465L359 467L458 512L568 533L691 507L799 497L913 448L960 444V600H0Z"/>
<use href="#palm" transform="translate(333 548) scale(.71)"/><use href="#palm" transform="translate(261 538) scale(.96)"/><use href="#palm" transform="translate(406 541) scale(.34)"/><use href="#palm" transform="translate(445 535) scale(.24)"/>
<use href="#palm" transform="translate(882 540) scale(1.25)"/><use href="#palm" transform="translate(844 535) scale(.8)"/><use href="#palm" transform="translate(718 539) scale(.32)"/>
<path d="M0 488L270 492L393 516L462 529L506 530L544 535H605L677 525L704 526L808 509L867 496L960 492V820H0Z" fill="#140f20"/>
<g stroke="#170e1a" fill="none" stroke-width="2.4"><path d="M1000 23Q859 196 771 149Q745 303 684 340Q673 387 646 422L615 475L589 508M995 87Q931 122 827 149Q786 300 711 340L662 422L624 475L594 508M1000 96Q919 183 801 190Q779 286 700 359L654 434L616 480"/></g>
<use href="#pole" transform="translate(790 130) scale(1.04)"/><use href="#pole" transform="translate(697 331) scale(.512)"/><use href="#pole" transform="translate(653 418) scale(.30)"/><use href="#pole" transform="translate(618 472) scale(.16)"/><use href="#pole" transform="translate(592 504) scale(.08)"/>
<path d="M540 535H573L1160 820H-40Z" fill="url(#asphalt)"/>
<path d="M540 535L16 820H53L542 535M573 535L1115 820H1070L571 535" fill="#ffb751"/>
<path d="M552 540L549 556H552L554 540M546 568L539 600H546L550 568M532 635L512 720H532L542 635M500 767L486 820H515L523 767" fill="#ffd47a"/>
<path fill="#1c1022" opacity=".82" d="M602 614L617 614L741 820H627ZM583 602L597 604L581 820H519Z"/>
<ellipse cx="609" cy="617" rx="14" ry="2" fill="#180f20"/>
<g transform="translate(600 616) scale(1.16)" stroke-linejoin="round" stroke-linecap="round">
 <g fill="#110e1b" stroke="#ff9d43" stroke-width="1" paint-order="stroke">
  <path d="M-14-79 Q-17-72-15-60 L-14-43 Q-15-36-14-31 L-17-19 L-17-15 L-14-13 L-5-14 L-2-29 L-3-34 L0-54 L1-64 Q5-48 5-40 L4-36 L5-34 L4-26 L2-6 Q9-3 16-6 L14-29 L15-35 L14-39 Q17-66 13-79Z"/>
  <path d="M-16-18 Q-20-18-19-13 L-16-5 Q-14-2-10-3 L-8-4 L-8-10 L-6-15 Q-8-19-16-18Z M5-9 L5-1 Q9 1 14 0 L19 0 Q20-2 17-4 L14-8Z"/>
  <path d="M-9-124 L-9-127 L-11-130 Q-13-130-13-134 L-14-138 L-13-143 L-11-144 Q-11-147-7-147 Q-5-150-1-149 Q4-150 6-147 L8-144 L9-140 L8-136 Q10-136 8-132 L6-129 L6-125 L8-123 L9-121 Q15-118 20-113 Q23-109 23-100 L25-86 L26-83 L25-80 L28-63 L27-61 L29-58 L28-54 Q25-51 22-53 L21-56 L21-60 L19-61 L16-77 L16-83 L14-94 L13-89 L14-84 L13-82 L15-76 Q5-72-15-75 L-16-78 L-15-84 L-16-92 L-15-99 L-21-83 L-21-80 L-25-67 L-24-64 L-25-61 L-25-58 L-27-56 L-30-58 L-31-63 L-30-67 L-31-69 L-29-82 L-27-88 L-27-92 L-23-110 Q-22-116-12-120Z"/>
  <path fill-rule="evenodd" d="M16-46 L20-55 Q25-59 30-55 L35-46 L41-45 Q45-44 46-39 L49-25 Q50-20 45-19 L14-21 Q10-22 11-27 L13-41 Q13-45 16-46Z M19-46 L32-46 L28-53 L22-53Z"/>
 </g>
 <path fill="#3f202b" d="M-15-17 Q-11-18-9-15 L-10-10 L-10-6 Q-12-4-15-7 L-18-14Z"/>
 <path stroke="#843e38" fill="none" stroke-width="1.25" d="M-9-122 Q0-125 7-121 M-19-111 L4-103 L16-106 M-14-78 Q-3-76 10-78 M-28-70 L-25-69 M20-64 L26-65"/>
 <path stroke="#522935" fill="none" stroke-width="1" d="M-16-98 L-18-108 M14-95 L16-104 M-12-70 L-5-69 L-6-63 L-10-62 L-13-64Z M5-36 L10-38 M3-9 L14-10 M14-40 L36-38 L40-21 M18-46 L35-45 M7-3 L14-3"/>
 <path stroke="#ffc16a" stroke-width=".8" fill="none" d="M-22-112 Q-21-116-13-119 M-12-143 Q-9-148-4-148 M-29-81 L-30-73 M-15-59 L-14-44 M-17-22 L-18-19 M4-27 L3-16 M13-42 L12-32"/>
</g></svg>`})
}
function resultButtons(){
 if(!current())return btn('Buy a replacement','emptyGarage()',true);
 return btn('Garage','closePage()')+btn('Workshop',"openPage('Workshop')")+btn(remaining()?'Race again':'Season results',"openPage('Race')",true)
}
function lossPoster({title,course,opponentCar,who,stake,bet,ride,reason,details,rayWon=false}){
 if(!current()&&state.cash<minPrice())return emptyGarage(rayWon);
 page=current()?'Result':'Classifieds';
 const lead=bet===2?who+' took your '+models[ride.id].name+'.':bet===1?who+' took '+money(stake)+'.':'Test stopped.';
 const rider=rivals.findIndex(a=>a[0]===who);
 const scene='<div class="rivalHero">'+art(opponentCar)+'' + driverArt(Math.max(0,rider)) + '</div>';
 const after=!current()?'Buy a replacement to stay in the race.':!remaining()?(champion()?'Season complete. You won the title.':'The season is over.'):'';
 ending({amounts:bet===1?{Lost:stake}:{},title,kicker:course+' &nbsp; / &nbsp; '+(bet===2?'Pink slips':bet===1?'Cash race':'Free test'),scene,
   lead,story:reason+(after?' '+after:'')+'<span class="endBalance">'+money(state.cash)+' cash &nbsp; · &nbsp; '+timeLeft()+'</span>',
   actions:resultButtons(),remark:rayWon?rayRemark:'',details})
}
function mainMenu(){
 page='Main menu';panel('Sunset Run','<p>Your career ended with '+state.wins+' wins. Start a new career with a Vandal 302 and $450.</p>'+bar(btn('Results','emptyGarage()'),btn('New career','resetGame()',true)),'Pacific County',false)
}
function surrender(name){
 const c=current();removeCar(state.active);wager=0;
 const msg=name+' took the keys to your '+models[c.id].name+'.';
 if(!current())state.noRide=msg;
 return msg
}
