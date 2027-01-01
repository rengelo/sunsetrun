// Browser layout check. Run in the console of a fresh node dev.mjs tab at
// 1600x900 and 1900x1060. The source test runner has no layout engine.
(()=>{
 if(location.hostname!=='127.0.0.1'||online.address||race)throw Error('Use the local guest menu');
 const check=(name,long=false)=>{
   const frame=$('.dialog'),buttons=modal.querySelectorAll('#panelTop button,#panelBottom button,.endActions button,summary');
   const fixed=[$('.cashStrip'),$('article h1')||$('.head'),...buttons];
   const bounds=frame.getBoundingClientRect();
   if(!$('#panelBottom button,.endActions button')||bounds.top<0||bounds.bottom>innerHeight||frame.scrollHeight>frame.clientHeight+1)
     throw Error(name+' exceeds the viewport');
   if(article.scrollWidth>article.clientWidth+1||(article.scrollHeight>article.clientHeight+1)!==long)
     throw Error(name+' has unexpected scrolling');
   const positions=fixed.map(el=>el.getBoundingClientRect().top);
   for(const top of [0,article.scrollHeight]){
     article.scrollTop=top;
     fixed.forEach((el,i)=>{
       const r=el.getBoundingClientRect();
       if(r.top!==positions[i]||r.top<0||r.bottom>innerHeight||r.left<0||r.right>innerWidth)
         throw Error(name+' moved or clipped '+el.textContent);
       if(el.matches('button,summary')&&!el.contains(document.elementFromPoint(r.left+r.width/2,r.top+r.height/2)))
         throw Error(name+' obscured '+el.textContent)
     })
   }
 };
 const originalSave=save,originalState=state;
 try{
   save=()=>{};
   state=stock();state.sound=false;current().fuel=10;
   goGarage(false);
   openPage('Guide');check('Guide',true);
   openPage('Calendar');check('Calendar');
   openMarket(0);selectCar(stockList().findIndex(c=>c.id===7));check('Car listing');
   state.cars=[car(7)];current().fuel=10;bench(0,3);check('Workshop');
   for(let i=0;i<30;i++)shelve(partAd(i%18));
   openMarket(2);check('Spares',true);
   openMarket(3);check('Sell parts',true);
   goDiner();pickRival(parking()[0]);pickTrack(1);pickBet(2);check('Race night');
   lossPoster({title:'Race lost',course:'Cliff Road',who:'Ray Silva',opponentCar:opponent(RAY)[1],
     stake:50,bet:1,reason:'You finished 1.15 seconds behind.',rayWon:true,details:line('Time','40 s').repeat(8)});
   check('Race loss');$('.slip').open=true;check('Race details');
   console.log('PASS dialog layout at '+innerWidth+'x'+innerHeight)
 }finally{
   state=originalState;save=originalSave;
   setVenue('title');home();resumeCareer()
 }
})();
