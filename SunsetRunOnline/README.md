# Sunset Run online

The leaderboard service for Sunset Run. It runs on the free plans of Cloudflare Workers, D1 and Durable Objects. It is published at https://sunset-run.sunsetrun.workers.dev.

## Files

* `src/index.js` routes requests. `src/http.js` holds shared helpers.
* `src/auth.js` signs players in with itch.io. No client secret is needed.
* `src/careers.js` stores one career per player, hands out race seeds and records confirmed races.
* `src/referee.js` checks a save, then drives the race again from the player's recorded controls.
* `src/boards.js` serves the leaderboards, driver cards and moderator tools.
* `src/reviews.js` holds the scores of a career whose garage is worth more than its winnings explain, until a moderator approves them in the game under Leaderboards, Scores to review.
* `src/engine.js` is a copy of the game's race code, made by `engine.mjs`. Do not edit it.
* `migrations/` holds the database tables.

## Working on it

1. `npm install`
2. `npm run engine` copies the race code after a change in the game. It refuses if the race changed and `courseVersion` did not.
3. `npm test` runs every check against a local copy of the service.
4. `node test/local.mjs` runs the service on this computer with a stand-in for itch.io. Run `node dev.mjs` in `../SunsetRun` and open http://127.0.0.1:8050/?service=http://127.0.0.1:8787

## Updating the live service

1. `npx wrangler d1 migrations apply DB --remote`, always before the next step. New code needs the new columns, the old code ignores them.
2. `npx wrangler deploy`, together with the matching game build.

## Going live, once

1. Create a free Cloudflare account.
2. Run `npx wrangler login` and approve it in the browser.
3. Run `npx wrangler deploy`, then `npx wrangler d1 migrations apply DB --remote`. Note the workers.dev address.
4. In the itch.io user settings, under OAuth applications, register the game with the callback `<address>/auth/callback`.
5. Put its client ID, which is public, in `ITCH_CLIENT_ID` in `wrangler.jsonc` and deploy again.
6. Put the address in `serviceAddress` in `../SunsetRun/src/online/service.js` and make a build.
7. After your first sign-in, run `UPDATE players SET admin=1 WHERE name='your name'` in the D1 console to get the moderator buttons.
