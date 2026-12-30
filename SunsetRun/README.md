# Sunset Run

Open `dist/SunsetRun.html` to play offline. The file contains the game and artwork.

## Development

Use Node.js 22 or newer. No packages to install. Run these commands in the directory containing this file.

1. Run `node dev.mjs` and open http://127.0.0.1:8050/ in a browser. Edit the source and refresh to test. Stop with Ctrl+C. An optional port number selects another port.
2. Run `node test.mjs` to test the development files without generating a game.
3. Only when a release is requested, run `node test.mjs --standalone` and `node build.mjs` to check and regenerate `dist/SunsetRun.html`.

Opening `index.html` directly from disk redirects to the last offline build. Use the local server to see source edits immediately. Browsers isolate local image files used by the 3D canvas. The server and offline file can also have separate saved careers because browsers scope storage to the page origin.

## Where to edit

* Car specs, engines, parts and rival lineups live in `src/data/`.
* Power calculations, gearing, AI, course profiles and collisions live in `src/physics/`.
* Car geometry, paint, night lighting, road and mirror drawing live in `src/render/`. The Chevrolet Master has its own `master.js`.
* Garage, workshop, menus and diner screens live in `src/ui/`.
* Parts ads and filters live in `src/market/classifieds.js`. Car sales live in `src/career/lot.js`.
* Saves, bets, seasons and Ray qualification live in `src/career/`.
* Race controls, police, HUD and rewards live in `src/race/`.
* Music and motor sounds live in `src/audio/`. The six fixed MP3 files live in `assets/music/`. The title, garage and diner tracks loop. Victory, defeat and the championship track play once.
* Layout and appearance live in `styles/`. Original image files live in `assets/`.

## Adding files

`index.html` defines the HTML, build label and loading order. Keep the existing script and stylesheet tag format. Classic scripts share one scope so inline controls can call game functions. Keep `src/boot.js` last. Preserve model and part IDs in saved careers.

Use paths like `assets/master.png` in JavaScript and `../assets/garage.jpg` in CSS. The builder embeds images and audio for offline play. Avoid searching generated HTML or image data when working on code.
