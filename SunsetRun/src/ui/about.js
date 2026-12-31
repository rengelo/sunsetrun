"use strict";

// SR070. Release details checked against Wikipedia and the MobyGames credits for the DOS version.
function about(){
 panel('About Sunset Run',`<section class="tribute"><small>A tribute to</small><h2>Street Rod</h2><b>1989</b></section>
<p class="lead">Street Rod was set in 1963. You bought a used car from the classifieds, fixed it up in your garage and raced it for cash or for the car itself. Win enough races, and you earned a shot at The King. Sunset Run takes that idea to Pacific County, where the driver to beat is Ray.</p>
<div class="grid"><div><h3>The original</h3>${line('Published by','California Dreams')}${line('Developed by','P.Z.Karen Co. and Logical Design Works')}${line('Original concept','Magic Partners')}<p class="thanks">Thank you to everyone who made it.</p></div>
<div><h3>This game</h3><p>Sunset Run is an independent hobby project. It is not affiliated with or endorsed by the makers or owners of Street Rod.</p><p>Car names and trademarks belong to their owners, who are not connected to this game.</p><p>The music was made with Suno.</p></div></div>`+bar(btn('How to play',"openPage('Guide')"),btn('Back to the coast','closePage()',true)),'Credits');
}
