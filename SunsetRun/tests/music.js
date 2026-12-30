// Check selection and cue routing without an audio device.
function expectMusic(condition, message) {
  if (!condition) throw Error(message);
}
class Audio {
  paused=true;
  currentTime=0;
  play(){this.paused=false;return Promise.resolve()}
  pause(){this.paused=true}
}
function playing(slot) {
  const active=Object.keys(radio).filter(k=>radio[k].target>0);
  expectMusic(active.join()===slot,'Expected '+slot+', got '+active.join());
}

settings();
expectMusic(!/Soundtrack|Choose file|musicPicker/i.test(article.html),'Track selection should be absent');
expectMusic(article.html.includes('Music volume'),'Missing volume setting');
expectMusic(Object.keys(musicFiles).length===6,'Missing audio file');
enableRadio();
playing('title');
goGarage(false);
playing('workbay');
goDiner();
playing('diner');
toggle('sound');
playing('');
toggle('sound');
playing('diner');
for(const outcome of ['victory','defeat','crown']){
  const final=outcome==='crown';
  state=stock();
  rival=final?RAY:0;track=final?1:0;wager=final?2:1;
  if(final){
    state.cars=[car(5,1,[2,2,2,1,2,2])];
    state.season.finalStep=1;
    for(const id of drivers.filter(i=>i!==RAY).slice(0,targetWins)){
      for(const course of [0,1])state.season.events.push({rival:id,track:course,wager:1,result:'Win'});
    }
  }
  state.season.parking={format:40,ids:[rival],tier:3,day:state.season.events.length,prepared:{}};
  launchRace(final?0:10);
  playing('');
  race.finish={win:outcome!=='defeat',time:35,gap:12,behind:.3};race.cpuTime=34.7;
  settle();
  playing(outcome);
  expectMusic(!radio[outcome].loop,'Results must play once');
  radio[outcome].onended();
  playing('workbay');
  closePage();
}
for(const venue of ['title','workbay','diner'])expectMusic(radio[venue].loop,'Venue should loop');
console.log('PASS fixed music, volume, mute, racing, results and Ray championship');
