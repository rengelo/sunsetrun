"use strict";

// SR070. Release details checked against Wikipedia and the MobyGames credits for the DOS version.
function about(){
 panel('About Sunset Run',`<section class="tribute"><small>A tribute to</small><h2>Street Rod</h2><b>1989</b></section>
<div class="story"><p>Buy your car, fix it up and race it for cash and fame. Win enough races and you earn a shot at Ray Silva, the local champion.</p>
<p>Sunset Run is a tribute to one of my favorite childhood games. As a petrolhead, I spent hours playing it along with other racing games, but the vintage cars from Street Rod and the game mechanics had a special place in my heart.</p>
<p>I've been looking for a remake for a while, and as I couldn't find any, I decided to spin up one. Sunset Run takes the adventure to Pacific County back in 1973.</p>
<p>I hope you enjoy it.</p><p class="signed">Overdrive</p></div>
<div class="grid"><div><h3>The original</h3>${line('Published by','California Dreams')}${line('Developed by','P.Z.Karen Co. and Logical Design Works')}${line('Original concept','Magic Partners')}<p class="thanks">Thank you to everyone who made it.</p></div>
<div><h3>This game</h3><p>Sunset Run is an independent hobby project. It is not affiliated with or endorsed by the makers or owners of Street Rod.</p><p>Car names and trademarks belong to their owners, who are not connected to this game.</p></div></div>`+bar(btn('How to play',"openPage('Guide')"),btn('Back to the coast','closePage()',true)),'Credits');
}
