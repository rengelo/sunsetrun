// SR070. The About page opens from the title screen, credits Street Rod and closes again.
function checkAbout(ok,message){if(!ok)throw Error(message)}
state=stock();state.sound=false;titleScreen();
openPage('About');
checkAbout(page==='About'&&!modal.hidden,'About did not open');
for(const text of ['Street Rod','1989','California Dreams','P.Z.Karen Co.','Logical Design Works','not affiliated','Ray Silva','I hope you enjoy it.','Overdrive'])
 checkAbout(article.html.includes(text),'About is missing '+text);
checkAbout(!article.html.includes('Suno'),'Suno credit is back');
openPage('Guide');checkAbout($('#panelTop').html.includes('How to play'),'Guide did not open from About');
openPage('About');closePage();
checkAbout(modal.hidden&&page==='','About did not close');
